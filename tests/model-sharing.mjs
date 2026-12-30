import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'

if (process.argv.includes('--live')) throw Error('This test is loopback only')
const out = '.local/model-sharing'
fs.mkdirSync(out,{mode:0o700,recursive:true})
let origin, username, password, server, browser
try {
  {
    server=spawn('.venv/bin/python',['-m','tests.remote_fixture'],{
      stdio:['ignore','ignore','inherit','pipe'], detached:true,env:{...process.env,PYTHONPATH:process.cwd()}})
    const [b]=await Promise.race([once(server.stdio[3],'data'),once(server,'exit').then(()=>{throw Error('fixture')})])
    ;[origin,password]=b.toString().trim().split(' ')
    username='fixture'
    b.fill(0)
  }
  const anon=await fetch(origin,{redirect:'error'})
  assert.equal(anon.status,401)
  assert.match(anon.headers.get('www-authenticate'),/Basic realm="Maker Studio"/)
  browser=await chromium.launch({executablePath: process.env.CHROME_PATH,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking']})
  const viewport = {width:1440,height:900}
  const owner = await browser.newContext({viewport,httpCredentials:{origin,username,password}})
  const guest = await browser.newContext({viewport,permissions:['clipboard-read','clipboard-write']})
  const w = await owner.newPage(), p = await guest.newPage()
  const errors=[], writes=[], guestRequests=[]
  for (const page of [w,p]) {
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(15000)
  }
  w.on('request',r=>{
    if (r.method()==='POST') writes.push([new URL(r.url()).pathname,r.postDataBuffer()])
  })
  w.on('response',r=>{if (r.status()>=400 && r.status()!==401) errors.push(r.status())})
  p.on('request',r=>guestRequests.push([r.method(),r.url()]))
  async function capture(page,name,width) {
    await page.setViewportSize({width,height:width===1440 ? 900:844})
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(300)
    await page.screenshot({path:out+'/'+name+'.png',fullPage:true})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name)
  }
  await w.goto(origin)
  const keys = []
  const ready = kind=>w.waitForFunction(kind=>document.querySelector('[data-kind="'+kind+'"][aria-pressed=true]')
    && !document.querySelector('#save').disabled && document.querySelector('#valid')?.textContent.includes('有效'),kind)
  await ready('enclosure')
  await w.fill('[name=width]','-1')
  await w.click('#showcase')
  assert(await w.isDisabled('#createShare'))
  await w.click('#showcaseDialog .close')
  await w.fill('[name=width]','120')
  await w.waitForFunction(()=>document.querySelector('#size').textContent.startsWith('120'))
  assert.equal(writes.length,0)
  const kinds=await w.locator('[data-kind]').evaluateAll(all=>all.map(b=>b.dataset.kind))
  assert(kinds.length>=5)
  for (const kind of kinds) {
    if (kind!=='enclosure') await w.click('[data-kind='+kind+']')
    await ready(kind)
    const before = writes.length
    await w.click('#showcase')
    await w.waitForSelector('#showcaseProjects a')
    assert.equal(writes.length,before)
    assert.equal(await w.isEnabled('#createShare'),true)
    await w.click('#createShare')
    await w.waitForFunction(()=>document.querySelector('#shareUrl').value || document.querySelector('#shareStatus.error'))
    assert.deepEqual(errors,[])
    const link = await w.inputValue('#shareUrl')
    assert.equal(new URL(link).origin, origin)
    assert.equal(new URL(link).pathname,'/showcase/model/')
    const key = new URL(link).hash.slice(1)
    keys.push(key)
    assert.match(key,/^[a-f0-9]{32}$/)
    const spec = JSON.parse(writes[before][1])
    assert.deepEqual(Object.keys(spec).sort(),['color','size'])
    const chunks = writes.slice(before+1)
    assert(chunks.every(([path,data])=>path==='/api/shares/'+key && data.length<=61440))
    const bytes=Buffer.concat(chunks.map(([,data])=>data))
    assert.equal(bytes.length,spec.size)
    assert.equal(bytes.length%18,0)
    const mesh = origin+'/showcase/mesh/'+key
    assert.deepEqual(Buffer.from(await (await fetch(mesh)).arrayBuffer()),bytes)
    assert.equal((await fetch(origin+'/api/shares')).status,401)
    await w.waitForSelector('[data-id="'+key+'"]')
    if(kind==='enclosure') {
      await capture(w,'create',1440)
      await capture(w,'create-phone',390)
      await w.setViewportSize(viewport)
    }
    await w.click('#showcaseDialog .close')
    await p.goto(link)
    await p.waitForSelector('body[data-state=ready]')
    assert.equal(await p.inputValue('#hex'),spec.color.toUpperCase())
    assert.equal(await p.getAttribute('#viewer','data-renderer'),'webgl')
    if(kind==='enclosure') {
      for (const width of [1440,768,390,320]) await capture(p,'guest-'+width,width)
      await p.click('#language')
      assert.equal(await p.getAttribute('html','lang'),'en')
      await capture(p,'english',390)
      await p.click('#language')
      for (const view of ['top','side','angle']) await p.click('[data-view='+view+']')
      await p.click('#expand')
      await p.click('#expand')
      await p.click('[data-material=metal]')
      await p.fill('#hex','#cda')
      await p.press('#hex','Enter')
      await p.click('#share')
      await p.waitForSelector('#download:visible')
      const variant = link+'.ccddaa.metal'
      assert.equal(await p.inputValue('#link'),variant)
      assert(await p.evaluate(()=>document.querySelector('#shareQR').width>100))
      await p.click('#copy')
      assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),variant)
      const [download]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
      assert.equal(fs.readFileSync(await download.path()).toString('ascii',1,4),'PNG')
      await capture(p,'sharing',390)
      const other=await browser.newPage({viewport:{width:390,height:844}})
      await other.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(k,...rest){return k.startsWith('webgl')?null:get.call(this,k,...rest)}
      })
      await other.goto(variant)
      await other.waitForSelector('#viewer[data-renderer=canvas]')
      assert.equal(await other.inputValue('#hex'),'#CCDDAA')
      assert.equal(await other.getAttribute('[data-material=metal]','aria-pressed'),'true')
      await capture(other,'fallback',390)
      await other.close()
      await p.goto(link)
      await p.waitForFunction(c=>document.querySelector('#hex')?.value===c,spec.color.toUpperCase())
      await p.setViewportSize(viewport)
    }
    console.log(kind,bytes.length,'bytes in',chunks.length,'chunks')
  }
  assert.equal(new Set(keys).size,kinds.length)
  assert(guestRequests.every(([method,url])=>method==='GET' && url.startsWith(origin+'/showcase/')))
  await w.click('#showcase')
  await w.waitForSelector('[data-id]')
  assert.equal(await w.locator('#shareList [data-id]').count(),kinds.length)
  w.once('dialog',d=>d.accept())
  await w.click('[data-id="'+keys.at(-1)+'"] .revokeShare')
  await w.waitForFunction(n=>document.querySelectorAll('#shareList [data-id]').length===n,kinds.length-1)
  await p.reload()
  await p.waitForSelector('body[data-state=error]')
  assert(await p.isDisabled('#share'))
  assert.equal((await fetch(origin+'/showcase/mesh/'+keys[0])).status,200)
  assert.deepEqual(errors,[])
  console.log('Anonymous preview, re-share, QR, clipboard, PNG, fallback, revocation passed',browser.version())
} finally {
  await browser?.close()
  if(server?.pid && server.exitCode===null) process.kill(-server.pid,'SIGTERM')
}
