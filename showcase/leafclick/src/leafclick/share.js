import {defaults,encode,decode,parseHex} from './design.js'

// Links always go to the independent, read-only showcase. The maker's current
// URL may contain a local session, project name, query string or tracking ids.
export const publicShowcase = 'https://maker.momonong.me/showcase/leafclick/'
export const showcasePath = '/showcase/leafclick/'
export function shareURL(design=defaults) {
  // Do not enumerate unrelated workspace fields, even when they are getters.
  const {body=defaults.body,left=defaults.left,right=defaults.right,
         finish=defaults.finish,height=defaults.height,switch:sw=defaults.switch}=design
  const selected={body:parseHex(body),left:parseHex(left),right:parseHex(right),finish,height,switch:sw}
  if(Object.values(selected).some(v=>typeof v!=='string'))throw new TypeError('Check the color codes and part options.')
  const code=encode(selected)
  const valid=decode(code)
  if(!valid||valid.finish!==finish||valid.height!==height||valid.switch!==sw)throw new TypeError('Unsupported combination of parts.')
  return publicShowcase+'#leaf='+code
}
