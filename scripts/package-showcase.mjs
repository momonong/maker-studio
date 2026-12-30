import {mkdir,copyFile} from 'node:fs/promises'

// Copy only the isolated public assets. Never overlay the host's index page.
const root = new URL('../dist/',import.meta.url)
const target = new URL('integration/',root)
await mkdir(new URL('showcase/leafclick/',target),{recursive:true})
for(const path of ['showcase/leafclick/index.html','leafclick-link.mjs']){
  await copyFile(new URL(path,root),new URL(path,target))
}
await copyFile(new URL('../INTEGRATION.md',import.meta.url),new URL('INTEGRATION.md',target))
