// Loaded only after explicit consent. No redirects, retrying POST or implicit fallback.
export function remoteCore(onProgress = () => {}) {
  let current
  const jobs = '/api/jobs'
  async function exchange(method, path, signal, body) {
    const response = await fetch(path, {
      method, body, signal, mode:'same-origin', credentials:'same-origin', redirect:'error',
      cache:'no-store', referrerPolicy:'same-origin',
      headers:{'X-Maker-Compute':'cjscope','Content-Type':'application/json'}
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw Error(data?.error || 'CJScope HTTP ' + response.status)
    if (!data) throw Error('無法讀取 CJScope 的回應')
    return {status:response.status,data}
  }
  return {
    async execute(request, preview=false) {
      if (current) throw Error('正在處理上一個模型')
      const body = JSON.stringify(request)
      if (new TextEncoder().encode(body).length > 65536) throw Error('指令須在 64 KiB 內')
      const job = current = {cancelled:false, controller:new AbortController()}
      const timer = setTimeout(() => job.controller.abort(),150000)
      const signal = job.controller.signal
      let path
      try {
        // Even if cancelled during POST, collect its ID so DELETE can reach the queue.
        let {status,data} = await exchange('POST',jobs,AbortSignal.timeout(15000),body)
        const id = data.id
        if (status !== 202 || typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id))
          throw Error('CJScope 未回傳工作編號')
        path = jobs+'/'+id
        while (status === 202) {
          if (data.id !== id || !['queued','running'].includes(data.state)) throw Error('工作狀態異常')
          signal.throwIfAborted()
          onProgress(data)
          await new Promise(resolve => setTimeout(resolve,data.position ? 900 : 400))
          signal.throwIfAborted()
          const next = await exchange('GET',path,signal)
          status = next.status
          data = next.data
        }
        signal.throwIfAborted()
        if (status !== 200 || !data.model || !data.files || !Array.isArray(data.events))
          throw Error('運算結果不完整')
        path = null
        if (!preview && !request.commands.some(c=>c.op==='export' && c.format==='stl'))
          delete data.files.stl
        return data
      } catch (err) {
        if (job.cancelled) throw Error('已取消建模')
        if (signal.aborted || err.name === 'TimeoutError') throw Error('CJScope 連線逾時')
        if (err.name === 'TypeError') throw Error('CJScope 連線中斷，請重試或切回本機')
        throw err
      } finally {
        clearTimeout(timer)
        if (path) await exchange('DELETE',path,AbortSignal.timeout(4000)).catch(()=>{})
        current = null
      }
    },
    close() {
      if (current) {
        current.cancelled = true
        current.controller.abort()
      }
    }
  }
}
