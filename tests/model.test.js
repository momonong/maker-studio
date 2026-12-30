import test from 'node:test'
import assert from 'node:assert/strict'
import {encode,decode,defaults,switches,heights,presets,finishes,parseHex} from '../src/leafclick/design.js'
test('normalize pasted HEX values into six lowercase digits with a hash',()=>{
 for(const value of ['#AbC','abc','#aabbcc','  AAbbCC\n'])assert.equal(parseHex(value),'#aabbcc')
 assert.equal(parseHex('#007F10'),'#007f10')
 assert.equal(parseHex('000'),'#000000')
})
test('reject partial, alpha-channel and malformed HEX values',()=>{
 for(const value of [null,123,{},'','#','12','abcd','#12345','abcdef0','#aabbccdd','##abc','ab cd','red','#ggg','rgb(1,2,3)']){
  assert.equal(parseHex(value),null)
 }
})
test('keep custom part colors separate when sharing a design',()=>{
 const design={...defaults,body:parseHex('aBc'),left:parseHex('#c4f'),right:parseHex('123456')}
 assert.deepEqual(decode(encode(design)),{...defaults,body:'#aabbcc',left:'#cc44ff',right:'#123456'})
})
test('share all options, including custom colours',()=>{
 for(const key of Object.keys(switches))for(const height of Object.keys(heights))for(const p of presets)for(const finish of Object.keys(finishes)){
 const d={...p.design,body:'#7a3432',height,switch:key,finish}
 assert.deepEqual(decode(encode(d)),d)
 }
})
test('reject incomplete and unsafe options',()=>{
 for(const s of ['','foo','<script>',encode(defaults)+'-',encode(defaults).replace('brown','constructor'),encode(defaults).replace('9acfb9','broke!')])assert.equal(decode(s),null)
})
