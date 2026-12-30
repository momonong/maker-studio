import p0 from './leafclick/preset-0.png'
import p1 from './leafclick/preset-1.png'
import p2 from './leafclick/preset-2.png'
import p3 from './leafclick/preset-3.png'
import {createElement,Heart,Share2,Box,RotateCcw,Maximize,Minimize,ChevronLeft,ChevronRight,BookOpen,Orbit,X,Shuffle,Volume2,VolumeX,CircleHelp,Check,Plus,Trash2,Copy,Download} from 'lucide'
import {colors,defaults,presets,finishes,heights,switches,encode,decode,col,summary} from './leafclick/design.js'
import {playKey,warmAudio} from './leafclick/sound.js'
import {preview} from './leafclick/preview.js'
import {profile,switchIcon} from './leafclick/symbols.js'
import {createCard} from './leafclick/card.js'

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const icons={Heart,Share2,Box,RotateCcw,Maximize,Minimize,ChevronLeft,ChevronRight,BookOpen,Orbit,X,Shuffle,Volume2,VolumeX,CircleHelp,Check,Plus,Trash2,Copy,Download}
const icon=(name,size=18)=>createElement(icons[name],{width:size,height:size,'stroke-width':1.85,'aria-hidden':'true'}).outerHTML
all('[data-i]').forEach(node=>{
  const name=node.dataset.i
  node.outerHTML=icon(name,({CircleHelp:16,Shuffle:16,RotateCcw:17,Volume2:17,Box:16,Orbit:20})[name]||(node.parentNode.id==='favorite'?22:18))
})
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
const label=(b,t)=>{b.title=t;b.setAttribute('aria-label',t)}
let toastTimer
function toast(t){
 const a=$('#toast');a.hidden=false;a.textContent=t
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>a.hidden=true,2100)
}
const account=document.documentElement.dataset.account
const storageKey='maker-studio.leafclick.v1.'+(account||'local')
if(account){
  const form=document.createElement('form')
  form.action='/logout';form.method='post'
  form.innerHTML='<button class="text">登出</button>'
  $('.under').append(form)
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
let saved=[]
try{saved=JSON.parse(localStorage.getItem(storageKey)||'[]').filter(v=>decode(v)).slice(0,24)}catch{}
const readHash=()=>decode(new URLSearchParams(location.hash.slice(1)).get('leaf'))
let d=readHash()||{...defaults},part='body',audio=true,page=6,upTimer,held
const pages=['天還沒亮，我沿著堤防走去海邊。','早餐店的鐵門才拉到一半。','一隻白貓坐在漁網上，等船回來。','浪聲蓋過了遠處的機車聲。','雲散開了，海面多出一條銀線。','第一束陽光落在舊燈塔上。','我在口袋裡摸到昨天的車票。','背面有人畫了一艘小小的帆船。','港口的船一艘接一艘回來了。','白貓伸了個懶腰，跳下漁網。','我把車票夾回書裡，往家走去。','明天，也從這一頁開始。']
function showPage(){
 $('#page').textContent=String(page).padStart(2,'0')
 $('#line').textContent=pages[page-1]
}
function turn(key){
 const next=page+(key==='right'?1:-1)
 if(next<1||next>pages.length){toast(next<1?'已經是第一頁':'已經是最後一頁');return}
 page=next;showPage()
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   $('#page').animate([{opacity:.1,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220})
   $('#line').animate([{opacity:.2},{opacity:1}],{duration:300})
 }
}
function release(now=false){
 if(!held)return
 clearTimeout(upTimer)
 const finish=()=>{
    scene.press(null)
    if(audio)playKey(held.switch,held.height,'up')
    held=null
 }
 const ms=held.at+88-performance.now()
 if(now||ms<=0)finish()
 else upTimer=setTimeout(finish,ms)
}
function down(k){
 release(true);held={...d,at:performance.now()}
 if(audio)playKey(d.switch,d.height,'down')
 scene.press(k)
}
function demo(k,flip=false){
 down(k);release();if(flip)turn(k)
}
function viewMark(v){all('[data-view]').forEach(b=>pressed(b,b.dataset.view===v))}
const scene=preview($('#viewer'),turn,viewMark,down,release)
const resetView=(v='angle')=>{viewMark(v);scene.view(v)}
all('[data-view]').forEach(b=>b.onclick=()=>resetView(b.dataset.view))
$('#recenter').onclick=()=>resetView()
$('#expand').onclick=()=>{
 const on=$('.stage').classList.toggle('large')
 document.body.classList.toggle('expanded',on)
 for(const el of [$('header'),$('.config'),$('.ideas')])el.inert=on
 $('#expand').innerHTML=icon(on?'Minimize':'Maximize')
 label($('#expand'),on?'縮小預覽':'放大預覽')
}
all('[data-press]').forEach(b=>b.onclick=()=>demo(b.dataset.press,true))
$('#book').onclick=()=>{$('#sample').hidden=!$('#sample').hidden;label($('#book'),$('#sample').hidden?'開啟試讀頁':'收起試讀頁')}
$('#closeBook').onclick=()=>$('#book').click()
addEventListener('keydown',e=>{
 if($('#modal').open||e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='INPUT')return
 if(e.key==='Escape'&&$('.stage.large'))$('#expand').click()
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 if(!e.repeat)demo(e.key==='ArrowLeft'?'left':'right',true)
})
$('#sound').onclick=()=>{
 audio=!audio;pressed($('#sound'),audio)
 $('#sound').innerHTML=icon(audio?'Volume2':'VolumeX',17)+'模擬音效'
 if(audio){warmAudio();demo('right')}
}
const partNames={body:'外殼',left:'左鍵帽',right:'右鍵帽'}
const swatches=Object.keys(colors).slice(0,8)
const html=(values,make)=>Object.entries(values).map(([k,v])=>make(k,v)).join('')
$('#parts').innerHTML=html(partNames,(k,v)=>`<button data-part="${k}"><i></i>${v}</button>`)
$('#palette').innerHTML=swatches.map(c=>`<button class="swatch" aria-label="${col(c)}" title="${col(c)}" style="--sw:${c}" data-color="${c}"></button>`).join('')+
 `<label class="wheel" title="自訂顏色">${icon('Plus',16)}<input type="color" aria-label="自訂顏色" id="custom"></label>`
function options(key,values,make){
 $('#'+key).innerHTML=html(values,(k,v)=>`<button class="option" data-field="${key}" data-value="${k}">${make(k,v)}</button>`)
}
options('finish',finishes,(k,v)=>`<i class="ball ${k}"></i>${v}`)
options('height',heights,(k,v)=>profile(k==='low')+v)
options('switch',switches,(k,v)=>switchIcon(v.color)+`<span class="switchLabel">${v.name}<small>${v.text}</small></span>`)
$('#presets').innerHTML=presets.map(({name},i)=>`<button class="preset" data-preset="${i}"><img alt="">${name}</button>`).join('')
function palette(){
 const c=d[part],other=!swatches.includes(c)
 $('#colorLabel').textContent=col(c)
 all('[data-part]').forEach(b=>{pressed(b,b.dataset.part===part);b.style.setProperty('--dot',d[b.dataset.part])})
 all('[data-color]').forEach(b=>{
   const on=b.dataset.color===c
   pressed(b,on);b.innerHTML=on?icon('Check',17):'';b.style.color=c==='#444752'?'white':'#202126'
 })
 $('#custom').value=c
 $('.wheel').classList.toggle('active',other)
 $('.wheel').style.setProperty('--custom',other?c:'white')
 $('.wheel svg').style.display=other?'none':''
}
const fav=$('#favorite')
function updateFav(){
 const has=saved.includes(encode(d))
 pressed(fav,has);label(fav,has?'取消收藏':'加入收藏')
 $('#count').textContent=saved.length;$('#count').hidden=saved.length===0
}
function render(){
 scene.update(d);palette();updateFav()
 document.documentElement.style.setProperty('--body',d.body)
 all('[data-field]').forEach(b=>pressed(b,d[b.dataset.field]===b.dataset.value))
 all('.preset').forEach((b,i)=>pressed(b,Object.entries(presets[i].design).every(([k,v])=>d[k]===v)))
 $('#spec').textContent=d.height==='normal'?'標準 MX 相容鍵帽 · 1U':'需搭配同系列矮軸鍵帽'
}
function change(patch,write=true){
 d={...d,...patch};render()
 if(write)try{history.replaceState(null,'','#leaf='+encode(d))}catch{}
}
addEventListener('hashchange',()=>change(readHash()||defaults,false))
all('[data-part]').forEach(b=>b.onclick=()=>{part=b.dataset.part;palette()})
all('[data-color]').forEach(b=>b.onclick=()=>change({[part]:b.dataset.color}))
$('#custom').oninput=e=>change({[part]:e.target.value},false)
$('#custom').onchange=e=>change({[part]:e.target.value})
all('[data-field]').forEach(b=>b.onclick=()=>{
 const {field,value}=b.dataset;change({[field]:value})
 if(field!=='finish')demo('right')
})
all('.preset').forEach((b,i)=>b.onclick=()=>{part='body';change(presets[i].design)})
$('#reset').onclick=()=>{part='body';change(defaults);resetView();page=6;showPage();toast('已還原薄荷奶霜')}
$('#shuffle').onclick=()=>{
 const order=[...swatches]
 const take=()=>order.splice(Math.floor(Math.random()*order.length),1)[0]
 change({body:take(),left:take(),right:take()})
}
const modal=$('#modal'),content=$('#content')
function open(title,body){
 $('#modalTitle').textContent=title;content.innerHTML=body
 if(!modal.open)modal.showModal()
}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
const help={
 finish:['外殼材質','透明 PC 能看到內部零件，霧面 PC 讓輪廓更柔和。實色 ABS 會把電路藏在外殼裡。','這是材質外觀預覽。實品的透光度會隨壁厚、表面處理和製程改變。'],
 height:['軸體高度','標準軸可以搭配常見的 1U MX 素面鍵帽。矮軸能降低翻頁器的高度，需改用相容的定位板、外殼和鍵帽。','這是外形比較模型。購買前請核對軸心、鍵帽和開孔尺寸。'],
 switch:['軸體手感',...Object.values(switches).map(v=>v.name+'　'+v.hint),'切換軸體可試聽合成音效。實體阻力和音量會因品牌、鍵帽及殼體而異。']
}
all('[data-help]').forEach(b=>b.onclick=()=>{
 const [title,...lines]=help[b.dataset.help];open(title,lines.map(t=>'<p>'+t+'</p>').join(''))
})
function save(next){
 saved=next;updateFav()
 try{localStorage.setItem(storageKey,JSON.stringify(next));return true}catch{return false}
}
fav.onclick=()=>{
 const code=encode(d),has=saved.includes(code)
 if(!has&&saved.length>=24)return toast('已收藏 24 組，請先移除一組')
 const ok=save(has?saved.filter(v=>v!==code):[code,...saved])
 toast(!ok?'無法寫入本機，僅本次保留':has?'已取消收藏':'已存入我的收藏')
}
$('#library').onclick=()=>{
 open('我的收藏',saved.length?'<small>收藏保存在這個瀏覽器。選取一組即可套用。</small>':'<p>點 LeafClick 旁的愛心，把喜歡的搭配存到這裡。</p>')
 saved.forEach(code=>{
   const item=decode(code),row=document.createElement('div');row.className='saved'
   row.innerHTML=`<button><img alt="">${summary(item)}</button><button aria-label="移除這組收藏">${icon('Trash2')}</button>`
   row.querySelector('img').src=scene.thumbnail(item,185,125)
   row.firstChild.onclick=()=>{change(item);modal.close()}
   row.lastChild.onclick=()=>{save(saved.filter(v=>v!==code));$('#library').click()}
   content.append(row)
 })
}
$('#share').onclick=async()=>{
 const code=encode(d),url=new URL(location.href);url.hash='leaf='+code
 const online=/^https?:$/.test(url.protocol)
 open('分享設計',`<img id="card" alt="LeafClick 設計卡" hidden><p id="cardWait">正在製作設計卡…</p>
 ${online?'<input id="link" readonly aria-label="設計連結"><button class="strong" id="copy">'+icon('Copy')+'複製設計連結</button><small>開啟連結即可還原搭配。對方需要有網站的瀏覽權限。</small>':'<small>可將設計卡或含這組搭配的離線網頁傳給朋友。</small>'}
 <a id="download" download="LeafClick-${code}.png" hidden>下載設計卡 PNG</a>
 <a id="portable" download="LeafClick-${code}.html">下載互動網頁 HTML</a>`)
 const card=$('#card'),wait=$('#cardWait'),download=$('#download')
 if(online){
   const link=$('#link');link.value=url.href;link.onclick=()=>link.select()
   $('#copy').onclick=async e=>{
     const b=e.currentTarget
     try{await navigator.clipboard.writeText(link.value);b.textContent='已複製連結'}
     catch{link.select();b.textContent='已選取連結，請手動複製'}
   }
 }
 if(!account){
 const portable=new Blob([original.replace('<html lang=', '<html data-initial="'+code+'" lang=')],{type:'text/html;charset=utf-8'})
 const blob=URL.createObjectURL(portable)
 $('#portable').href=blob
 modal.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(blob),2000),{once:true})
 }else $('#portable').remove()
 try{
   const data=await createCard(scene.photo(d,930,610),d)
   card.src=data;card.hidden=false;wait.hidden=true;download.href=data;download.hidden=false
 }catch{wait.textContent=summary(d)}
}
showPage();render()
all('.preset img').forEach((img,i)=>img.src=[p0,p1,p2,p3][i])
