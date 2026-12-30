import QRCode from 'qrcode-generator'
import {encode} from './design.js'
import {shareURL} from './share.js'
import {createCard} from './card.js'

export function qrCanvas(canvas,url){
  const qr=QRCode(0,'M')
  qr.addData(url,'Byte')
  qr.make()
  const n=qr.getModuleCount(),unit=6,pad=4
  canvas.width=canvas.height=(n+pad*2)*unit
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#121b24'
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))ctx.fillRect((c+pad)*unit,(r+pad)*unit,unit,unit)
}

export async function sharePanel({design,scene,open,modal,icon,portable}){
  const code=encode(design),url=shareURL(design)
  const native=!!navigator.share
  open('展示與分享',`
    <div class="previewLine">
      <div class="projectPreview"><img id="modelShot" alt="這次的翻頁器搭配"><strong>LeafClick</strong></div>
      <canvas id="shareQR" role="img" aria-label="掃描 QR Code 開啟此搭配"></canvas>
    </div>
    <div class="shareText"><p>掃碼或傳連結，免登入就能試搭。</p>
    <small>對方可以調整顏色與軸體，原設計會保留。</small></div>
    <input id="link" readonly aria-label="展示連結">
    <div class="shareActions">
      <button class="strong" id="copy">${icon('Copy',17)}複製連結</button>
      ${native?'<button id="nativeShare" class="strong">'+icon('Share2',17)+'分享</button>':''}
    </div>
    <div class="moreActions">
      <a id="visit" target="_blank" rel="noopener noreferrer">${icon('Box',17)}開啟展示頁</a>
      <a id="download" download="LeafClick-${code}.png" hidden>${icon('Download',17)}下載設計卡</a>
    </div>
    <small id="result" role="status" hidden></small>
    ${portable?'<a id="portable" download="LeafClick-'+code+'.html">另存互動網頁</a>':''}
  `)
  const get=id=>modal.querySelector('#'+id)
  const link=get('link'),download=get('download'),result=get('result')
  const message=t=>{result.hidden=false;result.textContent=t}
  link.value=url;link.onclick=()=>link.select()
  get('visit').href=url
  get('copy').onclick=async e=>{
    const b=e.currentTarget
    try{await navigator.clipboard.writeText(url);b.innerHTML=icon('Check',16)+'已複製連結'}
    catch{link.focus();link.select();message('已選取連結，請使用瀏覽器的複製功能。')}
  }
  if(native)get('nativeShare').onclick=async()=>{
    try{await navigator.share({title:'LeafClick · Maker Studio',text:'來試試看這組翻頁器配色！',url})}
    catch(e){if(e.name!=='AbortError')message('無法開啟分享選單，請改用複製連結。')}
  }
  if(portable){
    const file=portable.replace('<html ', '<html data-initial="'+code+'" ')
    const blob=URL.createObjectURL(new Blob([file],{type:'text/html;charset=utf-8'}))
    get('portable').href=blob
    modal.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(blob),2000),{once:true})
  }
  qrCanvas(get('shareQR'),url)
  const image=scene.photo(design,930,610)
  get('modelShot').src=image
  try{
    download.href=await createCard(image,design)
    download.hidden=false
  }catch{message('這個瀏覽器無法輸出設計卡，仍可複製展示連結。')}
}
