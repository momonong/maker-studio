import {t} from './locale.js'
import {col,finishes,switches,heights} from './design.js'
export async function createCard(src,d){
 const device=new Image()
 device.src=src
 await device.decode()
 await document.fonts.ready
 const c=document.createElement('canvas');c.width=960;c.height=1080
 const g=c.getContext('2d')
 function rect(x,y,w,h,r,bg){g.fillStyle=bg;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 function text(t,x,y,size,weight=550,color='#202125',align='left',maxWidth=852){
   g.fillStyle=color;g.textAlign=align;g.font=weight+' '+size+'px Manrope, "PingFang TC", "Noto Sans CJK TC", sans-serif'
   g.fillText(t,x,y,maxWidth)
 }
 rect(0,0,960,1080,0,'#f2f4f5')
 rect(0,620,960,460,46,'white');rect(0,970,960,110,0,'white')
 text('Maker Studio',60,77,35,800,'#ed5a26')
 text('LeafClick',900,77,38,800,'#202125','right')
 g.drawImage(device,65,74,830,538)
 const muted='#676971'
 ;['Case','Left key','Right key'].forEach((part,i)=>{
    const x=180+300*i,v=d[['body','left','right'][i]]
    rect(x-38,677,76,76,38,v);g.strokeStyle='#0001';g.stroke()
    text(col(v).startsWith('#') ? t(part) : t(part)+' · '+t(col(v)),x,807,28,650,'#252629','center',276)
    text(v.toUpperCase(),x,850,23,550,muted,'center')
 })
 rect(54,904,852,2,1,'#e6e8ea')
 text([finishes[d.finish],heights[d.height],switches[d.switch].name].map(t).join('    /    '),480,1001,34,700,'#252629','center')
 return c.toDataURL('image/png')
}
