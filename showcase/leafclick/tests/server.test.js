import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
const temp=await mkdtemp(join(tmpdir(),'leafclick-'))
process.env.MAKER_DATA_DIR=temp
const {studio}=await import('../server/studio.mjs')
const pw=randomBytes(22).toString('hex'), pw2=randomBytes(18).toString('hex')
function cli(action,input){
 const child=spawnSync(process.execPath,['scripts/accounts.mjs',action,...(action==='list'?[]:['Reader']),...(input?['--password-stdin']:[])],{encoding:'utf8',input})
 assert.equal(child.status,0,child.stderr)
 assert(!child.stdout.includes(pw))
 return child.stdout
}
test('CLI and session lifecycle with a shared design',async t=>{
 const server=studio()
 t.after(async()=>{server.close();await rm(temp,{recursive:true,force:true})})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const base='http://127.0.0.1:'+server.address().port,hash='leaf=9acfb9-f6f3e9-ff9861-clear-low-red'
 const post=(password,url='/',cookie='',origin=base)=>fetch(base+url,{method:'POST',body:new URLSearchParams({username:'reader',password,design:hash}),headers:{cookie,origin},redirect:'manual'})
 const get=async cookie=>(await fetch(base+'/',{headers:{cookie}})).text()
 cli('add',pw)
 assert.match(cli('list'),/reader\s+enabled/)
 const file=join(temp,'accounts.json')
 assert(!(await readFile(file,'utf8')).includes(pw))
 if(process.platform!=='win32')assert.equal((await stat(file)).mode&0o777,0o600)
 const loginPage=await get('')
 assert.match(loginPage,/<html lang="en">/)
 assert.match(loginPage,/Sign in to Maker Studio/)
 assert.match(loginPage,/Username or email/)
 assert.match(loginPage,/Password/)
 assert.match(loginPage,/<button>Sign in<\/button>/)
 const policy=(await fetch(base+'/')).headers.get('referrer-policy')
 assert.equal(policy,'same-origin')
 assert.equal((await fetch(base+'/.maker-data/accounts.json')).status,404)
 assert.equal((await fetch(base+'/dist/index.html')).status,404)
 assert.equal((await post(pw,'/','','https://example.com')).status,403)
 const denied=await post(pw2)
 assert.equal(denied.status,401)
 assert.match(await denied.text(),/Incorrect username or password, or the account is disabled\./)
 async function login(p){
   const res=await post(p)
   assert.equal(res.status,303)
   assert.equal(res.headers.get('location'),'/#'+hash)
   const header=res.headers.get('set-cookie')
   assert.match(header,/HttpOnly; SameSite=Lax/)
   const cookie=header.split(';')[0]
   assert.match(await get(cookie),/<html data-account="[a-f0-9]+"/)
   return cookie
 }
 const external=studio({secure:true})
 external.setOrigin('https://example.trycloudflare.com')
 external.listen(0,'127.0.0.1')
 await once(external,'listening')
 t.after(()=>external.close())
 const secureResponse=await fetch('http://127.0.0.1:'+external.address().port+'/',{
   headers:{origin:'https://example.trycloudflare.com'},method:'POST',redirect:'manual',
   body:new URLSearchParams({username:'reader',password:pw})
 })
 assert.equal(secureResponse.status,303)
 assert.match(secureResponse.headers.get('set-cookie'),/^__Host-maker=.*; Secure$/)
 const first=await login(pw)
 cli('passwd',pw2); assert.match(await get(first),/Sign in to Maker Studio/)
 assert.equal((await post(pw)).status,401)
 const next=await login(pw2)
 cli('disable');assert.match(await get(next),/Sign in to Maker Studio/)
 assert.equal((await post(pw2)).status,401)
 cli('enable');assert.match(await get(next),/Sign in to Maker Studio/)
 const last=await login(pw2)
 assert.equal((await post('','/logout',last)).status,303)
 assert.match(await get(last),/Sign in to Maker Studio/)
 for(let i=0;i<6;i++)assert.equal((await post('bad')).status,401)
 const limited=await post('bad')
 assert.equal(limited.status,429)
 assert.match(await limited.text(),/Too many sign-in attempts\. Try again in a minute\./)
})

test('public view has no account data, private routes stay protected',async t=>{
 for(const showcaseOnly of [true,false]){
   const server=studio({showcaseOnly})
   t.after(()=>server.close())
   server.listen(0,'127.0.0.1')
   await once(server,'listening')
   const base='http://127.0.0.1:'+server.address().port
   const root=await (await fetch(base+'/')).text()
   if(showcaseOnly)assert.match(root,/data-showcase="leafclick"/)
   else assert.match(root,/Sign in to Maker Studio/)
   const shared=await fetch(base+'/showcase/leafclick/')
   assert.equal(shared.status,200)
   assert.equal(shared.headers.get('set-cookie'),null)
   const html=await shared.text()
   assert.match(html,/<html data-showcase="leafclick"/)
   assert.doesNotMatch(html,/<html data-account=/)
   assert.equal((await fetch(base+'/showcase/leafclick/',{method:'POST'})).status,405)
   assert.equal((await fetch(base+'/.maker-data/accounts.json')).status,404)
   if(showcaseOnly)assert.equal((await fetch(base+'/logout',{method:'POST'})).status,404)
 }
})
