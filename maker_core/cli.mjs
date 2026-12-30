// Same JSON Lines interface as python -m maker_core. stdin/stdout only.
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {openWasm} from './wasm.js'

const contract = JSON.parse(await readFile(new URL('./contract.json',import.meta.url)))
const core = await openWasm(contract)
const preview = process.argv.includes('--preview')
const utf8 = new TextDecoder('utf-8',{fatal:true})
const buffer = Buffer.alloc(contract.maxBytes+1)
let length = 0
for await (const chunk of process.stdin) {
  for (const byte of chunk) {
    if (byte !== 10) {
      if (length < buffer.length) buffer[length] = byte
      length++
      continue
    }
    await reply()
  }
}
if (length) await reply()

async function reply() {
  let result
  try {
    if (length === buffer.length && buffer[length-1] === 13) length--
    if (length > contract.maxBytes) throw Error('指令須在 64 KiB 內')
    result = await core.execute(JSON.parse(utf8.decode(buffer.subarray(0,length))),preview)
  } catch (e) {
    result = {error: e.message || '幾何運算失敗'}
  }
  length = 0
  if (!process.stdout.write(JSON.stringify(result)+'\n')) await once(process.stdout,'drain')
}
