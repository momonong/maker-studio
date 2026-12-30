import p0 from './leafclick/preset-0.png'
import p1 from './leafclick/preset-1.png'
import p2 from './leafclick/preset-2.png'
import p3 from './leafclick/preset-3.png'
import {createElement,Heart,Share2,Box,RotateCcw,Maximize,Minimize,ChevronLeft,ChevronRight,BookOpen,Orbit,X,Shuffle,Volume2,VolumeX,CircleHelp,Check,Plus,Trash2,Copy,Download} from 'lucide'
import {colors,defaults,presets,finishes,heights,switches,encode,decode,col,summary,parseHex} from './leafclick/design.js'
import {playKey,warmAudio} from './leafclick/sound.js'
import {preview} from './leafclick/preview.js'
import {profile,switchIcon} from './leafclick/symbols.js'
import {sharePanel} from './leafclick/share-panel.js'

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
const publicView=document.documentElement.dataset.showcase==='leafclick'
const account=publicView?null:document.documentElement.dataset.account
const storageKey='maker-studio.leafclick.v1.'+(publicView?'showcase':account||'local')
if(account){
  const form=document.createElement('form')
  form.action='/logout';form.method='post'
  form.innerHTML='<button class="text">Sign out</button>'
  $('.under').append(form)
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
let saved=[]
try{saved=JSON.parse(localStorage.getItem(storageKey)||'[]').filter(v=>decode(v)).slice(0,24)}catch{}
const readHash=()=>decode(new URLSearchParams(location.hash.slice(1)).get('leaf'))
let d=readHash()||{...defaults},part='body',audio=true,page=6,upTimer,held
const pages=['Before dawn, I walked along the seawall.','The breakfast shop’s shutter was halfway up.','A white cat sat on a fishing net, waiting for the boats.','The waves drowned out a distant scooter.','The clouds parted. A silver line traced the sea.','The first sunlight fell on the old lighthouse.','I found yesterday’s ticket in my pocket.','Someone had drawn a tiny sailboat on the back.','One by one, the boats slipped back into port.','The cat stretched and hopped off the net.','I tucked the ticket back in my book and headed home.','Tomorrow I’ll start on this page again.']
function showPage(){
 $('#page').textContent=String(page).padStart(2,'0')
 $('#line').textContent=pages[page-1]
}
function turn(key){
 const next=page+(key==='right'?1:-1)
 if(next<1||next>pages.length){toast(next<1?'You’re on the first page.':'You’re on the last page.');return}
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
 label($('#expand'),on?'Collapse preview':'Expand preview')
}
all('[data-press]').forEach(b=>b.onclick=()=>demo(b.dataset.press,true))
$('#book').onclick=()=>{$('#sample').hidden=!$('#sample').hidden;label($('#book'),$('#sample').hidden?'Show sample page':'Hide sample page')}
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
 $('#sound').innerHTML=icon(audio?'Volume2':'VolumeX',17)+'Sound'
 if(audio){warmAudio();demo('right')}
}
const partNames={body:'Case',left:'Left key',right:'Right key'}
const swatches=Object.keys(colors).slice(0,8)
const html=(values,make)=>Object.entries(values).map(([k,v])=>make(k,v)).join('')
$('#parts').innerHTML=html(partNames,(k,v)=>`<button data-part="${k}"><i></i>${v}</button>`)
$('#palette').innerHTML=swatches.map(c=>`<button class="swatch" aria-label="${col(c)}" title="${col(c)}" style="--sw:${c}" data-color="${c}"></button>`).join('')+
 `<label class="wheel" title="Custom color">${icon('Plus',16)}<input type="color" aria-label="Custom color" id="custom"></label>`
function options(key,values,make){
 $('#'+key).innerHTML=html(values,(k,v)=>`<button class="option" data-field="${key}" data-value="${k}">${make(k,v)}</button>`)
}
options('finish',finishes,(k,v)=>`<i class="ball ${k}"></i>${v}`)
options('height',heights,(k,v)=>profile(k==='low')+v)
options('switch',switches,(k,v)=>switchIcon(v.color)+`<span class="switchLabel">${v.name}<small>${v.text}</small></span>`)
$('#presets').innerHTML=presets.map(({name},i)=>`<button class="preset" data-preset="${i}"><img alt="">${name}</button>`).join('')
const hex=$('#hex')
function hexError(invalid){
 hex.setAttribute('aria-invalid',String(invalid))
 $('#colorLabel').hidden=invalid
 $('#hexError').hidden=!invalid
}
function syncHex(){
 hex.value=d[part].toUpperCase()
 hex.setAttribute('aria-label',partNames[part]+' hex color')
 hexError(false)
}
// Keep unfinished edits in the field, outside the saved and shared design.
hex.onfocus=()=>hex.select()
hex.oninput=()=>hexError(!/^#?[0-9a-f]{0,6}$/i.test(hex.value.trim()))
hex.onkeydown=e=>{
 if(e.isComposing||!['Enter','Escape'].includes(e.key))return
 e.preventDefault()
 if(e.key==='Escape')syncHex()
 else if(!parseHex(hex.value)){hexError(true);hex.select();return}
 hex.blur()
}
hex.onblur=()=>{
 const color=parseHex(hex.value)
 if(!color)toast('Use 3 or 6 hex digits, like #ABC or #9ACFB9.')
 if(color&&color!==d[part])change({[part]:color})
 else syncHex()
}
function palette(){
 const c=d[part],other=!swatches.includes(c)
 $('#colorLabel').textContent=colors[c]||'Custom'
 syncHex()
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
 pressed(fav,has);label(fav,has?'Remove from favorites':'Add to favorites')
 $('#count').textContent=saved.length;$('#count').hidden=saved.length===0
}
function render(){
 scene.update(d);palette();updateFav()
 document.documentElement.style.setProperty('--body',d.body)
 all('[data-field]').forEach(b=>pressed(b,d[b.dataset.field]===b.dataset.value))
 all('.preset').forEach((b,i)=>pressed(b,Object.entries(presets[i].design).every(([k,v])=>d[k]===v)))
 $('#spec').textContent=d.height==='normal'?'1U MX keycaps':'Matching low-profile caps'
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
$('#reset').onclick=()=>{part='body';change(defaults);resetView();page=6;showPage();toast('Reset to Mint Cream')}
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
 finish:['Case material','Clear polycarbonate (PC) shows the parts inside. Frosted PC softens their outlines. Solid ABS hides the circuitry.','This preview is approximate. Wall thickness, surface finish and manufacturing all affect how much light passes through.'],
 height:['Switch height','Standard switches fit common blank 1U MX keycaps. Low-profile switches make the device slimmer and need a matching plate, case and keycaps.','Use the preview to compare shapes. Check the stem, keycap and cutout dimensions before buying parts.'],
 switch:['Switch feel',...Object.values(switches).map(v=>v.name+' · '+v.hint),'Select a switch to hear a simulated keypress. Actual feel and volume vary by brand, keycaps and case.']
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
 if(!has&&saved.length>=24)return toast('You have 24 favorites. Remove one to save another.')
 const ok=save(has?saved.filter(v=>v!==code):[code,...saved])
 toast(!ok?'Storage unavailable. Changes last only for this session.':has?'Removed from favorites':'Added to favorites')
}
$('#library').onclick=()=>{
 open('Favorites',saved.length?'<small>Favorites are saved in this browser. Select a design to use it.</small>':'<p>Tap the heart next to LeafClick to save a design here.</p>')
 saved.forEach(code=>{
   const item=decode(code),row=document.createElement('div');row.className='saved'
   row.innerHTML=`<button><img alt="">${summary(item)}</button><button aria-label="Remove from favorites">${icon('Trash2')}</button>`
   row.querySelector('img').src=scene.thumbnail(item,185,125)
   row.firstChild.onclick=()=>{change(item);modal.close()}
   row.lastChild.onclick=()=>{save(saved.filter(v=>v!==code));$('#library').click()}
   content.append(row)
 })
}
$('#share').onclick=()=>sharePanel({
 design:{...d},scene,open,modal,icon,
 portable:!account&&!/^https?:$/.test(location.protocol)?original:null
})
showPage();render()
all('.preset img').forEach((img,i)=>img.src=[p0,p1,p2,p3][i])
