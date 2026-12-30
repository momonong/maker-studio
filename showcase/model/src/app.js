import { createElement, Share2, Box, RotateCcw, Maximize, Minimize, Orbit, Minus, Plus, Check, Shuffle, X, Copy, Download } from 'lucide'
import { language, t, toggleLanguage } from '../../leafclick/src/leafclick/locale.js'
import { colors, parseHex } from '../../leafclick/src/leafclick/design.js'
import { qrCanvas } from '../../leafclick/src/leafclick/share-panel.js'
import { createScene } from './scene.js'

const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const icons = {Share2, Box, RotateCcw, Maximize, Minimize, Orbit, Minus, Plus, Check, Shuffle, X, Copy, Download}
const icon = (name,size=18) => createElement(icons[name],{width:size,height:size,'stroke-width':1.85,'aria-hidden':'true'})
const pressed = (button,on) => button.setAttribute('aria-pressed',String(on))
const words = {
  'Shared model':'分享的模型', 'Try a new color or finish.':'試試不同的配色與材質',
  'Interactive preview':'互動預覽','Drag to rotate, scroll to zoom or use the arrow keys.':'拖曳或按方向鍵旋轉，捲動滾輪縮放。',
  'Pinch to zoom':'雙指縮放','Zoom in':'放大','Zoom out':'縮小','Reset zoom':'重設縮放',
  'Finish':'表面材質','Matte':'霧面','Metal':'金屬','Clear':'透明','Hex color':'HEX 色碼',
  'Style presets':'預設風格','Sea glass':'海玻璃','Dusk':'暮色','Citrus':'蜜橙','Alloy':'合金',
  'Your changes leave the original intact.':'變更不會影響原始設計。',
  'Anyone with the link can try a new look and share it back without signing in.':'收到連結的人無須登入，就能嘗試其他配色與材質，再把新款式分享給你。',
  'Opening preview…':'正在開啟預覽…','Preview unavailable':'無法開啟預覽',
  'This link is incomplete or invalid. Ask the creator for a new one.':'連結不完整或格式有誤，請向創作者索取新連結。',
  'This preview may have been removed or its link revoked. Ask the creator for a new link.':'這份預覽可能已移除，或創作者已撤銷分享。請向創作者索取新連結。',
  'Could not load the model. Check your connection and try again.':'無法載入模型，請檢查網路連線後重試。',
  'Try again':'重試'
}
const tr = key => language==='zh-Hant' && Object.hasOwn(words,key) ? words[key] : t(key)
const presets = [
  ['Sea glass','#9acfb9','clear'], ['Dusk','#bda9df','matte'],
  ['Citrus','#ff9861','matte'], ['Alloy','#95a2b3','metal']
]
const path = '/showcase/model/#'
const fragment = /^#([a-f0-9]{32})(?:\.([a-fA-F0-9]{6})\.(matte|metal|clear))?$/.exec(location.hash)
const id = fragment?.[1]
const hex = $('#hex'), modal = $('#modal')
let scene, original, color, finish, error

function translate() {
  document.documentElement.lang = language
  document.title = tr('Show & Share')+' · Maker Studio'
  const button = $('#language')
  button.lang = language==='en' ? 'zh-Hant' : 'en'
  button.textContent = language==='en' ? '中文' : 'EN'
  button.setAttribute('aria-label',language==='en' ? '切換為繁體中文' : 'Switch to English')
  all('[data-t]').forEach(el=>el.textContent=tr(el.dataset.t))
  all('[data-label]').forEach(el=>{
    const label = tr(el.dataset.label)
    el.setAttribute('aria-label',label)
    if (el.matches('button,input')) el.title = label
  })
  $('#message').textContent = tr(error ? 'Preview unavailable' : 'Opening preview…')
  $('#details').textContent = error ? tr(error) : ''
  if (color) $('#colorLabel').textContent = tr(colors[color] || 'Custom')
}

function url() {
  // Never inherit the editor URL, query string, project name, or any other fields.
  return location.origin + path + id + '.' + color.slice(1) + '.' + finish
}

function apply(hexColor,material,updateLink=true) {
  color = hexColor
  finish = material
  scene.appearance(color,finish)
  document.documentElement.style.setProperty('--body',color)
  hex.value = color.toUpperCase()
  hex.removeAttribute('aria-invalid')
  $('#hexError').hidden = true
  $('#colorLabel').hidden = false
  $('#colorLabel').textContent = tr(colors[color] || 'Custom')
  $('#custom').value = color
  let matched = false
  all('[data-color]').forEach(b=>{
    const selected = b.dataset.color===color
    pressed(b,selected)
    b.replaceChildren()
    if (selected) {
      matched = true
      b.style.color = color==='#444752' ? '#fff' : '#202125'
      b.append(icon('Check',16))
    }
  })
  $('.wheel').classList.toggle('active',!matched)
  $('.wheel').style.setProperty('--custom',matched ? 'white' : color)
  all('[data-material]').forEach(b=>pressed(b,b.dataset.material===finish))
  all('.preset').forEach((b,i)=>pressed(b,presets[i][1]===color && presets[i][2]===finish))
  if (updateLink) history.replaceState(null,'',url())
}

function onView(name,zoom) {
  all('[data-view]').forEach(b=>pressed(b,b.dataset.view===name))
  $('#scale').textContent = zoom+'%'
  $('#out').disabled = zoom<=45
  $('#in').disabled = zoom>=400
}

function expand(active) {
  document.body.classList.toggle('expanded',active)
  $('.stage').classList.toggle('large',active)
  $('.config').inert = $('header').inert = active
  $('#expand').replaceChildren(icon(active?'Minimize':'Maximize'))
  $('#expand').dataset.label = active ? 'Collapse preview' : 'Expand preview'
  translate()
}

function options() {
  for (const swatch of Object.keys(colors).slice(0,8)) {
    const button = document.createElement('button')
    button.className = 'swatch'
    button.dataset.color = swatch
    button.dataset.label = colors[swatch]
    button.style.setProperty('--sw',swatch)
    button.onclick = ()=>apply(swatch,finish)
    $('.wheel').before(button)
  }
  for (const [name,c,f] of presets) {
    const button = document.createElement('button')
    button.className = 'preset'
    const preview = document.createElement('canvas')
    preview.setAttribute('aria-hidden','true')
    const label = document.createElement('span')
    label.dataset.t = name
    button.append(preview,label)
    button.onclick = ()=>apply(c,f)
    $('#presets').append(button)
    scene.photo(preview,240,192,c,f)
  }
  all('[data-view]').forEach(b=>b.onclick=()=>scene.view(b.dataset.view))
  all('[data-material]').forEach(b=>b.onclick=()=>apply(color,b.dataset.material))
  $('#recenter').onclick = ()=>scene.view('angle')
  $('#expand').onclick = ()=>expand(!$('.stage').classList.contains('large'))
  $('#in').onclick = ()=>scene.zoom(1.2)
  $('#out').onclick = ()=>scene.zoom(1/1.2)
  $('#scale').onclick = ()=>scene.zoom(0)
  $('#reset').onclick = ()=>apply(original,'matte')
  $('#custom').oninput = e=>apply(e.target.value,finish)
  $('#shuffle').onclick = ()=>{
    const list = Object.keys(colors).filter(c=>c!==color)
    const pick = array=>array[Math.floor(Math.random()*array.length)]
    apply(pick(list),pick(['matte','metal','clear']))
  }
  hex.onblur = ()=>{
    const value = parseHex(hex.value)
    if (value) apply(value,finish)
    else {
      hex.setAttribute('aria-invalid','true')
      $('#hexError').hidden = false
      $('#colorLabel').hidden = true
    }
  }
  hex.onkeydown = event=>{
    if (event.key==='Escape') hex.value = color
    if (['Escape','Enter'].includes(event.key)) hex.blur()
  }
  addEventListener('keydown',event=>{
    if (event.key==='Escape' && $('.stage').classList.contains('large')) expand(false)
  })
}

function card(shot,qr) {
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 940
  const ctx = canvas.getContext('2d')
  function text(value,x,y,size,ink) {
    ctx.fillStyle = ink
    ctx.font = '750 '+size+'px Manrope, "PingFang TC", "Noto Sans CJK TC", sans-serif'
    ctx.fillText(value,x,y)
  }
  ctx.fillStyle = '#f2f4f5'
  ctx.fillRect(0,0,960,940)
  text('Maker Studio',52,72,36,'#ed5a26')
  ctx.drawImage(shot,0,65,960,550)
  ctx.fillStyle = 'white'
  ctx.fillRect(0,625,960,315)
  text(tr('Shared model'),54,735,50,'#202125')
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(78,811,24,0,2*Math.PI)
  ctx.fill()
  ctx.strokeStyle='#20212522'
  ctx.stroke()
  const label = $('[data-material][aria-pressed=true] [data-t]').textContent
  text(color.toUpperCase()+'   ·   '+label,128,824,34,'#585c64')
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(qr,650,650,264,264)
  return canvas.toDataURL('image/png')
}

function message(key) {
  $('#result').textContent = tr(key)
  $('#result').hidden = false
}

function share() {
  const link = $('#link'), qr = $('#shareQR'), shot = $('#modelShot')
  link.value = url()
  $('#result').hidden = true
  $('#nativeShare').hidden = !navigator.share
  qrCanvas(qr,link.value)
  $('#download').hidden = true
  try {
    scene.photo(shot,960,550)
    $('#download').href = card(shot,qr)
    $('#download').hidden = false
  } catch {
    message('This browser can’t export the card. You can still copy the link.')
  }
  modal.showModal()
}
$('#copy').onclick = async()=>{
  try {
    await navigator.clipboard.writeText(url())
    message('Link copied')
  } catch {
    $('#link').focus()
    $('#link').select()
    message('Link selected. Use your browser’s Copy command.')
  }
}
$('#nativeShare').onclick = async()=>{
  try { await navigator.share({title:document.title,url:url()}) }
  catch (e) { if (e.name!=='AbortError') message('Couldn’t open the share menu. Try copying the link.') }
}
$('#link').onclick = ()=>$('#link').select()
$('#close').onclick = ()=>modal.close()
$('#share').onclick = share
$('#language').onclick = ()=>{ toggleLanguage(); translate() }
$('#retry').onclick = ()=>location.reload()
addEventListener('hashchange',()=>location.reload())
addEventListener('pageshow',event=>{ if (event.persisted) location.reload() })

function fail(reason,retry=false) {
  error = reason
  document.body.dataset.state = 'error'
  $('main').hidden = true
  $('#status').hidden = false
  $('#retry').hidden = !retry
  $('#share').disabled = true
  translate()
}

async function load() {
  all('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)))
  expand(false)
  if (!id) return fail('This link is incomplete or invalid. Ask the creator for a new one.')
  try {
    const response = await fetch('/showcase/mesh/'+id, {
      credentials:'omit',mode:'same-origin',redirect:'error',cache:'no-store'
    })
    if ([404,410].includes(response.status)) {
      return fail('This preview may have been removed or its link revoked. Ask the creator for a new link.')
    }
    const limit = 12*1024*1024
    if (!response.ok || Number(response.headers.get('Content-Length'))>limit) throw new Error('Unavailable preview')
    const bytes = await response.arrayBuffer()
    if (!bytes.byteLength || bytes.byteLength>limit || bytes.byteLength%18) throw new Error('Invalid mesh')
    original = parseHex(response.headers.get('X-Maker-Color')) || '#9acfb9'
    $('#status').hidden = true
    $('main').hidden = false
    scene = createScene($('#viewer'),bytes,onView)
    apply(fragment[2] ? '#'+fragment[2].toLowerCase() : original,fragment[3] || 'matte',false)
    options()
    apply(color,finish,false)
    translate()
    $('#share').disabled = false
    document.body.dataset.state = 'ready'
  } catch {
    fail('Could not load the model. Check your connection and try again.',true)
  }
}

load()
