import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const clock = () => performance.now()
let start = clock()
const cad = await import('replicad')
const { default: init } = await import('replicad-opencascadejs')
const oc = await init()
cad.setOC(oc)
const elapsed = () => +(clock() - start).toFixed(3)
const init_ms = elapsed()

function build([op, a, b, c]) {
  switch (op) {
    case 'box': return cad.makeBox([0, 0, 0], [a, b, c])
    case 'cyl': return cad.makeCylinder(a, b)
    case 'rx': return build(b).rotate(a, [0, 0, 0], [1, 0, 0])
    case 'move': return build(b).translate(a)
    case 'add': return build(a).fuse(build(b))
    case 'cut': return build(a).cut(build(b))
    default: throw new Error(op)
  }
}
function inspect(s) {
  const check = new oc.BRepCheck_Analyzer(s.wrapped)
  try {
    const [lo, hi] = s.boundingBox.bounds
    return { valid: check.IsValid(), volume: cad.measureVolume(s), size: hi.map((v,i) => v-lo[i]) }
  } finally { check.delete() }
}
const rows = []
for (const [i, tree] of JSON.parse(readFileSync(0, 'utf8')).entries()) {
  const path = join(process.argv[2], String(i))
  const row = {}
  rows.push(row)
  try {
    start = clock()
    const shape = build(tree)
    row.raw = inspect(shape)
    row.build_ms = elapsed()
    start = clock()
    const stl = shape.blobSTL({ tolerance: 0.03, angularTolerance: 0.12, binary: true })
    writeFileSync(path+'.stl', new Uint8Array(await stl.arrayBuffer()))
    row.stl_ms = elapsed()
    start = clock()
    writeFileSync(path+'.step', new Uint8Array(await shape.blobSTEP().arrayBuffer()))
    row.step_ms = elapsed()
    start = clock()
    const restored = await cad.importSTEP(new Blob([readFileSync(path+'.step')]))
    row.step = inspect(restored)
    row.read_ms = elapsed()
    restored.delete()
    shape.delete()
  } catch (err) { row.error = String(err) }
}
console.log(JSON.stringify({ init_ms, peak_kib: +readFileSync('/proc/self/status', 'utf8').match(/VmHWM:\s+(\d+)/)[1], rows }))
