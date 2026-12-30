import { openWasm } from './wasm.js'

let core
self.onmessage = async ({data}) => {
  try {
    if (!core) core = await openWasm(data.contract)
    self.postMessage({result: await core.execute(data.request, data.preview)})
  } catch (error) {
    self.postMessage({error: error.message || '幾何運算失敗，請檢查尺寸與交集', fatal: !core || error instanceof WebAssembly.RuntimeError})
  }
}
