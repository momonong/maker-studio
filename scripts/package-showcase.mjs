import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'

// Copy only the isolated public assets. Never overlay the host's index page.
const root = new URL('../dist/',import.meta.url)
const target = new URL('../dist/integration/',import.meta.url)
await mkdir(new URL('showcase/leafclick/',target),{recursive:true})
for(const path of ['showcase/leafclick/index.html','leafclick-link.mjs']){
  await copyFile(new URL(path,root),new URL(path,target))
}
const readme=await readFile(new URL('../README.md',import.meta.url),'utf8')
const guide=readme.slice(readme.indexOf('### 接到原本的工作台'),readme.indexOf('## 使用本機私人工作台')).replace('### 接到原本的工作台','## 接到原本的工作台').replace('dist/leafclick-link.mjs','leafclick-link.mjs')
await writeFile(new URL('INTEGRATION.md',target),'# Maker Studio · LeafClick 展示與分享\n\n這份整合包只包含獨立展示頁、連結模組與本說明。原網站的首頁、工作台、樣式與登入流程都可以保留。\n\n'+guide)
