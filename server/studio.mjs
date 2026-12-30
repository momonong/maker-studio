import { createServer } from 'node:http'
import { randomBytes,createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { authenticate, isActive, normalizeUsername } from './accounts.mjs'

const login = await readFile(new URL('./login.html',import.meta.url),'utf8')
const app = await readFile(new URL('../dist/index.html',import.meta.url),'utf8')
const showcase = await readFile(new URL('../dist/showcase/leafclick/index.html',import.meta.url),'utf8')
const expires = 12*60*60
export function studio({secure=false,publicOrigin='',showcaseOnly=false}={}){
 const sessions=new Map(), failures=new Map()
 const cookie=secure?'__Host-maker':'maker'
 const setCookie=(id,age)=>cookie+'='+id+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':'')
 let checks=0
 const server=createServer({requestTimeout:12000,headersTimeout:9000},async(req,res)=>{
   res.setHeader('content-type','text/html; charset=utf-8')
   res.setHeader('cache-control','private, no-store')
   res.setHeader('referrer-policy','same-origin')
   res.setHeader('x-content-type-options','nosniff')
   res.setHeader('x-frame-options','DENY')
   res.setHeader('content-security-policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
   const end=(status,body='')=>{res.statusCode=status;res.end(body)}
   const error=(code,msg,design='')=>end(code,login.replace('<!--ERROR-->',msg).replace('location.hash.slice(1)',"location.hash.slice(1) || '"+design+"'"))
   const redirect=path=>{res.setHeader('location',path);end(303)}
   try{
     const local='http://'+req.headers.host
     const origin=publicOrigin||local
     if(!publicOrigin&&!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(local))return end(403)
     const path=req.url?.split('?')[0]
     if(path==='/showcase/leafclick/'||path==='/showcase/leafclick'||(showcaseOnly&&path==='/')){
       if(req.method!=='GET'&&req.method!=='HEAD')return end(405)
       return end(200,req.method==='HEAD'?'':showcase)
     }
     if(showcaseOnly||!['/','/logout'].includes(path))return end(404)
     const raw=(req.headers.cookie||'').split(/;\s*/).find(k=>k.startsWith(cookie+'='))
     const id=raw?.slice(cookie.length+1)
     const now=Date.now()
     for(const [token,s] of sessions)if(s.until<=now)sessions.delete(token)
     for(const [k,f] of failures)if(f.until<=now)failures.delete(k)
     if(req.method==='GET'&&path==='/'){
       const s=sessions.get(id)
       if(s&&await isActive(s.username,s.version)){
         const namespace=createHash('sha256').update(s.username).digest('hex').slice(0,24)
         return end(200,app.replace('<html lang=', '<html data-account="'+namespace+'" lang='))
       }
       sessions.delete(id)
       return end(200,login)
     }
     if(req.method!=='POST')return end(405)
     if(req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))return end(403)
     if(path==='/logout'){
       sessions.delete(id)
       res.setHeader('set-cookie',setCookie('',0));return redirect('/')
     }
     let size=0
     const buffers=[]
     for await(const chunk of req){size+=chunk.length;if(size>4096)return end(413);buffers.push(chunk)}
     const form=new URLSearchParams(Buffer.concat(buffers).toString('utf8'))
     const username=form.get('username')||''
     const hash=form.get('design')||''
     const design=/^leaf=[a-z0-9-]{1,55}$/.test(hash)?hash:''
     const buckets=['all','user:'+(normalizeUsername(username)||'?')]
     if(checks>=2||buckets.some((b,i)=>failures.get(b)?.n>=(i?6:30))){
       res.setHeader('retry-after','60');return error(429,'Too many sign-in attempts. Try again in a minute.',design)
     }
     for(const b of buckets){
       const f=failures.get(b)||{until:now+60000,n:0}
       f.n++;failures.set(b,f)
     }
     checks++
     let user
     try{user=await authenticate(username,form.get('password')||'')}finally{checks--}
     if(!user)return error(401,'Incorrect username or password, or the account is disabled.',design)
     failures.delete(buckets[1])
     sessions.delete(id)
     const token=randomBytes(32).toString('hex')
     if(sessions.size>=256)sessions.delete(sessions.keys().next().value)
     sessions.set(token,{...user,until:Date.now()+expires*1000})
     res.setHeader('set-cookie',setCookie(token,expires))
     return redirect(design?'/#'+design:'/')
   }catch{return end(500,'Maker Studio is temporarily unavailable.')}
 })
 server.setOrigin=url=>{publicOrigin=new URL(url).origin}
 return server
}
