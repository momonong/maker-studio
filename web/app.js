import { bindLanguage, language, t } from './i18n.js'
import { workspace, bytes, format } from './view.js'
import { sharePanel } from './share.js'
import { browserCore } from '/maker_core/client.js'

const $ = id => document.getElementById(id)
const icon = name => `<svg aria-hidden="true"><use href="#ms-${name}"/></svg>`
for (const el of document.querySelectorAll('[data-icon]')) {
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  if (el.tagName === "BUTTON" && !el.textContent.trim()) el.classList.add("icon")
  if (el.title) el.setAttribute('aria-label',el.title)
}
let core, viewport, catalog, model, activeFeature, lastSaved, busy = false, timer, revision = 0
const canChoose = document.documentElement.hasAttribute('data-remote')
let previewReady = false
let contract, initial, remote = false, cancelled = false
const past = [], future = []
const validate = [{op:'validate'}]
const selected = (el, yes) => el.setAttribute('aria-pressed', String(yes))
const pressed = el => el.getAttribute('aria-pressed') === 'true'

let job, savedLabel, currentStatus
function progress(value) {
  job = value
  const {state,position} = value
  const queued = language === 'en' ? 'CJScope queue · '+position+' ahead' : 'CJScope 排隊中，前方 '+position+' 件'
  $('jobProgress').textContent = state === 'queued' ? queued
    : t(state === 'running' ? 'CJScope 運算中…' : '正在送往 CJScope…')
}

async function request(commands, base=model) {
  cancelled = false
  if (!remote) return core.execute({model:base,commands}, true)
  if (!core) {
    const {remoteCore} = await import('/maker_core/remote.js')
    core = remoteCore(progress)
  }
  // Native modal dialogs make the rest of the page inert, including its cancel button.
  const form = document.querySelector('dialog[open] form')
  if (form) form.firstElementChild.after($('job'))
  progress({state:'submitting'})
  $('job').hidden = false
  try {
    return await core.execute({model:base,commands}, true)
  } finally {
    $('job').hidden = true
    $('scene').append($('job'))
  }
}
$('cancelJob').onclick = () => {
  cancelled = true
  core.close()
}
for (const dialog of [$('commandDialog'),$('featureDialog')]) {
  dialog.onclose = () => {
    if (dialog.contains($('job'))) $('scene').append($('job'))
  }
}

function chooseEngine() {
  if (timer) {
    clearTimeout(timer)
    timer = null
    status('尺寸尚未更新，請在欄位按 Enter 套用。')
  }
  $('computeDialog').showModal()
}
async function useEngine(useRemote) {
  if (useRemote && !canChoose) return
  if (busy) {
    // Only the initial local worker can be interrupted by switching.
    if (model || remote) return
    if (!useRemote) return $('computeDialog').close()
    core.close()
    await initial
  }
  $('computeDialog').close()
  if (!core || useRemote !== remote) {
    core?.close()
    remote = useRemote
    core = remote ? null : browserCore(contract)
  }
  engineLabels()
  if (!model) {
    initial = apply([{op:'create',kind:'enclosure'}],null)
    return initial
  }
  // Keep the fields, including pending or invalid edits, and the undo/save history.
  if (await apply(validate,model,'live')) {
    try {
      if (draft().length) status('尺寸尚未更新，請在欄位按 Enter 套用。')
    } catch (err) { status(err.message,true) }
  }
}
$('engine').onclick = chooseEngine
$('selectRemote').onclick = () => useEngine(true)
$('selectLocal').onclick = () => useEngine(false)

function engineLabels() {
  $('engineLabel').textContent = remote ? 'CJScope' : t('本機運算')
  $('locationLabel').textContent = t(remote ? 'CJScope（經 HP）' : '本機瀏覽器')
}

function status(message='', bad=false) {
  currentStatus = {message,bad}
  const text = typeof message === 'function' ? message() : t(message)
  $('status').textContent = text
  $('status').classList.toggle('error',bad)
  $('inputError').textContent = bad ? text : ''
}

function buttons() {
  const locked = busy || !model
  $('engine').disabled = busy && (remote || !!model)
  for (const id of ['save','open','export','reset','add','code']) $(id).disabled = locked
  $('undo').disabled = locked || !past.length
  $('redo').disabled = locked || !future.length
  for (const b of document.querySelectorAll('#library nav button,#tree button,dialog form .primary')) b.disabled = locked
}

function display(result, rebuildFields) {
  const next = result.model
  const changedKind = model?.kind !== next.kind
  const {size,volume} = result.events.at(-1)
  const def = catalog[next.kind]
  const triangles = viewport.load(result.files.stl, size, changedKind)
  model = next
  savedLabel = JSON.stringify(model) === lastSaved ? '已儲存' : '尚未儲存'
  for (const el of document.querySelectorAll('[data-kind]')) selected(el,el.dataset.kind===model.kind)
  if (changedKind || rebuildFields) {
    $('params').replaceChildren()
    for (const [key,f] of Object.entries(def.fields)) {
      const label = document.createElement('label')
      label.innerHTML = `<span></span><div class="value"><input type="number" name="${key}"
        min="${f.min}" max="${f.max}" step="${f.unit==='個'?1:'any'}" required><span></span></div>`
      label.querySelector('input').value = model.params[key]
      $('params').append(label)
    }
  }
  partLabels()
  $('dimensions').textContent = size.map(format).join(' × ')+' mm'
  $('size').textContent = size.map(format).join(' × ')
  $('volume').textContent = (volume/1000).toFixed(2)+' cm³'
  $('faces').textContent = triangles.toLocaleString('en-US')
}

// Update the existing controls in place, including unsaved and invalid drafts.
function partLabels() {
  const def = catalog[model.kind]
  $('name').textContent = t(def.title)
  document.title = t(def.title)+' · Maker Studio'
  $('dirty').textContent = t(savedLabel)
  for (const input of $('params').elements) {
    const f = def.fields[input.name]
    input.closest('label').firstElementChild.textContent = t(f.label)
    input.setAttribute('aria-label',t(f.label))
    input.title = `${f.min} – ${f.max} ${t(f.unit)}`
    input.nextElementSibling.textContent = t(f.unit)
  }
  const built = def.features.filter(f=>f!=='側面散熱槽' || model.params.vents)
  if (model.params.bore) built.push('中心通孔')
  $('tree').innerHTML = built.map(title=>`<li>${t(title)}</li>`).join('')
  model.features.forEach((feat,index)=>{
    const li = document.createElement('li')
    const operation = t(feat.op === 'add' ? '合併' : '切除')
    const shape = t(catalog[feat.shape].title)
    li.innerHTML = `<button>${operation}${language === 'en' ? ' ' : ''}${shape} ${icon('edit')}</button>`
    li.firstChild.onclick = () => featureDialog(index)
    $('tree').append(li)
  })
  $('count').textContent = $('tree').children.length
  $('valid').innerHTML = icon('check')+t('有效實體')
}

function draft() {
  const params = {}
  for (const el of $('params').elements) {
    if (!el.validity.valid) {
      const f = catalog[model.kind].fields[el.name]
      throw Error(`${f.label} 須在 ${f.min} – ${f.max} ${f.unit} 內`)
    }
    if (el.valueAsNumber !== model.params[el.name]) params[el.name] = el.valueAsNumber
  }
  return Object.keys(params).length ? [{op:'set', params}] : []
}

async function apply(commands, base=model, mode='edit') {
  if (busy) return false
  clearTimeout(timer)
  timer = null
  const token = revision
  previewReady = false
  busy = true
  buttons()
  const form = document.querySelector('dialog[open] output')
  if (form) form.textContent = ''
  status(remote ? '連線至 CJScope…' : model ? '正在重新建模…' : '載入本機建模引擎…')
  try {
    const result = await request(commands,base)
    if (token !== revision) return false
    const old = model
    if (mode === 'open') lastSaved = JSON.stringify(result.model)
    display(result,mode !== 'live')
    previewReady = true
    if (mode === 'undo') { past.pop(); future.push(old) }
    else if (mode === 'redo') { future.pop(); past.push(old) }
    else if (old && JSON.stringify(old)!==JSON.stringify(model)) {
      past.push(old)
      if (past.length>50) past.shift()
      future.length=0
    }
    status()
    return true
  } catch (err) {
    if (form?.closest('dialog').open) { form.textContent = t(err.message); status() }
    else status(() => t(err.message)+t('。未套用變更。'),true)
    return false
  } finally {
    busy = false
    buttons()
    if (!cancelled && token !== revision) schedule()
  }
}

function schedule() {
  clearTimeout(timer)
  if (busy) return
  timer = setTimeout(async () => {
    timer = null
    try {
      const changes = draft()
      if (changes.length) await apply(changes,model,'live')
      else status()
    } catch (err) { status(() => t(err.message)+t('。保留上次有效模型。'),true) }
  },320)
}
$('params').oninput = () => { revision++; status('尺寸待更新'); schedule() }
$('params').onsubmit = e => { e.preventDefault(); flush() }
$('params').onkeydown = e => {
  if (e.key === 'Enter') {e.preventDefault(); flush()}
  if (e.key === 'Escape') {e.target.value = model.params[e.target.name]; revision++; schedule()}
}
async function flush() {
  clearTimeout(timer)
  timer = null
  if (!model || busy) return false
  try {
    const commands = draft()
    return !commands.length || await apply(commands,model,'live')
  } catch (err) { status(err.message,true); return false }
}
function download(content,suffix) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content]))
  a.download = model.kind+'.'+suffix
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('save').onclick = async () => {
  if (!await flush()) return
  download(JSON.stringify(model,null,2),'maker.json')
  lastSaved = JSON.stringify(model)
  savedLabel = '已下載'
  $('dirty').textContent = t(savedLabel)
}
$('open').onclick = () => $('file').click()
$('file').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  previewReady = false
  try {
    if (file.size>60000) throw Error('專案檔太大')
    const data = JSON.parse(await file.text())
    await apply(validate,data,'open')
  } catch (err) { status(() => t('無法開啟專案。')+t(err instanceof SyntaxError ? 'JSON 格式錯誤' : err.message),true) }
  e.target.value = ''
}
for (const b of document.querySelectorAll('[data-format]')) b.onclick = async () => {
  if (!await flush()) return
  busy = true
  buttons()
  const fmt = b.dataset.format
  status(() => t('正在匯出 ')+fmt.toUpperCase()+'…')
  const token = revision
  try {
    const result = await request([{op:'export',format:fmt}])
    if (token === revision) { download(bytes(result.files[fmt]),fmt); status() }
  } catch (err) { status(err.message,true) }
  finally { busy=false; buttons(); if (!cancelled && revision!==token) schedule() }
}
$('reset').onclick = () => apply([{op:'create',kind:model.kind}],null)
$('undo').onclick = () => apply(validate,past.at(-1),'undo')
$('redo').onclick = () => apply(validate,future.at(-1),'redo')
const closePanels = () => {
  for (const id of ['library','inspector']) $(id).classList.remove('show')
  $('shade').hidden = true
}
$('shade').onclick = closePanels
for (const [id,panel] of [['menu','library'],['edit','inspector']]) {
  $(id).onclick = () => { $(panel).classList.add('show'); $('shade').hidden=false }
}
for (const [id,menu] of [['export','formats'],['view','angles']]) {
  document.addEventListener('click', e => {
    $(menu).hidden = !$(id).contains(e.target) || !$(menu).hidden || $(id).disabled
    $(id).setAttribute('aria-expanded',!$(menu).hidden)
  })
}
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return
  if (e.key==='Escape') { closePanels(); document.body.click() }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); $('save').click(); return }
  if (e.target.matches('input,textarea,select')) return
  const key = e.key.toLowerCase()
  if (e.ctrlKey || e.metaKey) {
    if (key==='z') {e.preventDefault(); $(e.shiftKey?'redo':'undo').click()}
  } else if (key==='f') $('fit').click()
})

function inputs(id,labels,values) {
  $(id).innerHTML = labels.map((label,i)=>`<label>${t(label)}<input aria-label="${t(label)}" type="number" step="any" value="${values[i]}" required></label>`).join('')
}
const sizes = vals => inputs('sizes',$('shape').value==='box'?['寬','深','高']:['直徑','高'],vals)
$('shape').onchange = () => sizes($('shape').value==='box'?[16,12,10]:[10,10])
async function featureDialog(index) {
  if (!await flush()) return
  closePanels()
  activeFeature = index
  const f = model.features[index] || {op:'cut',shape:'cylinder',at:[0,0,-1],size:[10,10]}
  $('operation').value = f.op
  $('shape').value = f.shape
  $('remove').hidden = index === undefined
  inputs('coords',['X','Y','Z'],f.at)
  sizes(f.size)
  $('feature').querySelector('output').textContent = ''
  $('featureDialog').showModal()
}
$('add').onclick = () => featureDialog()
$('feature').onsubmit = async e => {
  e.preventDefault()
  const numbers = id => Array.from($(id).querySelectorAll('input'), el=>el.valueAsNumber)
  const feature = {op:$('operation').value,shape:$('shape').value,at:numbers('coords'),size:numbers('sizes')}
  const cmd = activeFeature===undefined ? {op:'feature',feature} : {op:'replace',index:activeFeature,feature}
  if (await apply([cmd])) $('featureDialog').close()
}
$('remove').onclick = async () => {
  if (await apply([{op:'remove',index:activeFeature}])) $('featureDialog').close()
}
$('code').onclick = async () => {
  if (!await flush()) return
  closePanels()
  const key = Object.keys(model.params)[0]
  const f = catalog[model.kind].fields[key]
  const value = model.params[key]
  $('script').value = JSON.stringify([{op:'set',params:{[key]:value+8<=f.max ? value+8 : value-8}},{op:'validate'}],null,2)
  $('commands').querySelector('output').textContent=''
  $('commandDialog').showModal()
}
$('commands').onsubmit = async e => {
  e.preventDefault()
  try {
    const commands = JSON.parse($('script').value)
    if (!Array.isArray(commands) || commands.some(c=>c?.op==='export')) throw Error('請提供不含 export 的指令陣列')
    if (await apply(commands)) $('commandDialog').close()
  } catch (err) { $('commands').querySelector('output').textContent=t(err instanceof SyntaxError ? 'JSON 格式錯誤' : err.message) }
}
for (const b of document.querySelectorAll('.close')) b.onclick = ()=>b.closest('dialog').close()

// Keep the share action visible on phones without squeezing the editor toolbar.
const narrow = matchMedia('(max-width: 860px)')
function placeShowcase() {
  if (narrow.matches) $('edit').after($('showcase'))
  else $('language').after($('showcase'))
}
narrow.addEventListener('change',placeShowcase)
placeShowcase()

// The dialog can open during a rebuild or with invalid drafts so that users
// can still manage links. Require the same confirmed preview at both clicks.
function currentPreview() {
  if (!previewReady || busy || timer || !model) return null
  try { return draft().length ? null : model }
  catch { return null } // Invalid parameter fields leave the last mesh on screen.
}
const shares = sharePanel()

// Keep the example catalog independent of the active model and its links.
function showcaseLink(project) {
  const {id,name,path,description} = project
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(id)
      || path !== '/showcase/'+id+'/' || typeof name !== 'string'
      || typeof description?.[language] !== 'string') throw Error('Invalid showcase')
  const link = document.createElement('a')
  link.href = path
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.innerHTML = icon('box')+'<div><strong></strong><small></small></div>'+icon('external')
  link.querySelector('strong').textContent = name
  link.querySelector('small').textContent = description[language]
  link.onclick = () => $('showcaseDialog').close()
  return link
}
let showcases
$('showcase').onclick = async () => {
  closePanels()
  const list = $('showcaseProjects')
  list.textContent = t('載入公開範例…')
  const confirmed = currentPreview()
  shares.open(confirmed && t(catalog[confirmed.kind].title),
    () => confirmed && currentPreview() === confirmed ? viewport.preview() : null)
  $('showcaseDialog').showModal()
  try {
    if (!showcases) {
      const response = await fetch('/showcases.json', {
        mode:'same-origin', referrerPolicy:'no-referrer', redirect:'error', signal:AbortSignal.timeout(10000)
      })
      if (!response.ok) throw Error('Showcases unavailable')
      const {projects} = await response.json()
      if (!Array.isArray(projects) || !projects.length) throw Error('No showcases')
      showcases = projects
    }
    list.replaceChildren(...showcases.map(showcaseLink))
  } catch {
    showcases = undefined
    list.textContent = t('目前無法載入展示，請稍後再試。')
  }
}

async function loadIcons() {
  const response = await fetch('/icons.svg')
  if (!response.ok) throw Error('無法載入工具圖示')
  const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml')
  const sprite = document.createElementNS('http://www.w3.org/2000/svg','svg')
  sprite.setAttribute('aria-hidden','true')
  sprite.style.display = 'none'
  for (const symbol of svg.querySelectorAll('symbol')) {
    symbol.id = 'ms-' + symbol.id
    sprite.append(symbol)
  }
  document.body.prepend(sprite)
}

async function start() {
  buttons()
  viewport = workspace()
  const [response] = await Promise.all([fetch('/maker_core/contract.json'), loadIcons(),
    document.fonts.load('400 14px "IBM Plex Mono"').catch(() => console.warn('改用系統等寬字型'))])
  if (!response.ok) throw Error('無法讀取零件規格')
  contract = await response.json()
  catalog = contract.catalog
  for (const [kind,def] of Object.entries(catalog)) {
    const b = document.createElement('button')
    b.dataset.kind=kind
    b.innerHTML = icon(kind)+t(def.title)
    b.onclick = () => {closePanels(); if (!pressed(b)) apply([{op:'create',kind}],null)}
    $(['box','cylinder'].includes(kind)?'simple':'parts').append(b)
  }
  for (const [name,hex] of Object.entries({'深海藍':'#388aa0','霧銀':'#b5bfc5','石墨':'#525b65','赭黃':'#d6973a','松綠':'#528b74','磚紅':'#c26c58'})) {
    const b = document.createElement('button')
    b.style.setProperty('--color',hex)
    b.dataset.colorName = name
    b.title = t(name)
    b.setAttribute('aria-label',b.title)
    b.onclick = () => {
      for (const el of $('colors').children) selected(el, el===b)
      viewport.color(hex)
    }
    $('colors').append(b)
  }
  $('colors').firstChild.click()
  $('engine').hidden = !canChoose
  if (canChoose && new URLSearchParams(location.search).get('compute') === 'cjscope') {
    buttons()
    status('請選擇運算位置')
    chooseEngine()
  } else await useEngine(false)
}
bindLanguage($('language'), () => {
  engineLabels()
  for (const button of document.querySelectorAll('[data-kind]')) {
    button.lastChild.data = t(catalog[button.dataset.kind].title)
  }
  for (const swatch of $('colors').children) {
    swatch.title = t(swatch.dataset.colorName)
    swatch.setAttribute('aria-label',swatch.title)
  }
  if (model) { partLabels(); buttons() }
  if (job) progress(job)
  if (currentStatus) status(currentStatus.message,currentStatus.bad)
  viewport?.updateLabels()
})
start().catch(err=>status(() => t('無法啟動工作區。請確認 WebGL 2 與 WebAssembly。')+t(err.message),true))
