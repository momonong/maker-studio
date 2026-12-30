export const colors = {
  '#9acfb9': 'Mint', '#f6f3e9': 'Cream', '#444752': 'Graphite', '#a6bbec': 'Mist Blue',
  '#bda9df': 'Lavender', '#f0b5be': 'Blush', '#ff9861': 'Apricot', '#efc564': 'Honey',
  '#6882a1': 'Deep Blue', '#edddc7': 'Oat', '#95a2b3': 'Silver', '#d9d2f1':'Lilac'
}
export const presets = [
  ['Mint Cream', '#9acfb9','#f6f3e9','#f6f3e9','clear'],
  ['Peach Soda', '#f0b5be','#f6f3e9','#ff9861','frost'],
  ['Wisteria', '#bda9df','#d9d2f1','#f6f3e9','clear'],
  ['Dark Amber', '#444752','#edddc7','#ff9861','clear']
].map(([name,body,left,right,finish])=>({name,design:{body,left,right,finish}}))
export const finishes={clear:'Clear PC',frost:'Frosted PC',solid:'Solid ABS'}
export const heights={normal:'Standard',low:'Low profile'}
export const switches={
  brown:{name:'Brown',color:'#b27b58',text:'Tactile',hint:'A gentle bump halfway down lets you feel each page turn.'},
  red:{name:'Red',color:'#e86661',text:'Linear',hint:'Smooth all the way down for quick page turns.'},
  blue:{name:'Blue',color:'#68a6dc',text:'Clicky',hint:'A distinct bump and a crisp click mark each press.'},
  silent:{name:'Silent Red',color:'#eb9cae',text:'Quiet linear',hint:'Dampers soften the sound at the bottom of each press for quiet bedtime reading.'}
}
export const defaults={...presets[0].design,height:'normal',switch:'brown'}
export function parseHex(value){
  if(typeof value!=='string')return null
  const digits=value.trim().replace(/^#/,'').toLowerCase()
  if(!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(digits))return null
  return '#'+(digits.length===3?digits.replace(/./g,c=>c+c):digits)
}
const fields=['body','left','right','finish','height','switch']
export const encode=d=>fields.map(k=>d[k].replace('#','')).join('-')
export function decode(code){
  if(typeof code!=='string'||code.length>55)return null
  const [body,left,right,finish,height,sw,extra]=code.split('-')
  if(extra!==undefined||![body,left,right].every(c=>/^[a-f0-9]{6}$/.test(c))
    || !Object.hasOwn(finishes,finish)||!Object.hasOwn(heights,height)||!Object.hasOwn(switches,sw))return null
  return {body:'#'+body,left:'#'+left,right:'#'+right,finish,height,switch:sw}
}
export const col=c=>colors[c]||c.toUpperCase()
export const summary=d=>[col(d.body)+' case',finishes[d.finish],col(d.left)+' / '+col(d.right)+' keys',heights[d.height],switches[d.switch].name].join(' · ')
