// The host keeps its own button, layout and CSS. The only shared data is the
// validated six-field presentation model. No host page or user identifiers.
import {shareURL,showcasePath} from './leafclick/share.js'
export {shareURL,showcasePath}
export function configureLeafClickLink(anchor,selection) {
  if(!(anchor instanceof HTMLAnchorElement))throw new TypeError('需要一個連結元素')
  anchor.href=shareURL(selection)
  anchor.rel='noopener noreferrer'
  anchor.target='_blank'
  if(!anchor.textContent.trim())anchor.textContent='展示與分享'
  return anchor
}
