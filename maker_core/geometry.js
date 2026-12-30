import * as cad from '../node_modules/replicad/dist/replicad.js'

export function createGeometry(oc) {
  const types = oc.TopAbs_ShapeEnum
  const origin = [0, 0, 0], X = [1, 0, 0], Y = [0, 1, 0]
  const separate = '結果含多個實體或游離幾何，請檢查交集'

  function require(ok, message) {
    if (!ok) throw new Error(message)
  }

  function inspect(shape) {
    const [own, release] = cad.localGC()
    try {
      const raw = shape.wrapped
      require(!raw.IsNull() && own(new oc.BRepCheck_Analyzer(raw)).IsValid(),
        '無效的邊界表示實體')
      let solid = raw
      const kind = raw.ShapeType()
      if (kind === types.TopAbs_COMPOUND || kind === types.TopAbs_COMPSOLID) {
        require(raw.NbChildren() > 0, '空的幾何集合')
        require(raw.NbChildren() === 1, separate)
        // 此 WASM 未提供 TopoDS_Iterator。保留重複出現的實體，另查實體外的幾何。
        const ex = own(new oc.TopExp_Explorer(raw, types.TopAbs_SOLID, types.TopAbs_SHAPE))
        require(ex.More(), '結果不是實體')
        solid = own(ex.Current())
        ex.Next()
        require(!ex.More(), separate)
        for (const t of [types.TopAbs_SHELL, types.TopAbs_FACE, types.TopAbs_WIRE,
                         types.TopAbs_EDGE, types.TopAbs_VERTEX]) {
          ex.Init(raw, t, types.TopAbs_SOLID)
          require(!ex.More(), separate)
        }
      }
      require(solid.ShapeType() === types.TopAbs_SOLID, '結果不是實體')
      const props = own(new oc.GProp_GProps())
      oc.BRepGProp.VolumeProperties(solid, props, true, false, false)
      const box = own(new oc.Bnd_Box())
      oc.BRepBndLib.AddOptimal(solid, box, false, false)
      const lo = own(box.CornerMin()), hi = own(box.CornerMax())
      const size = [hi.X() - lo.X(), hi.Y() - lo.Y(), hi.Z() - lo.Z()]
      const volume = props.Mass()
      require([volume, ...size].every(x => Number.isFinite(x) && x > 0),
        '實體尺寸或體積無效')
      return { volume, size, valid: true }
    } finally {
      release()
    }
  }

  function rebuild(model) {
    const [own, release] = cad.localGC()
    // Replicad 的變換會釋放輸入包裝物，布林操作則保留輸入。
    // 包裝物的 delete() 可重入。所有暫存物都交給同一作用域清理。
    const move = (s, x, y, z) => own(s.translate([x, y, z]))
    const rotate = (s, angle, axis = X) => own(s.rotate(angle, origin, axis))
    const add = (s, t) => own(s.fuse(t))
    const cut = (s, t) => own(s.cut(t))
    const cyl = (r, h, at = origin, axis = [0, 0, 1]) =>
      own(cad.makeCylinder(r, h, at, axis))

    function rounded(w, d, h, r = 0) {
      if (r === 0) return own(cad.makeBox([-w / 2, -d / 2, 0], [w / 2, d / 2, h]))
      require(r >= 0.1 && Math.min(w, d) - 2 * r >= 0.1,
        '圓角須為 0 或至少 0.1 mm，並保留至少 0.1 mm 直邊')
      const sketch = own(cad.sketchRoundedRectangle(w, d, r))
      return own(sketch.extrude(h))
    }

    function plate(w, d, h, radius) {
      return own(rounded(w, d, h).fillet(radius,
        finder => finder.inDirection('Y').inPlane('XY', [0, 0, h])))
    }

    function enclosure({width: w, depth: d, height: h, wall: t, radius: r, hole, port, vents}) {
      require(r >= t + 0.5, '外圓角須比壁厚至少大 0.5 mm')
      require(port <= w - 40, '接頭開口寬度須比外寬至少小 40 mm')
      require(!vents || (vents - 1) * 4.5 + 3 <= d - 2 * r - 4,
        '散熱槽超出直壁，請減少槽數或增加深度')
      let body = cut(rounded(w, d, h, r),
        move(rounded(w - 2 * t, d - 2 * t, h, r - t), 0, 0, t))
      const post = cut(cyl(4.8, 15), cyl(hole / 2, 16))
      for (const x of [-w / 2 + 11, w / 2 - 11]) {
        for (const y of [-d / 2 + 11, d / 2 - 11]) {
          body = add(body, move(own(post.clone()), x, y, t))
        }
      }
      const frontY = -d / 2 + t / 2
      const opening = rotate(rounded(port, 10, 2 * t, 2), 90)
      body = cut(body, move(opening, 0, frontY + t, h / 2))
      body = cut(body, cyl(2, 2 * t, [port / 2 + 7, frontY + t, h / 2], [0, -1, 0]))
      if (vents) {
        const slot = rotate(rounded(h - 12, 2.8, 2 * t, 1.3), 90, Y)
        const tools = []
        for (const x of [-w / 2 + t / 2, w / 2 - t / 2]) {
          for (let i = 0; i < vents; i++) {
            tools.push(move(own(slot.clone()), x - t, (i - (vents - 1) / 2) * 4.5, h / 2))
          }
        }
        body = cut(body, own(cad.makeCompound(tools)))
      }
      return body
    }

    function phone({width: w, length, angle, gap, cable}) {
      const base = rounded(w, 96, 7, 7)
      const lip = move(rounded(w - 8, 6, 13, 2), 0, -40, 5)
      const a = angle * Math.PI / 180
      const pivot = -37 + gap + 2.5 / Math.cos(a) - 3 * Math.tan(a)
      const back = move(rotate(plate(w - 8, 5, length, 6), -angle), 0, pivot, 4)
      const end = -37 + gap - 2.5
      const notch = move(rounded(cable, end + 55, 22, 3), 0, (end - 55) / 2, -1)
      return cut(add(add(base, lip), back), notch)
    }

    function watch({width: w, angle, diameter, clearance, recess}) {
      const r = diameter / 2 + clearance
      require(w >= 2 * r + 12, '底座太窄，充電盤兩側須保留支撐')
      const base = rounded(w, 86, 8, 8)
      const center = [0, -5.5, 56]
      let back = cut(plate(w - 6, 9, 84, 10), cyl(r, recess + 1, center, Y))
      back = cut(back, cyl(8, 13, center, Y))
      return add(base, move(rotate(back, -angle), 0, -16, 4))
    }

    function cylinder({diameter, height, bore}) {
      require((bore === 0 || bore >= 0.1) && diameter - bore >= 0.2,
        '中心孔須為 0 或至少 0.1 mm，並保留至少 0.1 mm 壁厚')
      const body = cyl(diameter / 2, height)
      return bore ? cut(body, cyl(bore / 2, height + 2, [0, 0, -1])) : body
    }

    try {
      const box = ({width, depth, height, radius}) => rounded(width, depth, height, radius)
      const builders = { enclosure, phone, watch, box, cylinder }
      let body = builders[model.kind](model.params)
      let info = inspect(body)
      for (const f of model.features) {
        const tool = f.shape === 'box'
          ? move(rounded(...f.size), ...f.at)
          : cyl(f.size[0] / 2, f.size[1], f.at)
        const adding = f.op === 'add'
        body = adding ? add(body, tool) : cut(body, tool)
        const updated = inspect(body)
        require((updated.volume - info.volume) * (adding ? 1 : -1) > 1e-6,
          '特徵沒有改變實體，請檢查位置及尺寸')
        info = updated
      }
      return { shape: body.clone(), info }
    } finally {
      release()
    }
  }

  let serial = 0
  async function exportBytes(shape, fmt) {
    require(fmt === 'step' || fmt === 'stl', '請指定有效的匯出格式')
    const [own, release] = cad.localGC()
    const fs = oc.FS
    const name = `maker-${++serial}.${fmt}`
    const path = `/${name}`
    require(!fs.readdir('/').includes(name), '匯出暫存檔已存在')
    try {
      if (fmt === 'step') {
        const writer = own(new oc.STEPControl_Writer())
        const progress = own(new oc.Message_ProgressRange())
        const done = oc.IFSelect_ReturnStatus.IFSelect_RetDone
        const mode = oc.STEPControl_StepModelType.STEPControl_AsIs
        require(writer.Transfer(shape.wrapped, mode, true, progress) === done
          && writer.Write(path) === done, 'STEP export failed')
      } else {
        const mesh = own(new oc.BRepMesh_IncrementalMesh(shape.wrapped, 0.03, false, 0.12, false))
        require(mesh.IsDone() && oc.StlAPI.Write(shape.wrapped, path, false), 'STL export failed')
      }
      const bytes = fs.readFile(path)
      require(bytes.length > 0, '匯出內容為空')
      return bytes
    } finally {
      try {
        if (fs.readdir('/').includes(name)) fs.unlink(path)
      } finally {
        release()
      }
    }
  }

  function dispose(shape) {
    shape?.delete()
  }

  return { rebuild, exportBytes, dispose }
}
