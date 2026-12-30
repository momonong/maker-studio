import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { shareURL, showcasePath } from '../dist/leafclick-link.mjs'
import { publicShowcase } from '../src/leafclick/share.js'

test('host can pass a partial palette to the standalone showcase',async()=>{
  const url=shareURL({body:'#123456',left:'#ffe',right:'#FF9861',height:'low',switch:'silent'})
  assert.equal(url,publicShowcase+'#leaf=123456-ffffee-ff9861-clear-low-silent')
  const view=await readFile(new URL('../dist'+showcasePath+'index.html',import.meta.url),'utf8')
  assert.match(view,/<html data-showcase="leafclick"/)
  assert.match(view,/<html data-showcase="leafclick" lang="zh-Hant"/)
  assert.match(view,/<button id="language"[^>]+lang="en"/)
  assert.match(view,/Show &amp; Share/)
  assert.match(view,/id="hex"/)
  assert.ok(view.includes(publicShowcase))
})
