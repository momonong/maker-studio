import { studio } from './studio.mjs'
import { spawn } from 'node:child_process'
import { listAccounts } from './accounts.mjs'
const port=Number(process.env.PORT||3000)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT 無效')
const showcaseOnly=process.argv.includes('--showcase')||process.argv.includes('--share')
const share=process.argv.includes('--share')
const origin=process.env.MAKER_ORIGIN||''
if(origin&&(!origin.startsWith('https://')||new URL(origin).origin!==origin||share))throw Error('請單獨指定 HTTPS 網址 MAKER_ORIGIN，不含路徑。')
if(!showcaseOnly&&!(await listAccounts()).some(a=>a.enabled)){
  console.error('請先執行 ./maker account add <username> 建立帳號。')
  process.exit(1)
}
const server=studio({showcaseOnly,secure:share||!!origin,publicOrigin:origin})
const local='http://127.0.0.1:'+port
server.on('error',err=>{console.error('啟動失敗',err.code);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>{
 if(!share){console.log('Maker Studio  '+(origin||local));return}
 const proc=spawn('cloudflared',['tunnel','--no-autoupdate','--url',local],{stdio:['ignore','pipe','pipe']})
 let ready=false
 const listen=chunk=>{
   const url=chunk.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0]
   if(!url||ready)return
   ready=true;server.setOrigin(url)
   console.log('請分享下方免登入的展示頁。結束請按 Ctrl+C。\n'+url+'/showcase/leafclick/')
 }
 proc.stdout.on('data',listen);proc.stderr.on('data',listen)
 proc.on('error',()=>{console.error('找不到 cloudflared。請先安裝或使用 ./maker start。');server.close();process.exitCode=1})
 proc.on('exit',code=>{if(!ready)console.error('暫時無法建立分享網址。');server.close();if(code)process.exitCode=1})
 const stop=()=>{proc.kill('SIGTERM');server.close()}
 process.once('SIGTERM',stop);process.once('SIGINT',stop)
})
