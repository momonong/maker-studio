import test from 'node:test'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {shareURL,publicShowcase} from '../src/leafclick/share.js'
import {defaults,decode} from '../src/leafclick/design.js'
import {qrCanvas} from '../src/leafclick/share-panel.js'

test('showcase links whitelist fields and round-trip custom colours',()=>{
  const design={...defaults,body:'#aBc',left:'011002',right:'A5Be19',height:'low',switch:'silent',finish:'frost',name:'private',token:'secret'}
  const link=shareURL(design)
  assert.equal(link,publicShowcase+'#leaf=aabbcc-011002-a5be19-frost-low-silent')
  assert.deepEqual(decode(link.split('=')[1]),{body:'#aabbcc',left:'#011002',right:'#a5be19',height:'low',switch:'silent',finish:'frost'})
  assert.throws(()=>shareURL({body:'bad value'}))
  assert.throws(()=>shareURL({height:'super'}))
  assert.equal(shareURL(),shareURL(defaults))
})
test('locally generated QR codes carry only a working showcase URL',()=>{
  const url=shareURL({...defaults,body:'#A1B2C3'})
  const canvas={getContext(){
    const w=this.width
    const rgba=this.rgba=new Uint8ClampedArray(w*this.height*4)
    return {fillRect(x,y,width,height){
      for(let j=y;j<y+height;j++)for(let i=x;i<x+width;i++){
        const a=(j*w+i)*4
        rgba.fill(this.fillStyle==='#fff'?255:23,a,a+3)
        rgba[a+3]=255
      }
    }}
  }}
  qrCanvas(canvas,url)
  assert.equal(jsQR(canvas.rgba,canvas.width,canvas.height)?.data,url)
})
