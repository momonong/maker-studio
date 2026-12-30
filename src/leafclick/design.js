export const colors = {
  '#9acfb9': '薄荷綠', '#f6f3e9': '奶油白', '#444752': '石墨黑', '#a6bbec': '霧藍',
  '#bda9df': '薰衣草', '#f0b5be': '櫻花粉', '#ff9861': '杏桃橘', '#efc564': '蜂蜜黃',
  '#6882a1': '深海藍', '#edddc7': '燕麥', '#95a2b3': '銀灰', '#d9d2f1':'紫丁香'
}
export const presets = [
  ['薄荷奶霜', '#9acfb9','#f6f3e9','#f6f3e9','clear'],
  ['蜜桃蘇打', '#f0b5be','#f6f3e9','#ff9861','frost'],
  ['暮色紫藤', '#bda9df','#d9d2f1','#f6f3e9','clear'],
  ['琥珀黑糖', '#444752','#edddc7','#ff9861','clear']
].map(([name,body,left,right,finish])=>({name,design:{body,left,right,finish}}))
export const finishes={clear:'透明 PC',frost:'霧面 PC',solid:'實色 ABS'}
export const heights={normal:'標準軸',low:'矮軸'}
export const switches={
  brown:{name:'茶軸',color:'#b27b58',text:'輕段落',hint:'按到中段有輕微回饋，適合想確認每次翻頁的人。'},
  red:{name:'紅軸',color:'#e86661',text:'線性',hint:'一路滑順到底，適合連續翻頁。'},
  blue:{name:'青軸',color:'#68a6dc',text:'有聲段落',hint:'段落明顯，觸發時會有清脆的喀噠聲。'},
  silent:{name:'靜音紅軸',color:'#eb9cae',text:'低噪線性',hint:'減震結構能減輕觸底聲，適合睡前閱讀。'}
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
export const summary=d=>[col(d.body)+'外殼',finishes[d.finish],col(d.left)+'／'+col(d.right)+'鍵帽',heights[d.height],switches[d.switch].name].join(' · ')
