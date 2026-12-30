// Browser worker or Node. No network calls for model data, no dynamic code.
import init from '../node_modules/replicad-opencascadejs/dist/replicad_single.js'
import { setOC } from '../node_modules/replicad/dist/replicad.js'
import { createGeometry } from './geometry.js'

function check(ok, message) {
  if (!ok) throw Error(message)
}
const object = o => o !== null && typeof o === 'object' && !Array.isArray(o)
function keys(o, ...names) {
  check(object(o) && Object.keys(o).length === names.length && names.every(k => Object.hasOwn(o,k)),
    '欄位須為 ' + names.join(', '))
}
function number(x, lo, hi, label) {
  check(Number.isFinite(x) && x >= lo && x <= hi, label+' 須介於 '+lo+' 和 '+hi+' 之間')
}
function fields(contract, kind) {
  check(typeof kind === 'string' && Object.hasOwn(contract.catalog,kind), '未知的零件類型')
  return contract.catalog[kind].fields
}

function validate(c, model) {
  keys(model, 'version', 'unit', 'kind', 'params', 'features')
  check(model.version === c.version && model.unit === c.unit, '只接受第 1 版毫米專案')
  const schema = fields(c,model.kind)
  keys(model.params,...Object.keys(schema))
  for (const [key, f] of Object.entries(schema)) {
    const value = model.params[key]
    number(value, f.min, f.max, f.label)
    if (f.unit === '個') check(Number.isInteger(value), '槽數須為整數')
  }
  check(Array.isArray(model.features) && model.features.length <= c.maxFeatures, '每份設計最多八個附加特徵')
  for (const f of model.features) {
    keys(f, 'op','shape','at','size')
    check(['add','cut'].includes(f.op) && ['box','cylinder'].includes(f.shape), '特徵類型無效')
    check(Array.isArray(f.at) && f.at.length === 3 && Array.isArray(f.size)
      && f.size.length === (f.shape === 'box' ? 3 : 2), '位置或尺寸欄位數量錯誤')
    for (const v of f.at) number(v,...c.position,'位置')
    for (const v of f.size) number(v,...c.toolSize,'工具尺寸')
  }
}

function change(c, model, cmd) {
  const {op,kind,feature,index,params} = cmd
  if (op === 'create') {
    const entries = Object.entries(fields(c,kind)).map(([k,f]) => [k,f.default])
    return {version:c.version,unit:c.unit,kind,features:[],params:Object.fromEntries(entries)}
  }
  check(model, '請先建立零件')
  if (op === 'set') {
    check(object(params) && Object.keys(params).length, '缺少參數')
    model.params = {...model.params,...params}
  } else if (op === 'feature') {
    model.features.push(feature)
  } else if (op === 'replace' || op === 'remove') {
    check(Number.isInteger(index) && index>=0 && index<model.features.length, '特徵索引無效')
    if (op === 'replace') model.features[index] = feature
    else model.features.splice(index,1)
  } else throw Error('未知指令')
  return model
}

function encode(bytes) {
  if (bytes.toBase64) return bytes.toBase64()
  let binary = ''
  for (let i=0; i<bytes.length; i+=16384) binary += String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(binary)
}

async function execute(c, engine, request, preview) {
  keys(request,'model','commands')
  check(new TextEncoder().encode(JSON.stringify(request)).length <= c.maxBytes, '指令須在 64 KiB 內')
  let {model,commands} = structuredClone(request)
  check(Array.isArray(commands) && commands.length && commands.length <= c.maxCommands, '須提供 1 至 24 條指令')
  let shape, info
  const rebuild = () => {
    validate(c,model)
    engine.dispose(shape)
    shape = null
    const built = engine.rebuild(model)
    shape = built.shape
    info = built.info
  }
  const files = {}, events = []
  const save = async fmt => { files[fmt] = encode(await engine.exportBytes(shape,fmt)) }
  try {
    if (model !== null) rebuild()
    for (const cmd of commands) {
      check(object(cmd),'指令須為物件')
      const {op,format} = cmd
      check(typeof op === 'string' && Object.hasOwn(c.operations,op),'未知指令')
      keys(cmd,'op',...c.operations[op])
      if (op === 'validate') check(model,'尚無零件')
      else if (op === 'export') {
        check(model && c.formats.includes(format) && !Object.hasOwn(files,format),'請指定有效且不重複的匯出格式')
        await save(format)
      } else {
        check(!Object.keys(files).length,'匯出後不能再修改，請分批執行')
        model = change(c,model,cmd)
        rebuild()
      }
      events.push({op,...info})
    }
    if (preview && !Object.keys(files).length) await save('stl')
    return {model,events,files}
  } finally { engine.dispose(shape) }
}

// One OCCT instance per JS realm. Use a single in-flight transaction.
let opening
export function openWasm(contract) {
  if (!opening) opening = init({print:()=>{}}).then(oc => {
    setOC(oc)
    return createGeometry(oc)
  })
  return opening.then(engine => ({
    execute: (request, preview=false) => execute(contract,engine,request,preview)
  }))
}
