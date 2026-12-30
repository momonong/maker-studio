import { t } from './i18n.js'
import * as T from 'three'
import { OrbitControls } from '/OrbitControls.js'
import { STLLoader } from '/STLLoader.js'
import { toCreasedNormals } from '/BufferGeometryUtils.js'

const $ = id => document.getElementById(id)
const vector = (...v) => new T.Vector3(...v)
export const format = x => Number(x.toFixed(2)).toString()
export const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export function workspace() {
  const frame = $('canvas')
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  frame.append(renderer.domElement)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000)
  camera.up.set(0, 0, 1)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = false
  controls.minZoom = 0.08
  controls.maxZoom = 16
  const sun = new T.DirectionalLight(0xfffbef, 3.3)
  sun.position.set(-160, -220, 380)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.09
  sun.shadow.bias = -0.00015
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight(0xcee9ff, 1.85)
  rim.position.set(80, 120, 130)
  const ambient = new T.HemisphereLight(0xffffff, 0xbcd1e3, 1.55)
  ambient.position.set(0, 0, 1)
  scene.add(ambient, sun, rim)
  const floor = new T.Mesh(new T.PlaneGeometry(2200, 2200), new T.ShadowMaterial({opacity:0.13}))
  floor.receiveShadow = true
  const grid = new T.GridHelper(2000, 200, 0x8ea6b0, 0xc9d6da)
  grid.rotation.x = Math.PI/2
  grid.material.transparent = true
  grid.material.opacity = 0.43
  scene.add(grid, floor)
  const material = new T.MeshStandardMaterial({ metalness:0.24, roughness:0.4 })
  const line = new T.LineBasicMaterial({color:0x102836, transparent:true, opacity:0.58})
  let part, edges, extents, width, height, pending, showDims = true
  let view = 'iso'
  const directions = { iso:[1,-1.48,1.65], top:[0,-0.00001,1], front:[0,-1,0], right:[1,0,0] }
  const isoLabel = () => $('viewLabel').textContent = view
    ? document.querySelector('[data-view='+view+']').textContent : t('自由視圖')

  function project(point) {
    const p = point.clone().project(camera)
    return new T.Vector2((p.x+1)*width/2, (1-p.y)*height/2)
  }

  function axes() {
    const points = [[1,0,0],[0,1,0],[0,0,1]].map((p,i) => {
      const dir = vector(...p).transformDirection(camera.matrixWorldInverse)
      return {x:32*dir.x, y:-32*dir.y, z:dir.z, name:'XYZ'[i], color:['#b04941','#23805e','#2f6591'][i]}
    })
    $('axes').innerHTML = points.sort((a,b) => a.z-b.z).map(({x,y,color,name}) =>
      `<path d="M0 0 L${x} ${y}" stroke="${color}" stroke-width="1.8"/>
      <circle cx="${x}" cy="${y}" r="9" stroke="white" fill="${color}"/>
      <text x="${x}" y="${y+4}" fill="white" text-anchor="middle" stroke="none" font-size="11" font-weight="600">${name}</text>`
    ).join('')
  }

  function corners() {
    return Array.from({length:8}, (_,i)=>project(vector(...extents.map((d,j)=>d*(i & (1<<j) ? 0.5 : -0.5)))))
  }
  // Choose the silhouette edge of each box axis furthest from the centre in screen space.
  function dimensions() {
    const points = corners(), center = project(vector())
    const offset = width < 550 ? 19 : 32
    const labels = []
    $('dims').innerHTML = extents.map((value, axis) => {
      const mask = 1 << axis
      const delta = points[mask].clone().sub(points[0])
      if (delta.length() < 42) return ''
      const unit = delta.clone().normalize()
      const normal = new T.Vector2(-unit.y, unit.x)
      const prefer = axis === 2 ? new T.Vector2(-1,0) : new T.Vector2(0,1)
      if (normal.dot(prefer) < 0) normal.negate()
      const best = points.reduce((i, p, j) => (j & mask) || p.dot(normal) <= points[i].dot(normal) ? i : j, 0)
      const p = points[best], q = points[best | mask]
      const start = p.clone().addScaledVector(normal, offset)
      const end = q.clone().addScaledVector(normal, offset)
      const mid = start.clone().lerp(end,0.5)
      if (labels.some(m=>m.distanceTo(mid)<58)) return ''
      labels.push(mid)
      const text = format(value)+' mm'
      const angle = (Math.atan2(unit.y,unit.x)*180/Math.PI+270)%180-90
      const coord = v => v.x+','+v.y
      const strokes = [p,q].map(v=>
        'M'+coord(v.clone().addScaledVector(normal,5))+'L'+coord(v.clone().addScaledVector(normal,offset+6))
      ).join('')
      const w = text.length*7+10
      return `<g stroke="#407486"><path d="${strokes}M${coord(start)}L${coord(end)}"/>
        <circle cx="${start.x}" cy="${start.y}" r="2" fill="#407486"/>
        <circle cx="${end.x}" cy="${end.y}" r="2" fill="#407486"/>
        <g transform="translate(${coord(mid)}) rotate(${angle})" stroke="none">
          <rect x="${-w/2}" y="-10" width="${w}" height="20" rx="3" fill="#f9fbfc"/>
          <text y="4" fill="#20586b" font-weight="600" font-size="13" text-anchor="middle">${text}</text>
        </g></g>`
    }).join('')
  }

  function draw() {
    if (pending) return
    pending = requestAnimationFrame(() => {
      pending = null
      renderer.render(scene, camera)
      axes()
      if (extents && showDims) dimensions()
    })
  }
  function fit() {
    controls.target.set(0,0,0)
    const dir = view ? vector(...directions[view]) : camera.getWorldDirection(vector()).negate()
    camera.position.copy(dir.normalize().multiplyScalar(1500))
    camera.zoom = 1
    Object.assign(camera, {left:-width/2, right:width/2, top:height/2, bottom:-height/2})
    camera.updateProjectionMatrix()
    controls.update()
    camera.updateMatrixWorld()
    if (extents) {
      const bounds = new T.Box2().setFromPoints(corners()).getSize(new T.Vector2())
      camera.zoom = Math.min(width*(width<580 ? 0.73 : 0.75)/bounds.x, height*0.62/bounds.y)
      controls.maxZoom = camera.zoom*12
      controls.minZoom = camera.zoom*0.08
      camera.updateProjectionMatrix()
    }
    draw()
  }
  controls.addEventListener('change', draw)
  controls.addEventListener('end', () => {
    if (view && camera.getWorldDirection(vector()).dot(vector(...directions[view]).normalize()) > -0.99999) {
      view = null
      isoLabel()
    }
  })
  new ResizeObserver(() => {
    width = frame.clientWidth
    height = frame.clientHeight
    if (!width || !height) return
    renderer.setSize(width,height)
    fit()
  }).observe(frame)
  $('fit').onclick = fit
  for (const elem of document.querySelectorAll('[data-view]')) {
    elem.onclick = () => { view = elem.dataset.view; isoLabel(); fit() }
  }
  for (const [id, factor] of [['zoomin',1.25], ['zoomout',0.8]]) {
    $(id).onclick = () => {
      camera.zoom = T.MathUtils.clamp(camera.zoom*factor, controls.minZoom, controls.maxZoom)
      camera.updateProjectionMatrix()
      draw()
    }
  }
  for (const id of ['grid','measure','wire']) {
    $(id).onclick = () => {
      const on = $(id).getAttribute('aria-pressed') !== 'true'
      $(id).setAttribute('aria-pressed',on)
      if (id === 'grid') {
        grid.visible = on
        $('scale').textContent = t(on ? '10 mm 格線' : '格線已關閉')
      }
      if (id === 'measure') {
        showDims = on
        $('dims').style.display = on ? '' : 'none'
      }
      if (id === 'wire') {
        material.wireframe = on
        floor.visible = !on
      }
      draw()
    }
  }
  return {
    updateLabels() {
      isoLabel()
      $('scale').textContent = t(grid.visible ? '10 mm 格線' : '格線已關閉')
    },
    color(hex) { material.color.set(hex); draw() },
    preview() {
      const {attributes, index} = part.geometry
      return {position:attributes.position, index, color:'#'+material.color.getHexString()}
    },
    load(stl, size, reset) {
      const geometry = toCreasedNormals(new STLLoader().parse(bytes(stl).buffer), Math.PI/5)
      geometry.center()
      if (part) {
        scene.remove(part,edges)
        part.geometry.dispose()
        edges.geometry.dispose()
      }
      part = new T.Mesh(geometry,material)
      part.castShadow = part.receiveShadow = true
      edges = new T.LineSegments(new T.EdgesGeometry(geometry,24),line)
      scene.add(part,edges)
      extents = size
      const span = vector(...size).length()*0.62
      sun.position.set(-0.48,-0.84,2.6).multiplyScalar(span)
      Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:0.1,far:span*5})
      sun.shadow.camera.updateProjectionMatrix()
      floor.position.z = -size[2]/2 - 0.04
      grid.position.z = floor.position.z - 0.02
      if (reset) { view = 'iso'; isoLabel() }
      fit()
      return geometry.attributes.position.count/3
    }
  }
}
