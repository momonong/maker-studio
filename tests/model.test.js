import test from 'node:test'
import assert from 'node:assert/strict'
import {encode,decode,defaults,switches,heights,presets,finishes} from '../src/leafclick/design.js'
test('share all options, including custom colours',()=>{
 for(const key of Object.keys(switches))for(const height of Object.keys(heights))for(const p of presets)for(const finish of Object.keys(finishes)){
 const d={...p.design,body:'#7a3432',height,switch:key,finish}
 assert.deepEqual(decode(encode(d)),d)
 }
})
test('reject incomplete and unsafe options',()=>{
 for(const s of ['','foo','<script>',encode(defaults)+'-',encode(defaults).replace('brown','constructor'),encode(defaults).replace('9acfb9','broke!')])assert.equal(decode(s),null)
})
