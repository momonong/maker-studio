import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {switches} from './design.js'

const C=c=>new T.Color(c)
const mix=(a,b,t)=>C(a).lerp(C(b),t)
const pi=Math.PI
// Each loop follows an actual rounded cross-section, from bottom to top.
function loft(loops){
  const coords=[],idx=[],N=9,ring=4*N
  for(const [j,[y,w,d,r]] of loops.entries()){
    for(let i=0;i<ring;i++){
      const corner=Math.floor(i/N),a=(corner+i%N/(N-1))*pi/2
      coords.push((corner===0||corner===3?1:-1)*(w/2-r)+r*Math.cos(a),y,(corner<2?1:-1)*(d/2-r)+r*Math.sin(a))
      if(j){
        const p=(j-1)*ring+i,q=(j-1)*ring+(i+1)%ring
        idx.push(p,p+ring,q,q,p+ring,q+ring)
      }
    }
  }
  for(const [row,up] of [[0,false],[loops.length-1,true]]){
    const start=row*ring,cap=coords.length/3
    coords.push(0,loops[row][0],0)
    for(let i=0;i<ring;i++){
      const a=start+i,b=start+(i+1)%ring
      if(up)idx.push(cap,b,a)
      else idx.push(cap,a,b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setIndex(idx);g.computeVertexNormals();return g
}
function slab(w,d,h,r,b=.14){
  b=Math.min(b,h*.48,r*.96)
  const loops=[]
  for(let side=0;side<=1;side++){
    for(let k=0;k<=3;k++){
      const angle=(k/3-1+side)*pi/2
      const off=b*(1-Math.cos(angle))
      loops.push([(side?h/2-b:b-h/2)+b*Math.sin(angle),w-2*off,d-2*off,r-off])
    }
  }
  return loft(loops)
}
// Analytic studio strips avoid the cost of preprocessing environment maps on phones.
function material(color,roughness=.42,metalness=0){
 const tint=C(color)
 const m=new T.ShaderMaterial({
  uniforms:{tint:{value:tint},rough:{value:roughness},metal:{value:metalness},alpha:{value:1}},
  vertexShader:`
    varying vec3 vN;
    void main(){
      vN=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 vN;
    uniform vec3 tint;
    uniform float rough, metal, alpha;
    void main(){
      vec3 n=normalize(vN);
      vec3 r=reflect(vec3(0.,0.,-1.),n);
      float fres=pow(1.-max(n.z,0.),3.);
      float diff=.42+.22*n.y+.44*max(dot(n,vec3(-.47,.82,.32)),0.)+.19*max(dot(n,vec3(.8,.55,.18)),0.);
      float edge=1.-smoothstep(.13,.54,rough);
      float shine=pow(max(dot(n,normalize(vec3(-.42,.38,.81))),0.),mix(98.,14.,rough));
      float strip=1.-smoothstep(.04,.16+rough*.35,abs(r.x+.65));
      float wall=1.-smoothstep(.06,.12+rough*.3,abs(r.x-.84));
      float top=1.-smoothstep(.02,.07+rough*.35,abs(r.y-.52));
      float glint=(strip*.8+wall+top*.65)*(.04+.28*edge+.44*metal);
      vec3 base=tint*diff*(1.-metal*.28);
      vec3 c=base+vec3(glint+shine*(.10+edge*.11)+fres*(.055+.25*edge));
      gl_FragColor=vec4(c,alpha);
      #include <colorspace_fragment>
    }`
 })
 m.color=tint
 Object.defineProperty(m,'roughness',{set(v){m.uniforms.rough.value=v}})
 Object.defineProperty(m,'opacity',{get(){return m.uniforms.alpha.value},set(v){m.uniforms.alpha.value=v}})
 return m
}
function shadow(parent,w,d,x,y,z,opacity,soft=.52){
  const c=document.createElement('canvas');c.width=256;c.height=192
  const g=c.getContext('2d')
  g.filter='blur('+soft*30+'px)';g.fillStyle='#1b2226'
  g.beginPath();g.roundRect(42,36,172,120,32);g.fill()
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity,depthWrite:false})
  const o=new T.Mesh(new T.PlaneGeometry(w*1.49,d*1.6),m);o.rotation.x=-pi/2;o.position.set(x,y,z)
  o.renderOrder=3;parent.add(o);return o
}
function makeModel(scene){
 const root=new T.Group();scene.add(root)
 const mat=material
 const nickel=mat('#c5cece',.2,.82),black=mat('#222327'),pcb=mat('#31574a'),gold=mat('#d6af70',.22,.64)
 const band=mat(0,.19),gloss=mat(0,.16),inside=mat(0),deck=mat(0),trim=mat(0),button=mat(0),shell=mat(0,.13),gasket=mat(0),stem=mat(0)
 const caps={left:mat(0),right:mat(0)},marks={left:mat(0),right:mat(0)}
 function mesh(geo,m,x,y,z,p=root){
    const a=new T.Mesh(geo,m);a.position.set(x,y,z);p.add(a);return a
 }
 function block(w,d,h,r,b,m,x=0,y=0,z=0,p=root){return mesh(slab(w,d,h,r,b),m,x,y,z,p)}
 function pin(r,h,m,x,y,z,p=root){return mesh(new T.CylinderGeometry(r,r,h,20),m,x,y,z,p)}
 shadow(root,58,35,1.8,-.35,1.7,.22,.93)
 shadow(root,54,31,.2,-.25,.65,.34,.34)
 shadow(root,59,37,3,-.55,4,.1,1.12)
 // Layered seams, inner carrier board, exposed edge details.
 block(57.5,33.5,1.65,6.6,.8,band,0,1)
 block(54.9,30.9,10.25,5.4,.7,inside,0,6.85)
 block(55.4,31.6,1.1,5.6,.15,pcb,0,5.1)
 for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      block(i%3===0?3:1.3,1.3,i%3===0?1.6:.9,.14,.05,i%3===0?black:nickel,side*(6.7+i*2.24),6.55,15.25)
      block(1.1,.35,.53,.08,.035,gold,side*(6.8+i*2.22),4.95,15.78)
    }
    for(const z of [-11.96,11.96]){
      pin(2.13,10.2,gloss,side*23.96,6.42,z)
      pin(1.69,8.35,nickel,side*24.35,6.35,z)
      for(let i=0;i<5;i++)pin(1.82,.24,band,side*24.35,3.8+i*.69,z)
    }
    for(let i=0;i<6;i++)block(.6,.8,1,.12,.02,nickel,side*27.53,5.92,-9+i*1.6)
 }
 const skin=block(58,34,12.9,6.8,1.39,shell,0,6.95)
 skin.renderOrder=1;shell.transparent=true;shell.depthWrite=false
 block(57.92,33.92,.38,6.77,.16,gloss,0,1.59)
 block(57.9,33.9,.49,6.7,.16,band,0,12.4)
 block(57.3,33.3,.23,6.53,.07,gasket,0,12.76)
 block(57.96,33.96,1.56,6.77,.63,gloss,0,13.58)
 block(56.3,32.3,.37,6.22,.17,trim,0,14.21)
 block(55.45,31.45,.34,5.96,.16,deck,0,14.37)
 // Recessed front power slider and right edge USB-C socket.
 const front=(w,h,depth,r,m,x,y,z)=>{const a=block(w,h,depth,r,.075,m,x,y,z);a.rotation.x=pi/2;return a}
 front(10.7,4.4,.56,2.1,band,0,7.6,16.91)
 front(10.1,3.85,.42,1.8,gasket,0,7.6,17.1)
 front(9.45,3.45,.34,1.59,black,0,7.6,17.24)
 front(6.4,3.21,1.3,1.52,button,1.47,7.59,17.93)
 for(let i=-1;i<=1;i++)front(.42,2.38,.37,.2,button,1.47+i*.98,7.56,18.57)
 const sidePort=(w,h,t,r,m,x)=>{const a=block(h,w,t,r,.062,m,x,6.96,0);a.rotation.z=pi/2}
 sidePort(10.15,4.57,.35,2.17,band,29);sidePort(9.56,3.98,.3,1.95,nickel,29.18)
 sidePort(8.93,3.41,.27,1.68,black,29.32);sidePort(6.65,.68,.22,.32,mat('#656464'),29.44)
 const keys={},posts={},moving={},pits={},picks=[]
 const beds=mat('#a4acaa',.15,.35)
 for(const [key,x,sign] of [['left',-10,-1],['right',10,1]]){
    block(16.85,16.85,.57,1.77,.23,trim,x,14.38)
    block(16,16,.5,1.43,.13,gasket,x,14.56)
    const post=posts[key]=new T.Group();post.position.set(x,14.85,0);root.add(post)
    block(15.56,15.56,1.26,1.5,.42,beds,0,.6,0,post)
    block(14.9,14.9,2.64,1.13,.42,gasket,0,2.18,0,post)
    block(12.66,12.66,2.4,1.36,.38,beds,0,3.13,0,post)
    for(const i of [-1,1]){
      block(2.56,1.52,2.8,.26,.1,nickel,5.54*i,2.47,6.67,post)
      block(1.33,1,2.1,.19,.1,black,5.56*i,2.43,7.06,post)
    }
    block(6.5,6.75,3.11,.6,.21,stem,0,4.96,0,post)
    block(4,1.34,1.8,.24,.1,stem,0,3.18,7.04,post)
    pits[key]=shadow(root,18.9,19.1,x+.38,14.58,.96,.56,.56)
    const k=keys[key]=new T.Group();k.position.x=x;root.add(k)
    const m=moving[key]=new T.Group();k.add(m)
    const cap=mesh(loft([
      [0,17.75,17.75,2.18],[.075,18.11,18.11,2.31],[.21,18.34,18.34,2.46],[.54,18.38,18.38,2.55],
      [1.35,18.28,18.28,2.63],[6.18,16.36,16.36,3.15],[6.56,16.14,16.14,3.21],[6.92,15.69,15.69,3.22],
      [7.18,15.05,15.05,3.25],[7.28,14.4,14.4,3.24],[7.28,13.3,13.3,3.24],
      [7.15,10.2,10.2,3.24],[7.02,6.4,6.4,2.58],[6.98,4.12,4.12,1.7]
    ]),caps[key],0,0,0,m)
    cap.userData.key=key;picks.push(cap)
    for(const i of [-1,1]){
      const a=block(2.97,.53,.105,.26,.043,marks[key],.06*sign,7.034,1.025*i,m)
      a.rotation.y=sign*i*.815
    }
 }
 function style(s){
    const low=s.height==='low',frost=s.finish==='frost',solid=s.finish==='solid'
    shell.opacity=solid?1:frost?.88:.42;shell.transparent=!solid;shell.depthWrite=solid;shell.needsUpdate=true
    const tint=C(s.body)
    shell.color.copy(tint);shell.roughness=solid?.59:frost?.45:.135
    shell.uniforms.metal.value=solid?0:.09
    inside.color.copy(tint).multiplyScalar(.61)
    pcb.color.copy(tint).multiplyScalar(.22)
    band.color.copy(tint).multiplyScalar(solid?.77:.52)
    gloss.color.copy(tint).multiplyScalar(solid?.9:.82);gloss.roughness=solid?.54:frost?.42:.17
    trim.color.copy(tint).multiplyScalar(solid?.71:.57)
    deck.color.copy(tint).multiplyScalar(solid?.99:.89);deck.roughness=solid?.68:frost?.59:.32
    button.color.copy(mix(tint,'#ffffff',.18));gasket.color.copy(tint).multiplyScalar(.16)
    stem.color.set(switches[s.switch].color)
    for(const key in keys){
      keys[key].position.y=low?17.1:19.42
      posts[key].scale.y=low?.56:1
      moving[key].scale.y=low?.51:1
      caps[key].color.set(s[key]);caps[key].roughness=.52
      const light=caps[key].color.getHSL({}).l>.32
      marks[key].color.copy(light?C(s[key]).multiplyScalar(.38):mix(s[key],'white',.36))
    }
 }
 // Batch fixed details by material. Keep animated keycaps separately pickable.
 for(const group of [root,...Object.values(posts)]){
   const batches=new Map()
   for(const o of group.children){
     if(!o.isMesh||o.material.transparent||!o.material.isShaderMaterial)continue
     if(!batches.has(o.material))batches.set(o.material,[])
     batches.get(o.material).push(o)
   }
   for(const [m,items] of batches)if(items.length>1){
     const pieces=items.map(o=>{
       o.updateMatrix()
       group.remove(o)
       return o.geometry.deleteAttribute('uv').applyMatrix4(o.matrix)
     })
     const merged=mergeGeometries(pieces)
     group.add(new T.Mesh(merged,m))
     pieces.forEach(g=>g.dispose())
   }
 }
 return {root,picks,style,keys,pits}
}
export function device(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.outputColorSpace=T.SRGBColorSpace
 const scene=new T.Scene()
 const camera=new T.OrthographicCamera(-50,50,50,-50,.1,800)
 const model=makeModel(scene),caster=new T.Raycaster()
 let az=.43,el=.75,state,pressed,aspect=1,raf,tween
 const press={left:0,right:0},angles={angle:[.43,.75],top:[0,pi/2-.0001],side:[0,.04]}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function draw(){
   const mid=(state.height==='low'?9.6:12.3)-2.1*Math.sin(el)
   const scale=Math.min(1,Math.max(0,el))
   const width=Math.max(85+10*scale,(49+13*scale)*aspect)
   camera.left=-width/2;camera.right=width/2;camera.top=width/aspect/2;camera.bottom=-camera.top
   camera.position.set(130*Math.sin(az)*Math.cos(el),mid+130*Math.sin(el),130*Math.cos(az)*Math.cos(el))
   camera.lookAt(0,mid,0);camera.updateProjectionMatrix()
   for(const key of ['left','right']){
     model.keys[key].position.y=(state.height==='low'?17.1:19.42)-press[key]*(state.height==='low'?1.95:3.42)
     model.pits[key].material.opacity=.56-.3*press[key]
   }
   renderer.render(scene,camera)
 }
 function size(w,h){
   aspect=w/h
   const ratio=Math.min(devicePixelRatio||1,2.2,1560/w)
   renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
 }
 function resize(){size(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight));if(state)draw()}
 const observer=new ResizeObserver(resize);observer.observe(canvas)
 resize()
 function step(now){
   let more=false
   if(tween){
     const t=Math.min(1,(now-tween.start)/340),u=1-Math.pow(1-t,3)
     az=tween.az+(tween.endAz-tween.az)*u;el=tween.el+(tween.endEl-tween.el)*u
     if(t>=1)tween=null;else more=true
   }
   for(const k in press){
     const target=pressed===k?1:0
     const delta=target-press[k]
     if(!reduced&&Math.abs(delta)>.019){press[k]+=delta*(target?.68:.38);more=true}
     else press[k]=target
   }
   draw()
   raf=more?requestAnimationFrame(step):null
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(step)}
 return {
   set(s){state=s;model.style(s);draw()},
   hit(x,y){
     const r=canvas.getBoundingClientRect()
     caster.setFromCamera({x:(x-r.left)/r.width*2-1,y:1-(y-r.top)/r.height*2},camera)
     return caster.intersectObjects(model.picks,false)[0]?.object.userData.key
   },
   press(k){pressed=k;schedule()},
   rotate(dx,dy){tween=null;az-=dx*.012;el=T.MathUtils.clamp(el+dy*.01,.035,pi/2-.0001);schedule()},
   view(code){
     const [a,e]=angles[code]
     if(reduced){az=a;el=e;draw();return}
     tween={az,el,start:performance.now(),endAz:az+Math.atan2(Math.sin(a-az),Math.cos(a-az)),endEl:e};schedule()
   },
   photo(s,w=720,h=470){
     const old=[az,el,state,press.left,press.right]
     az=.43;el=.75;state=s;press.left=press.right=0;model.style(s);size(w,h);draw()
     const data=canvas.toDataURL('image/png')
     ;[az,el,state,press.left,press.right]=old
     model.style(state);size(canvas.clientWidth,canvas.clientHeight);schedule();return data
   }
 }
}
