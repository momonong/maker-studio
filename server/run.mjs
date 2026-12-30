import { studio } from './studio.mjs'
import { spawn } from 'node:child_process'
import { listAccounts } from './accounts.mjs'
const port=Number(process.env.PORT||3000)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT must be an integer from 1 to 65535.')
const showcaseOnly=process.argv.includes('--showcase')||process.argv.includes('--share')
const share=process.argv.includes('--share')
const origin=process.env.MAKER_ORIGIN||''
if(origin&&(!origin.startsWith('https://')||new URL(origin).origin!==origin||share))throw Error('Set MAKER_ORIGIN to an HTTPS origin without a path or trailing slash. Omit it when using --share.')
if(!showcaseOnly&&!(await listAccounts()).some(a=>a.enabled)){
  console.error('No active accounts. Run ./maker account add <username> to create one.')
  process.exit(1)
}
const server=studio({showcaseOnly,secure:share||!!origin,publicOrigin:origin})
const local='http://127.0.0.1:'+port
server.on('error',err=>{console.error('Could not start Maker Studio.',err.code);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>{
 if(!share){console.log('Maker Studio  '+(origin||local));return}
 const proc=spawn('cloudflared',['tunnel','--no-autoupdate','--url',local],{stdio:['ignore','pipe','pipe']})
 let ready=false
 const listen=chunk=>{
   const url=chunk.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0]
   if(!url||ready)return
   ready=true;server.setOrigin(url)
   console.log('Anyone with this link can view the showcase without signing in. Press Ctrl+C to stop sharing.\n'+url+'/showcase/leafclick/')
 }
 proc.stdout.on('data',listen);proc.stderr.on('data',listen)
 proc.on('error',()=>{console.error('Could not find cloudflared. Install it or run ./maker start.');server.close();process.exitCode=1})
 proc.on('exit',code=>{if(!ready)console.error('Could not create a share link. Try again later.');server.close();if(code)process.exitCode=1})
 const stop=()=>{proc.kill('SIGTERM');server.close()}
 process.once('SIGTERM',stop);process.once('SIGINT',stop)
})
