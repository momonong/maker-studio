import {t} from './locale.js'
import {device} from './device.js'
import {drawBackup} from './backup.js'

export function preview(viewer,onTap,onView,onDown,onUp){
  const canvas=viewer.querySelector('canvas'),svg=viewer.querySelector('svg')
  let engine,view='angle',state,press,gesture
  function fallback(){
    engine=null;canvas.hidden=true;svg.removeAttribute('hidden')
    document.querySelector('#gesture').textContent=t('Switch views')
    viewer.setAttribute('aria-label',t('Switch views. Tap a key or use the left and right arrow keys to turn pages.'))
    if(state)drawBackup(svg,state,view,press)
  }
  // On devices without WebGL 2, use the three fixed views before starting Three.js.
  try {
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
    if(gl)engine=device(canvas)
    else fallback()
  } catch { fallback() }
  canvas.addEventListener('webglcontextlost',fallback)
  const hit=e=>engine?engine.hit(e.clientX,e.clientY):e.target.closest('[data-key]')?.dataset.key
  viewer.onpointerdown=e=>{
    if(gesture||e.button!==0)return
    const key=hit(e)
    gesture={x:e.clientX,y:e.clientY,id:e.pointerId,key}
    viewer.setPointerCapture(e.pointerId)
    if(key)onDown(key)
  }
  viewer.onpointermove=e=>{
    const g=gesture
    if(!g){
      if(engine && e.pointerType==='mouse')canvas.classList.toggle('hit',!!hit(e))
      return
    }
    if(e.pointerId!==g.id)return
    const dx=e.clientX-g.x,dy=e.clientY-g.y
    if(!g.drag&&Math.hypot(dx,dy)<6)return
    if(!g.drag&&g.key)onUp()
    g.drag=true;g.x=e.clientX;g.y=e.clientY
    if(engine){engine.rotate(dx,dy);onView('angle')}
  }
  viewer.onlostpointercapture=viewer.onpointercancel=viewer.onpointerup=e=>{
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    gesture=null
    if(!g.drag&&g.key){
      onUp()
      if(e.type==='pointerup')onTap(g.key)
    }
  }
  return {
    update(s){state=s;if(engine)engine.set(s);else drawBackup(svg,state,view,press)},
    press(key){press=key;if(engine)engine.press(press);else drawBackup(svg,state,view,press)},
    view(v){view=v;if(engine)engine.view(v);else drawBackup(svg,state,view,press)},
    photo(s,w=740,h=480){
      if(engine)return engine.photo(s,w,h)
      return this.thumbnail(s,w,h)
    },
    thumbnail(s,w,h){
      const copy=document.createElementNS('http://www.w3.org/2000/svg','svg')
      copy.setAttribute('width',w);copy.setAttribute('height',h)
      drawBackup(copy,s,'angle',null)
      return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy))
    }
  }
}
