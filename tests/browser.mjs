import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { homedir } from 'node:os'
import assert from 'node:assert/strict'
import { createInterface } from 'node:readline'
import { createHash } from 'node:crypto'

const child = spawn('.venv/bin/python',['-m','studio','serve','--port','0'],{stdio:['ignore','pipe','inherit']})
let browser
const out = 'evidence/core'
fs.mkdirSync(out,{recursive:true})
const report = {steps:[], errors:[], external:[]}
const mark = name => { report.steps.push(name); console.log(name) }
const quick = process.argv.includes('--quick')
try {
  const stream = createInterface({input:child.stdout})
  const line = await Promise.race([once(stream,'line'), once(child,'exit').then(()=>{throw Error('server failed')})])
  const url = line[0].match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  console.log('temporary server',url)
  if (process.argv.includes('--inspect')) {
    const inspect = spawn('node',[homedir()+'/.codex/skills/design-taste-frontend/scripts/inspect.mjs','--app',url],{stdio:'inherit'})
    process.exitCode = (await once(inspect,'exit'))[0]
  } else {
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking'],
    })
    report.browser = browser.version()
    const page = await browser.newPage({viewport:{width:1440,height:900},locale:'zh-TW'})
    page.setDefaultTimeout(30000)
    const $ = q => page.locator(q)
    page.on('pageerror',e=>{console.error(e);report.errors.push(e.message)})
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') console.log(m.text().slice(0,180))})
    const failed = []
    page.context().on('requestfailed', r=>{failed.push(r.url()); console.log('failed',r.url())})
    const methods = new Set()
    const resources = new Set()
    page.context().on('request', req => {
      methods.add(req.method())
      resources.add(new URL(req.url()).pathname)
    })
    await page.route('**/*',route=>{
      if(route.request().url().startsWith(url)) return route.continue()
      report.external.push(route.request().url())
      return route.abort()
    })
    await page.goto(url)
    const ready = async () => {
      await page.waitForFunction(()=>document.querySelector('#status').textContent==='' &&
        document.querySelector('#valid').textContent.includes('有效') && !document.querySelector('#save').disabled)
      await page.evaluate(()=>document.fonts.ready)
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    }
    try { await ready() } catch(err) {console.log(await $('#status').innerText());throw err}
    report.renderer = await $('canvas').evaluate(c=>{
      const gl = c.getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    })
    console.log(report.renderer)
    const shot = async name => {
      await ready()
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      await page.screenshot({path:out+'/'+name+'.png'})
    }
    await shot('studio')
    assert([...resources].some(s=>s.endsWith('replicad_single.wasm')))
    assert.equal(page.workers().length,1)
    await page.context().setOffline(true)
    mark('WASM loaded in worker, network offline')
    mark('desktop • enclosure')
    if(!quick) await exercise()
    for(const [width,height] of [[768,1024],[390,844]]) {
      await page.setViewportSize({width,height})
      await shot('studio-'+width)
      await $('#edit').click()
      await $('#params input').first().waitFor({state:'visible'})
      if (!quick && width===390) {
        await $('[name=width]').fill('110')
        await page.waitForFunction(()=>document.querySelector('#size').textContent.startsWith('110'))
        await ready()
        await page.screenshot({path:out+'/inspector-390.png'})
      }
      await $('#shade').click({position:{x:10,y:100}})
      if (!quick && width===390) {
        await $('#menu').click()
        await $('[data-kind=box]').click()
        await ready()
        assert.equal(await $('#name').textContent(),'長方體')
      }
      mark('responsive layout '+width)
    }
    report.methods = [...methods]
    assert.deepEqual(failed,[])
    assert.deepEqual(report.methods,['GET'])
    assert(!resources.has('/commands'))
    if(report.errors.length || report.external.length) throw Error(JSON.stringify(report))
    if (!quick) fs.writeFileSync(out+'/browser.json',JSON.stringify(report,null,2)+'\n')

    async function exercise() {
      const capture = async () => createHash('sha256').update(await $('canvas').screenshot()).digest('hex')
      const drag = async button => {
        const before=await capture()
        await page.mouse.move(630,440)
        await page.mouse.down({button})
        await page.mouse.move(720,390,{steps:4})
        await page.mouse.up({button})
        assert.notEqual(before,await capture())
      }
      await drag('left')
      await drag('right')
      const prior = await capture()
      await page.mouse.wheel(0,-140)
      await page.waitForTimeout(220)
      assert.notEqual(await capture(),prior)
      await $('#fit').click()
      for (const id of ['grid','measure','wire']) {
        const toggle = $('#'+id)
        const value = await toggle.getAttribute('aria-pressed')
        await toggle.click()
        assert.notEqual(await toggle.getAttribute('aria-pressed'), value)
        await toggle.click()
      }
      await $('#view').click()
      await $('[data-view=iso]').click()
      mark('orbit, pan, wheel zoom, fit, preset')
      await $('[name=width]').fill('117')
      await page.waitForFunction(()=>document.querySelector('#save').disabled)
      await $('[name=width]').fill('125')
      await page.waitForFunction(()=>document.querySelector('#size').textContent.startsWith('125'))
      await ready()
      const download = async (button,ext) => {
        const [file] = await Promise.all([page.waitForEvent('download'),$(button).click()])
        assert(file.suggestedFilename().endsWith(ext))
        const buffer=fs.readFileSync(await file.path())
        assert(buffer.length>100)
        return buffer
      }
      const saved = await download('#save','maker.json')
      assert.equal(JSON.parse(saved).params.width,125)
      assert.equal(JSON.parse(saved).version,1)
      await $('#undo').click()
      await ready()
      assert.equal(await $('[name=width]').inputValue(),'108')
      await $('#redo').click()
      await ready()
      assert.equal(await $('[name=width]').inputValue(),'125')
      await $('[data-kind=phone]').click()
      await shot('phone')
      await $('#file').setInputFiles({name:'stored.maker.json',mimeType:'application/json',buffer:saved})
      await page.waitForFunction(()=>document.querySelector('#size').textContent.startsWith('125'))
      await ready()
      mark('resize, save, undo, redo, new part, reopen')
      await $('[name=wall]').fill('4')
      await $('[name=radius]').fill('3')
      await $('#status.error').waitFor()
      assert((await $('#status').innerText()).includes('壁厚'))
      await $('[name=radius]').fill('8')
      await ready()
      await $('#add').click()
      await $('#feature .primary').click()
      await ready()
      await $('#tree button').click()
      await $('#remove').click()
      await ready()
      assert.equal(await $('#tree button').count(),0)
      mark('invalid input rejected, recovery, boolean cut and removal')
      await $('#code').click()
      await $('#script').fill('[{"op":"set","params":{"width":120}},{"op":"validate"}]')
      await $('#commands .primary').click()
      await ready()
      assert.equal(await $('[name=width]').inputValue(),'120')
      for(const fmt of ['step','stl']) {
        await $('#export').click()
        const file = await download('[data-format='+fmt+']',fmt)
        if(fmt==='step') assert(file.toString().includes('MANIFOLD_SOLID_BREP'))
        else assert.equal(file.length,84+file.readUInt32LE(80)*50)
        report[fmt] = file.length
        fs.mkdirSync('.local/core/ui',{recursive:true})
        fs.writeFileSync('.local/core/ui/part.'+fmt,file)
      }
      mark('JSON commands, STEP and STL downloads')
      await $('[data-kind=watch]').click()
      await ready()
      await $('[name=angle]').fill('32')
      await $('[name=angle]').press('Enter')
      await shot('watch')
      await $('[data-kind=box]').click()
      await ready()
      await $('[data-kind=cylinder]').click()
      await ready()
      await $('[data-kind=enclosure]').click()
      await ready()
      mark('five editable designs')
    }
  }
} finally {
  if (browser) await browser.close()
  if (child.exitCode===null && child.signalCode===null) {
    const stop=once(child,'exit')
    child.kill('SIGINT')
    await stop
  }
}
