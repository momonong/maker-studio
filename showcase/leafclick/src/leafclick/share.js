import {defaults,encode,decode,parseHex} from './design.js'

// Links always go to the independent, read-only showcase. The maker's current
// URL may contain a local session, project name, query string or tracking ids.
export const publicShowcase = 'https://leafclick-showcase.morrischen2-9.chatgpt.site/'
export const showcasePath = '/showcase/leafclick/'
export function shareURL(design=defaults) {
  const {body,left,right,finish,height,switch:sw}={...defaults,...design}
  const selected={body:parseHex(body),left:parseHex(left),right:parseHex(right),finish,height,switch:sw}
  if(Object.values(selected).some(v=>typeof v!=='string'))throw new TypeError('Check the color codes and part options.')
  const code=encode(selected)
  if(!decode(code))throw new TypeError('Unsupported combination of parts.')
  return publicShowcase+'#leaf='+code
}
