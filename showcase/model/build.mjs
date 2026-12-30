// Reuse LeafClick's locked dependencies, typography, components and notices.
import {readFile, writeFile, mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from '../leafclick/node_modules/esbuild/lib/main.js'

const root = new URL('./', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
const bundle = await build({
  absWorkingDir: fileURLToPath(new URL('../leafclick/', root)),
  entryPoints:['../model/src/app.js'],
  alias:{three:'three',lucide:'lucide'},
  bundle:true, write:false, minify:true, format:'iife', target:'es2022', legalComments:'inline'
})
const font = await readFile(new URL('../leafclick/node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',root))
const css = (await read('../leafclick/src/app.css') + '\n' + await read('src/app.css'))
  .replaceAll('MANROPE_FONT', font.toString('base64'))
const licenses = await Promise.all(['three','lucide','@fontsource-variable/manrope'].map(
  name => read('../leafclick/node_modules/'+name+'/LICENSE')))
licenses.push('QR Code Generator for JavaScript\n'+licenses[0].replace(/Copyright .+/, 'Copyright (c) 2009 Kazuhiko Arase'))
const html = (await read('src/index.html'))
  .replace('</head>', () => '<style>'+css+'</style><!-- '+licenses.join('\n').replaceAll('--','—')+' --></head>')
  .replace('/* APP */', () => bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
const out = new URL('dist/showcase/model/', root)
await mkdir(out, {recursive:true})
await writeFile(new URL('index.html', out), html)
