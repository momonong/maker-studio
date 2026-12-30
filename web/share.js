import { language, t } from './i18n.js'

const $ = id => document.getElementById(id)
const maxBytes = 12 * 1024 * 1024
const chunkSize = 61440
const validId = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)
const validColor = color => typeof color === 'string' && /^#[a-f0-9]{6}$/.test(color)
const url = id => location.origin + '/showcase/model/#' + id

// Only referenced STL triangle corners, in their original Z-up winding. No
// headers, normals, CAD dimensions, metadata or unused buffer contents.
export function encodeMesh({position, index}) {
  const count = index ? index.count : position.count
  if (!Number.isSafeInteger(count) || count <= 0 || count % 3 || position.itemSize !== 3) throw Error('Invalid mesh')
  if (count * 6 > maxBytes) throw RangeError('Mesh too large')
  const low = [Infinity,Infinity,Infinity], high = [-Infinity,-Infinity,-Infinity]
  const vertex = i => index ? index.getX(i) : i
  for (let i=0; i<count; i++) {
    const v = vertex(i)
    if (!Number.isInteger(v) || v < 0 || v >= position.count) throw Error('Invalid index')
    for (let axis=0; axis<3; axis++) {
      const x = position.getComponent(v,axis)
      if (!Number.isFinite(x)) throw Error('Invalid coordinate')
      low[axis] = Math.min(low[axis],x)
      high[axis] = Math.max(high[axis],x)
    }
  }
  const span = Math.max(...high.map((x,k) => x-low[k]))
  if (!(span > 0 && Number.isFinite(span))) throw Error('Invalid bounds')
  const data = new DataView(new ArrayBuffer(count * 6))
  for (let i=0; i<count; i++) {
    const v = vertex(i)
    for (let axis=0; axis<3; axis++) {
      const centered = position.getComponent(v,axis)-low[axis]-(high[axis]-low[axis])/2
      data.setUint16(i*6+axis*2, Math.round((centered/span+0.5)*65535), true)
    }
  }
  return new Uint8Array(data.buffer)
}

async function request(method, path='', body, headers={}) {
  if (method !== 'GET') headers['X-Maker-Share'] = '1'
  const response = await fetch('/api/shares'+path, {
    method, headers, body, mode:'same-origin', credentials:'same-origin', redirect:'error',
    cache:'no-store', referrerPolicy:'origin', signal:AbortSignal.timeout(30000)
  })
  if (response.status !== (method === 'POST' && !path ? 201 : 200)) {
    throw Object.assign(Error('Share request failed'), {status:response.status})
  }
  return response.json()
}

function message(text, bad=false) {
  $('shareStatus').textContent = text
  $('shareStatus').classList.toggle('error',bad)
}

function showLink(link='') {
  $('shareUrl').value = link
  $('openShare').href = link
  $('shareResult').hidden = !link
}

async function copy(link) {
  try {
    await navigator.clipboard.writeText(link)
    message(t('已複製展示連結。'))
  } catch {
    showLink(link)
    $('shareUrl').focus()
    $('shareUrl').select()
    message(t('請手動複製選取的連結。'),true)
  }
}

export function sharePanel() {
  let snapshot, writing = false, generation = 0
  const create = $('createShare'), list = $('shareList'), refresh = $('refreshShares')
  $('shareLocal').hidden = !['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  $('copyShare').onclick = () => copy($('shareUrl').value)
  $('shareUrl').onclick = e => e.target.select()

  function lock(value) {
    writing = value
    create.disabled = writing || !snapshot
    refresh.disabled = writing
    for (const button of list.querySelectorAll('button')) button.disabled = writing
  }

  function row({id, created, color, size}) {
    if (!validId(id) || !validColor(color) || !Number.isSafeInteger(created) ||
        !Number.isSafeInteger(size) || size <= 0 || size > maxBytes || size%18) throw Error('Invalid share')
    const item = document.createElement('div')
    item.dataset.id = id
    item.innerHTML = '<span></span><button class="copyShare"></button><a class="openShare" target="_blank" rel="noopener noreferrer"></a><button class="revokeShare"></button>'
    const [label, duplicate, open, revoke] = item.children
    const stamp = new Date(created*1000).toLocaleString(language, {dateStyle:'short',timeStyle:'short'})
    label.style.setProperty('--color',color)
    label.textContent = stamp+' · '+id.slice(0,6)
    duplicate.textContent = t('複製')
    duplicate.onclick = () => copy(url(id))
    open.href = url(id)
    open.textContent = t('開啟')
    revoke.textContent = t('撤銷')
    revoke.onclick = () => {
      if (!confirm(label.textContent+'\n'+t('撤銷此展示連結？所有使用這個連結的配色都將失效，已複製的內容仍會保留。'))) return
      write(async () => {
        message(t('正在撤銷…'))
        const result = await request('DELETE','/'+id)
        if (result.removed !== true) throw Error('Unconfirmed deletion')
        if ($('shareUrl').value === url(id)) showLink()
        item.remove()
        message(t('已撤銷連結。'))
      })
    }
    return item
  }

  async function reload() {
    const ticket = ++generation
    refresh.disabled = true
    list.textContent = t('正在讀取連結…')
    try {
      const {shares} = await request('GET')
      if (ticket !== generation) return
      list.replaceChildren(...shares.map(row))
      if (!shares.length) list.textContent = t('尚未建立展示連結。')
    } catch {
      if (ticket === generation) list.textContent = t('無法讀取連結，請重新整理清單。')
    } finally {
      if (ticket === generation) refresh.disabled = false
    }
  }
  refresh.onclick = reload

  async function write(action) {
    if (writing) return
    generation++
    lock(true)
    try {
      await action()
    } catch (error) {
      message(t(error.status === 413 ? '預覽網格超過上限。' :
        error.status === 429 ? '分享空間已滿，請撤銷不用的連結或稍後再試。' :
        '無法確認操作結果，請先核對連結清單。'),true)
    } finally {
      lock(false)
      reload() // Reconcile uncertain outcomes with a read. Never retry a write.
    }
  }

  create.onclick = () => {
    if (writing || !snapshot) return
    const confirmed = snapshot
    const preview = confirmed()
    if (!preview || !validColor(preview.color)) {
      create.disabled = true
      return message(t('請先完成建模並確認預覽，再重新開啟分享。'),true)
    }
    let mesh
    try { mesh = encodeMesh(preview) }
    catch (error) {
      return message(t(error instanceof RangeError ? '預覽網格超過 12 MiB，請簡化模型。' : '無法讀取預覽網格。'),true)
    }
    showLink()
    write(async () => {
      message(t('正在建立展示連結…'))
      const size = mesh.byteLength
      const {id} = await request('POST','',JSON.stringify({size,color:preview.color}),{'Content-Type':'application/json'})
      if (!validId(id)) throw Error('Invalid share ID')
      for (let offset=0; offset<size; offset+=chunkSize) {
        message(t('正在上傳預覽…')+' '+Math.floor(offset/size*100)+'%')
        const end = Math.min(offset+chunkSize,size)
        const result = await request('POST','/'+id,mesh.subarray(offset,end),{
          'Content-Type':'application/octet-stream','X-Offset':String(offset)
        })
        if (result.offset !== end || result.ready !== (end === size)) throw Error('Unconfirmed upload')
      }
      if (snapshot === confirmed) showLink(url(id))
      message(t('已建立展示連結。'))
    })
  }

  return {
    open(name, readPreview) {
      snapshot = name ? readPreview : null
      $('sharePart').textContent = name || t('目前零件')
      showLink()
      create.disabled = writing || !snapshot
      if (!writing) {
        message(snapshot ? '' : t('請先完成建模並確認預覽，再重新開啟分享。'))
        reload()
      }
    }
  }
}
