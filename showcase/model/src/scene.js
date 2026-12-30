import {
  AmbientLight, Box3, BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide,
  Matrix4, Mesh, MeshPhongMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { drawSoftware } from './software.js'

const directions = {angle:[1.1,-2,1.35], top:[0,-0.00001,1], side:[1,0,0]}
const finishes = {
  matte: {shininess:14,specular:0x191919,opacity:1},
  metal: {shininess:58,specular:0xbabfc5,opacity:1},
  clear: {shininess:90,specular:0xffffff,opacity:0.52}
}

// Crease smoothing scans every incident face per vertex. Keep that cost bounded
// even if the mesh contains a large fan or coincident triangles.
function canSmooth(data) {
  if (data.byteLength > 40000 * 18) return false
  const visits = new Map()
  for (let offset=0; offset<data.byteLength; offset+=6) {
    const key = data.getUint32(offset,true)*65536 + data.getUint16(offset+4,true)
    const count = (visits.get(key) || 0) + 1
    if (count>128) return false
    visits.set(key,count)
  }
  return true
}

function decode(bytes) {
  const data = new DataView(bytes)
  const xyz = new Float32Array(bytes.byteLength / 2)
  for (let i=0; i<xyz.length; i++) xyz[i] = data.getUint16(2*i,true)/65535 - 0.5
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(xyz,3))
  geometry.computeBoundingBox()
  if (!geometry.boundingBox.getSize(new Vector3()).lengthSq()) throw new Error('Empty preview')
  if (canSmooth(data)) {
    // Three r176 groups vertices in 0.01-unit cells. Spread the 16-bit lattice
    // out before grouping so neighboring details cannot share normals.
    const scaled = new BufferGeometry()
    scaled.setAttribute('position',new BufferAttribute(xyz.map(value=>value*2048),3))
    const smooth = toCreasedNormals(scaled,Math.PI/4)
    geometry.setAttribute('normal',smooth.attributes.normal)
  } else geometry.computeVertexNormals()
  return geometry
}

function frame(camera, bounds, width, height, view, padding) {
  camera.position.set(...directions[view]).normalize().multiplyScalar(3)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const size = new Box3().copy(bounds).applyMatrix4(camera.matrixWorldInverse).getSize(new Vector3())
  const units = Math.max(size.x/(width*0.85), size.y/Math.max(height*0.5,height-padding))
  camera.left = -width*units/2
  camera.right = -camera.left
  camera.top = height*units/2
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
}

export function createScene(container, bytes, onView) {
  const geometry = decode(bytes)
  const material = new MeshPhongMaterial({side:DoubleSide})
  const world = new Scene()
  world.add(new Mesh(geometry,material))
  const camera = new OrthographicCamera(-1,1,1,-1,0.01,10)
  camera.up.set(0,0,1)
  world.add(camera,new AmbientLight(0xf0f6ff,0.83))
  for (const [x,y,z,intensity,color] of [[-3,4,5,2.1,0xfff8ed],[3,1,1,0.86,0xe7f2ff],[0,3,-3,1.4,0xffffff]]) {
    const light = new DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    camera.add(light,light.target)
  }
  let canvas = container.querySelector('canvas')
  let renderer
  try {
    const context = canvas.getContext('webgl2',{alpha:true,antialias:true})
    if (context) renderer = new WebGLRenderer({canvas,context,alpha:true,antialias:true})
  } catch {
    // A canvas that already has a GL context cannot then provide a 2D context.
    const fresh = document.createElement('canvas')
    canvas.replaceWith(fresh)
    canvas = fresh
  }
  container.dataset.renderer = renderer ? 'webgl' : 'canvas'
  const controls = new OrbitControls(camera,container)
  controls.enablePan = false
  controls.minZoom = 0.45
  controls.maxZoom = 4
  controls.rotateSpeed = 0.8
  controls.zoomSpeed = 0.75
  let current = 'angle', color, finish, tick
  function paint(w,h) {
    if (renderer) {
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false)
      renderer.render(world,camera)
    } else {
      camera.updateMatrixWorld()
      const transform = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      drawSoftware(canvas,w,h,geometry.attributes.position.array,transform,color,finish)
    }
  }
  function draw() {
    cancelAnimationFrame(tick)
    const w = container.clientWidth, h = container.clientHeight
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio || 1, 2, (renderer ? 2200 : 900)/Math.max(w,h))
    paint(Math.round(w*ratio),Math.round(h*ratio))
    onView(current,Math.round(camera.zoom*100))
  }
  function requestDraw() {
    cancelAnimationFrame(tick)
    tick = requestAnimationFrame(draw)
  }
  function resize() {
    const w = container.clientWidth, h = container.clientHeight
    if (!w || !h) return
    const rotation = camera.quaternion.clone()
    const position = camera.position.clone()
    frame(camera,geometry.boundingBox,w,h,current||'angle',h<410?96:150)
    camera.quaternion.copy(rotation)
    camera.position.copy(position)
    requestDraw()
  }
  function view(name) {
    camera.zoom = 1
    frame(camera,geometry.boundingBox,container.clientWidth,container.clientHeight,name,container.clientHeight<410?96:150)
    controls.update()
    lastDirection.copy(camera.position)
    current = name
    requestDraw()
  }
  function zoom(factor) {
    camera.zoom = factor ? Math.min(controls.maxZoom,Math.max(controls.minZoom,camera.zoom*factor)) : 1
    camera.updateProjectionMatrix()
    requestDraw()
  }
  function appearance(hex,kind) {
    color = hex
    finish = kind
    material.setValues({...finishes[kind],color,transparent:kind==='clear',depthWrite:kind!=='clear'})
    material.needsUpdate = true
    requestDraw()
  }
  // Render into the existing context so presets and PNG cards need no extra GPU contexts.
  function photo(target,w,h,hex=color,kind=finish) {
    const saved = camera.clone(false)
    const oldColor = color, oldFinish = finish
    try {
      appearance(hex,kind)
      camera.zoom = 1
      frame(camera,geometry.boundingBox,w,h,'angle',h*0.15)
      paint(w,h)
      target.width = w
      target.height = h
      target.getContext('2d').drawImage(canvas,0,0)
    } finally {
      camera.copy(saved,false)
      appearance(oldColor,oldFinish)
    }
  }
  let lastDirection = camera.position.clone()
  controls.addEventListener('change',()=>{
    if (camera.position.distanceToSquared(lastDirection)>1e-12) current = null
    lastDirection.copy(camera.position)
    requestDraw()
  })
  container.addEventListener('keydown',event=>{
    const keys = {ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}
    if (!Object.hasOwn(keys,event.key)) return
    event.preventDefault()
    const [x,y] = keys[event.key]
    const right = new Vector3(1,0,0).applyQuaternion(camera.quaternion)
    camera.position.applyAxisAngle(camera.up,x*Math.PI/12).applyAxisAngle(right,y*Math.PI/12)
    controls.update()
  })
  view('angle')
  new ResizeObserver(resize).observe(container)
  return {view,zoom,appearance,photo}
}
