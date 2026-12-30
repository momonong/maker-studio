// Orthographic, flat-shaded fallback. A depth buffer keeps holes and overlapping
// faces legible in browsers without WebGL 2. Clear uses a tinted front surface.
export function drawSoftware(canvas,w,h,xyz,matrix,color,finish) {
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(w,h)
  const depth = new Float32Array(w*h).fill(Infinity)
  const m = matrix.elements
  const v = new Float64Array(9)
  const rgb = parseInt(color.slice(1),16)
  const r = rgb>>16, g = (rgb>>8)&255, b = rgb&255
  for (let i=0; i<xyz.length; i+=9) {
    for (let j=0; j<9; j+=3) {
      const x=xyz[i+j], y=xyz[i+j+1], z=xyz[i+j+2]
      v[j] = (1+m[0]*x+m[4]*y+m[8]*z+m[12])*w/2
      v[j+1] = (1-m[1]*x-m[5]*y-m[9]*z-m[13])*h/2
      v[j+2] = m[2]*x+m[6]*y+m[10]*z+m[14]
    }
    const ax=v[0], ay=v[1], bx=v[3]-ax, by=v[4]-ay, cx=v[6]-ax, cy=v[7]-ay
    const det=bx*cy-by*cx
    if (!det) continue
    const x0=Math.max(0,Math.ceil(Math.min(ax,v[3],v[6])-0.5))
    const x1=Math.min(w-1,Math.floor(Math.max(ax,v[3],v[6])-0.5))
    const y0=Math.max(0,Math.ceil(Math.min(ay,v[4],v[7])-0.5))
    const y1=Math.min(h-1,Math.floor(Math.max(ay,v[4],v[7])-0.5))
    if (x1<x0 || y1<y0) continue
    const bz=v[5]-v[2], cz=v[8]-v[2]
    const nx=(by*cz-bz*cy)/det*w/m[10]
    const ny=(bz*cx-bx*cz)/det*w/m[10]
    const light=Math.max(0,(0.72-0.4*nx-0.56*ny)/Math.hypot(nx,ny,1))
    const shade=0.52+0.58*light
    const shine=finish==='metal' ? Math.pow(light,12)*160 : finish==='clear' ? 38 : 3
    for (let y=y0; y<=y1; y++) {
      for (let x=x0; x<=x1; x++) {
        const u=((x+0.5-ax)*cy-(y+0.5-ay)*cx)/det
        const t=((y+0.5-ay)*bx-(x+0.5-ax)*by)/det
        if (u<0 || t<0 || u+t>1) continue
        const p=y*w+x, z=v[2]+u*bz+t*cz
        if (z>=depth[p]) continue
        depth[p]=z
        image.data[p*4]=r*shade+shine
        image.data[p*4+1]=g*shade+shine
        image.data[p*4+2]=b*shade+shine
        image.data[p*4+3]=finish==='clear' ? 165 : 255
      }
    }
  }
  ctx.putImageData(image,0,0)
}
