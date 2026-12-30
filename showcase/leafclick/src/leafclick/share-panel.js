import {t} from './locale.js'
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
  open(t('Show & Share'),`
    <div class="previewLine">
      <div class="projectPreview"><img id="modelShot" alt="${t('Your LeafClick design')}"><strong>LeafClick</strong></div>
      <canvas id="shareQR" role="img" aria-label="${t('Scan the QR code to open this design')}"></canvas>
    </div>
    <div class="shareText"><p>${t('Scan the code or share the link.')}</p>
    <small>${t('Anyone with the link can try colors and switches without signing in or changing your design.')}</small></div>
    <input id="link" readonly aria-label="${t('Design link')}">
    <div class="shareActions">
      <button class="strong" id="copy">${icon('Copy',17)}${t('Copy link')}</button>
      ${native?'<button id="nativeShare" class="strong">'+icon('Share2',17) +t('Share')+'</button>':''}
    </div>
    <div class="moreActions">
      <a id="visit" target="_blank" rel="noopener noreferrer">${icon('Box',17)}${t('View design')}</a>
      <a id="download" download="LeafClick-${code}.png" hidden>${icon('Download',17)}${t('Download card')}</a>
    </div>
    <small id="result" role="status" hidden></small>
    ${portable?'<a id="portable" download="LeafClick-'+code+'.html">'+t('Save interactive page')+'</a>':''}
  `)
  const get=id=>modal.querySelector('#'+id)
  const link=get('link'),download=get('download'),result=get('result')
  const message=t=>{result.hidden=false;result.textContent=t}
  link.value=url;link.onclick=()=>link.select()
  get('visit').href=url
  get('copy').onclick=async e=>{
    const b=e.currentTarget
    try{await navigator.clipboard.writeText(url);b.innerHTML=icon('Check',16)+t('Link copied')}
    catch{link.focus();link.select();message(t('Link selected. Use your browser’s Copy command.'))}
  }
  if(native)get('nativeShare').onclick=async()=>{
    try{await navigator.share({title:'LeafClick · Maker Studio',text:t('Try my LeafClick page turner design!'),url})}
    catch(e){if(e.name!=='AbortError')message(t('Couldn’t open the share menu. Try copying the link.'))}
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
  }catch{message(t('This browser can’t export the card. You can still copy the link.'))}
}
