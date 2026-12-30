// Each client owns one worker. Restart on timeout/trap, never upload on failure.
export function browserCore(contract) {
  let worker, active
  function stop() {
    worker?.terminate()
    worker = undefined
  }
  return {
    execute(request, preview=false) {
      if (active) return Promise.reject(Error('正在處理上一個模型'))
      return new Promise((resolve,reject) => {
        const first = !worker
        worker ??= new Worker(new URL('./worker.js',import.meta.url), {type:'module'})
        const finish = ({result,error,fatal}) => {
          clearTimeout(timer)
          active = null
          if (fatal) stop()
          if (error) reject(Error(error))
          else resolve(result)
        }
        const timer = setTimeout(() => finish({error:'建模逾時，請確認網路或簡化零件後重試',fatal:true}),first?90000:30000)
        active = finish
        worker.onmessage = ({data}) => finish(data)
        worker.onmessageerror = worker.onerror = () => finish({error:'無法載入本機建模引擎，請確認瀏覽器支援 WebAssembly',fatal:true})
        try { worker.postMessage({request,preview,contract:first?contract:undefined}) }
        catch (e) { finish({error:e.message,fatal:true}) }
      })
    },
    close() {
      active?.({error:'建模已取消'})
      stop()
    }
  }
}
