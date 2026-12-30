import test from 'node:test'
import assert from 'node:assert/strict'
import {language,readLanguage,t,toggleLanguage} from '../src/leafclick/locale.js'
import {defaults,colors,finishes,heights,switches,presets} from '../src/leafclick/design.js'
import {shareURL} from '../src/leafclick/share.js'

test('Traditional Chinese and English describe the same shareable object', tctx=>{
  const values=new Map()
  // Keep all browser storage in memory
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)
  }})
  tctx.after(()=>{
    if(old)Object.defineProperty(globalThis,'localStorage',old)
    else delete globalThis.localStorage
  })
  assert.equal(readLanguage(),'zh-Hant')
  values.set('maker.language','unexpected')
  assert.equal(readLanguage(),'zh-Hant')
  assert.equal(language,'zh-Hant')
  const link=shareURL(defaults)
  const labels=['Show & Share','Favorites','Copy link','Download card',...Object.values(colors),
    ...Object.values(finishes),...Object.values(heights),...presets.map(p=>p.name),
    ...Object.values(switches).flatMap(s=>[s.name,s.text,s.hint])]
  for(const label of labels)assert.notEqual(t(label),label)
  toggleLanguage()
  assert.equal(values.get('maker.language'),'en')
  assert.equal(readLanguage(),'en')
  for(const label of labels)assert.equal(t(label),label)
  assert.equal(shareURL(defaults),link)
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('Storage blocked')}})
  assert.equal(readLanguage(),'zh-Hant')
  toggleLanguage()
  assert.equal(t('Show & Share'),'展示與分享')
  toggleLanguage()
  assert.equal(t('Show & Share'),'Show & Share')
  toggleLanguage()
})
