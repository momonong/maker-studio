import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'

if (process.argv.includes('--live')) throw Error('This test is loopback only')
const out = '.local/showcase'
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
  const path='/showcase/leafclick/'
  const canonical='https://maker.momonong.me'+path
  const code='9acfb9-f6f3e9-ff9861-clear-low-red'
  const viewport={width:1440,height:900}, errors=[], requests=[]
  function watch(page){
    page.on('pageerror', e=>errors.push(e.message.slice(0,180)))
    page.on('console', m=>{if(m.type()==='error') errors.push(m.text().slice(0,160))})
    page.setDefaultTimeout(15000)
  }
  async function capture(page,name,width) {
    await page.setViewportSize({width,height:width===1440?900:844})
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(350)
    await page.screenshot({path:out+'/'+name+'.png',fullPage:true})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),name)
  }
  const guest=await browser.newContext({viewport,locale:'en-US'})
  const p=await guest.newPage()
  watch(p)
  p.on('request',r=>requests.push([r.method(),new URL(r.url()).pathname]))
  const res=await p.goto(origin+path+'?private=must-not-copy#leaf='+code)
  assert.equal(res.status(),200)
  await p.waitForSelector('[data-value=low][aria-pressed=true]')
  assert.equal(await p.getAttribute('html','lang'),'zh-Hant')
  assert.equal((await p.innerText('#share')).trim(),'展示與分享')
  assert(await p.isVisible('#viewer canvas'),errors.join(','))
  for (const width of [1440,768,390,320]) await capture(p,'guest-zh-'+width,width)
  await p.click('#language')
  assert.equal((await p.innerText('#share')).trim(),'Show & Share')
  for(const width of [390,1440]) await capture(p,'guest-en-'+width,width)
  assert.equal(new URL(p.url()).hash,'#leaf='+code)
  for(const view of ['top','side','angle']){
    await p.click('[data-view='+view+']')
    assert.equal(await p.getAttribute('[data-view='+view+']','aria-pressed'),'true')
  }
  await p.click('#expand')
  assert(await p.isVisible('.stage.large'))
  await p.keyboard.press('Escape')
  await p.click('#book')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.innerText('#page'),'07')
  await p.click('#closeBook')
  await p.click('#favorite')
  await p.reload()
  await p.waitForSelector('#favorite[aria-pressed=true]')
  assert.equal(await p.getAttribute('html','lang'),'en')
  await p.click('#language')
  await p.click('[data-part=left]')
  await p.fill('#hex','#bca')
  await p.press('#hex','Enter')
  await p.click('[data-value=solid]')
  await p.click('[data-value=silent]')
  await p.click('#share')
  await p.waitForSelector('#download:visible')
  const variation=await p.inputValue('#link')
  assert.equal(variation,canonical+'#leaf=9acfb9-bbccaa-ff9861-solid-low-silent')
  assert(await p.evaluate(()=>document.querySelector('#shareQR').width>100))
  await capture(p,'share',390)
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
  const data=fs.readFileSync(await dl.path())
  assert.equal(data.toString('ascii',1,4),'PNG')
  assert.equal(data.readUInt32BE(16),960)
  assert.equal(data.readUInt32BE(20),1080)
  await dl.saveAs(out+'/card.png')
  assert(requests.every(([verb,url])=>verb==='GET'&&url===path),JSON.stringify(requests))
  await guest.close()
  const fallback=await browser.newPage({viewport:{width:390,height:844}})
  watch(fallback)
  await fallback.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(k,...rest){return k.startsWith('webgl')?null:get.call(this,k,...rest)}
  })
  await fallback.goto(origin+path+new URL(variation).hash)
  await fallback.waitForSelector('#fallback:visible')
  await fallback.click('[data-view=side]')
  await fallback.click('[data-part=left]')
  assert.equal((await fallback.inputValue('#hex')).toLowerCase(),'#bbccaa')
  assert.equal(await fallback.getAttribute('[data-value=silent]','aria-pressed'),'true')
  await capture(fallback,'fallback',390)
  await fallback.goto(origin+path+'#leaf='+code)
  await fallback.waitForSelector('[data-value=red][aria-pressed=true]')
  await fallback.click('[data-part=left]')
  assert.equal((await fallback.inputValue('#hex')).toLowerCase(),'#f6f3e9')
  await fallback.close()
  console.log('Guest, six-field link, favorites, QR, PNG and fallback passed')
  const ctx=await browser.newContext({viewport,httpCredentials:{origin,username,password}})
  const w=await ctx.newPage()
  watch(w)
  await w.goto(origin)
  await w.waitForFunction(()=>document.querySelector('#valid')?.innerText.includes('有效'))
  await capture(w,'workspace-zh',1440)
  await w.fill('[name=width]','120')
  await w.waitForFunction(()=>document.querySelector('#size')?.textContent.startsWith('120'))
  await w.click('#language')
  await w.waitForFunction(()=>document.querySelector('#valid')?.innerText.includes('Valid'))
  assert((await w.innerText('#size')).startsWith('120'))
  for(const width of [1440,768,390,320]) await capture(w,'workspace-en-'+width,width)
  await w.click('#showcase')
  const link=w.locator('#showcaseProjects a')
  await link.waitFor()
  assert.equal(await link.getAttribute('href'),path)
  await capture(w,'picker',390)
  const [tab]=await Promise.all([ctx.waitForEvent('page'),link.click()])
  await tab.waitForSelector('[data-part=body]')
  assert.equal(await tab.getAttribute('html','lang'),'en')
  assert.equal(await tab.evaluate(()=>window.opener===null),true)
  assert.equal(tab.url(),origin+path)
  await tab.close()
  await w.click('#language')
  await capture(w,'workspace-zh-mobile',390)
  assert((await w.innerText('#size')).startsWith('120'))
  await w.click('#undo')
  await w.waitForFunction(()=>document.querySelector('#size')?.textContent.startsWith('108'))
  assert.deepEqual(errors,[])
  console.log('Workspace, undo, new tab and locale passed. Browser',browser.version())
} finally {
  await browser?.close()
  if(server?.pid&&server.exitCode===null)process.kill(-server.pid,'SIGTERM')
}
