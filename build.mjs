import { build } from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
const read=path=>readFile(path,'utf8')
const bundle=await build({entryPoints:['src/app.js'],bundle:true,loader:{'.png':'dataurl'},write:false,minify:true,format:'iife',target:'es2022',legalComments:'inline'})
const font=(await readFile('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')).toString('base64')
const notices=await Promise.all(['three/LICENSE','lucide/LICENSE','@fontsource-variable/manrope/LICENSE'].map(name=>read('node_modules/'+name)))
const CSS=(await read("src/app.css")).replace("MANROPE_FONT",font)
const html=(await read('src/index.html')).replace('<body>',()=>'<body><!-- '+notices.join('\n').replace(/--/g,'—')+' -->').replace('</head>',()=>'<style>'+CSS+'</style></head>')
const start=await read('src/start.js')
const output=html.replace('/* APP */',()=>start+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
await mkdir('dist',{recursive:true})
await writeFile('dist/index.html',output)
