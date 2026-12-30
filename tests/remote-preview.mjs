import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {once} from 'node:events'

if (process.argv.includes('--live')) throw Error('This test is loopback only')
const out = '.local/remote/ui'
fs.mkdirSync(out,{mode:0o700,recursive:true})
let origin, username, password, server, browser
const report={live:false, errors:[], files:{}, requests:{}, workers:0, wasm:0, outside:[]}
let stage='connection',page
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
  report.browser=browser.version()
  const ctx=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-TW',
    httpCredentials:{origin,username,password}})
  password=null
  page=await ctx.newPage()
  page.setDefaultTimeout(40000)
  const r=report.requests
  ctx.on('request',req=>{
    const url=new URL(req.url())
    if (url.origin!==origin) report.outside.push(url.hostname)
    if (url.pathname.endsWith('.wasm')) report.wasm++
    if (url.pathname==='/commands') report.errors.push('legacy endpoint')
    if (url.pathname.startsWith('/api/jobs')) r[req.method()]=(r[req.method()]||0)+1
  })
  page.on('response',resp=>{
    if (resp.status()>=400 && resp.status()!==401 && resp.status()!==404)
      report.errors.push(resp.status())
  })
  page.on('pageerror',e=>report.errors.push(e.name))
  page.on('worker',()=>report.workers++)
  const ready=async width=>{
    await page.waitForFunction(w=>document.querySelector('#size')?.textContent.startsWith(w)
      && document.querySelector('#valid')?.textContent.includes('有效') && !document.querySelector('#save').disabled
      && !document.querySelector('#status').textContent,width)
    await page.evaluate(()=>document.fonts.ready)
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  }
  const download=async (button,name)=>{
    const [file]=await Promise.all([page.waitForEvent('download'),page.click(button)])
    const to=out+'/'+name
    await file.saveAs(to)
    report.files[name]=fs.statSync(to).size
    assert(report.files[name]>100)
  }
  stage='default'
  await page.goto(origin)
  await ready('108')
  assert.equal(report.workers,1)
  assert(report.wasm)
  assert(!r.POST)
  await page.click('#engine')
  assert(!r.POST)
  await page.screenshot({path:out+'/location.png'})
  stage='opt in'
  await page.click('#selectRemote')
  await ready('108')
  assert.equal(r.POST,1)
  assert.equal(await page.locator('#engineLabel').innerText(),'CJScope')
  stage='edit'
  await page.fill('[name=width]','120')
  await ready('120')
  await page.screenshot({path:out+'/workspace.png'})
  await download('#save','part.maker.json')
  for(const fmt of ['step','stl']){
    stage='export '+fmt
    await page.click('#export')
    await download('[data-format='+fmt+']','part.'+fmt)
  }
  stage='switch back'
  const submitted=r.POST
  await page.click('#engine')
  await page.click('#selectLocal')
  await ready('120')
  assert.equal(r.POST,submitted)
  await page.click('#undo')
  await ready('108')
  assert.equal(r.POST,submitted)
  stage='remote first'
  const w=report.workers, binaries=report.wasm
  await page.setViewportSize({width:390,height:844})
  await page.goto(origin+'/?compute=cjscope')
  await page.locator('#selectRemote').waitFor()
  assert.equal(r.POST,submitted)
  await page.click('#selectRemote')
  await page.locator('#cancelJob').click()
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('取消'))
  assert(r.DELETE)
  stage='recover'
  await page.click('#engine')
  await page.click('#selectRemote')
  await ready('108')
  assert.equal(w,report.workers)
  assert.equal(binaries,report.wasm)
  report.remoteFirstNoWasm=true
  assert.deepEqual(report.errors,[])
  await page.screenshot({path:out+'/mobile.png'})
  console.log(report)
  fs.writeFileSync(out+'/browser.json',JSON.stringify(report,null,2)+'\n')
} catch(err) {
  console.error(stage,err.name,report)
  if (page) console.error((await page.locator('#status').textContent({timeout:1000}).catch(()=>''))?.slice(0,100))
  process.exitCode=1
} finally {
  if(browser) await browser.close()
  if(server?.pid && server.exitCode===null) process.kill(-server.pid,'SIGTERM')
}
