// The model, command contract and validation messages stay in their native form.
// Only display text changes. Switching language never reloads the CAD worker.
const preference = 'maker.language'
export let language = 'zh-Hant'
try {
  if (localStorage.getItem(preference) === 'en') language = 'en'
} catch { /* Storage can be disabled. Keep the locale in this tab. */ }

const english = {
  '零件與特徵':'Parts and features', '零件編輯器':'Part editor',
  '復原 (Ctrl Z)':'Undo (Ctrl Z)', '重做 (Ctrl Shift Z)':'Redo (Ctrl Shift Z)',
  '開啟專案':'Open project', '開啟':'Open', '儲存專案 (Ctrl S)':'Save project (Ctrl S)', '儲存':'Save',
  '匯出模型':'Export model', '匯出':'Export', '精確實體':'Exact solid', '列印網格':'Print mesh',
  '已儲存':'Saved', '尚未儲存':'Unsaved', '已下載':'Downloaded',
  '展示與分享':'Show & Share',
  '建立連結時，只上傳移除實際尺寸的預覽網格與顏色，不含 CAD 原檔或參數。任何持有連結的人都能免登入查看、複製形狀、改色及轉分享。後續編輯不會更新此連結。':
    'Creating a link uploads only the preview mesh without its real-world scale and the display color. CAD files and parameters stay private. Anyone with the link can view and copy the shape, recolor it and share it without signing in. Later edits stay separate.',
  '這是本機網址，連結僅能在這台裝置上開啟。':'This local link only works on this device.',
  '目前零件':'Current part', '建立展示連結':'Create showcase link', '展示連結':'Showcase link',
  '複製連結':'Copy link', '開啟展示':'Open showcase', '已建立的連結':'Your links',
  '重新整理':'Refresh', '公開範例':'Public examples', '複製':'Copy', '撤銷':'Revoke',
  '已複製展示連結。':'Showcase link copied.', '請手動複製選取的連結。':'Copy the selected link manually.',
  '撤銷此展示連結？所有使用這個連結的配色都將失效，已複製的內容仍會保留。':
    'Revoke this link? All color variations using it will stop working. Existing copies will remain.',
  '正在撤銷…':'Revoking…', '已撤銷連結。':'Link revoked.', '正在讀取連結…':'Loading links…',
  '尚未建立展示連結。':'No links yet.', '無法讀取連結，請重新整理清單。':'Could not load links. Refresh the list.',
  '預覽網格超過上限。':'Preview mesh exceeds the size limit.',
  '分享空間已滿，請撤銷不用的連結或稍後再試。':'Storage is full. Revoke unused links or try again later.',
  '無法確認操作結果，請先核對連結清單。':'Could not confirm the result. Check the list before trying again.',
  '請先完成建模並確認預覽，再重新開啟分享。':'Finish the build and check the preview, then reopen Show & Share.',
  '預覽網格超過 12 MiB，請簡化模型。':'Preview mesh exceeds 12 MiB. Simplify the model.',
  '無法讀取預覽網格。':'Could not read the preview mesh.', '正在建立展示連結…':'Creating showcase link…',
  '正在上傳預覽…':'Uploading preview…', '已建立展示連結。':'Showcase link created.',
  '載入公開範例…':'Loading public examples…',
  '目前無法載入展示，請稍後再試。':'Could not load the examples. Please try again later.',
  '零件範本':'Part templates', '基本實體':'Primitives', '建模特徵':'Features', '新增特徵':'Add feature',
  '結構化指令':'Commands', '標準視角':'Standard views', '立體視圖':'3D view',
  '俯視圖':'Top', '前視圖':'Front', '右視圖':'Right', '自由視圖':'Free view',
  '座標軸':'Axes', '置中縮放 (F)':'Fit to view (F)', '縮小':'Zoom out', '放大':'Zoom in',
  '格線':'Grid', '顯示外徑':'Show dimensions', '線框顯示':'Wireframe',
  '設計參數':'Parameters', '重設此零件':'Reset part', '重設':'Reset', '顯示顏色':'Display color',
  '深海藍':'Ocean blue', '霧銀':'Silver', '石墨':'Graphite', '赭黃':'Ochre', '松綠':'Pine', '磚紅':'Brick red',
  '實體資訊':'Solid properties', '檢查中':'Checking', '有效實體':'Valid solid',
  '尺寸':'Dimensions', '體積':'Volume', '運算位置':'Compute location', '預覽三角面':'Mesh triangles',
  'OCCT 授權':'OCCT license', 'Open CASCADE Technology 授權與原始碼':'Open CASCADE Technology license and source',
  '拖曳旋轉　右鍵平移　滾輪縮放':'Drag to orbit · Right-drag to pan · Scroll to zoom',
  '10 mm 格線':'10 mm grid', '格線已關閉':'Grid off',
  '切換運算位置':'Switch compute location', '本機運算':'Local', '本機瀏覽器':'Browser', 'CJScope（經 HP）':'CJScope via HP',
  '本機使用 WebAssembly 在瀏覽器建模。建立展示連結時才會上傳預覽網格與顏色。':
    'Local mode uses WebAssembly in your browser. A preview mesh and color are uploaded only when you create a showcase link.',
  '若裝置效能有限，可改用 CJScope。選擇後，':'For less powerful devices, you can use CJScope. This sends ',
  '目前模型與後續指令會經由 HP 傳送至 CJScope':'your current model and subsequent commands to CJScope via HP',
  '，直到切回本機或離開此頁。':' until you switch back to local mode or leave this page.',
  '使用本機':'Use local', '同意使用 CJScope':'Agree and use CJScope', '取消運算':'Cancel job', '關閉':'Close',
  '實體特徵':'Solid feature', '運算':'Operation', '合併':'Union', '切除':'Cut', '形狀':'Shape',
  '底面中心座標（mm）':'Base center (mm)', '尺寸（mm）':'Dimensions (mm)', '寬':'Width', '深':'Depth', '高':'Height', '直徑':'Diameter',
  '以原始底板中心為原點，沿 Z 正方向拉伸。':'The origin is the center of the original base. Extrusion follows the positive Z axis.',
  '移除特徵':'Remove feature', '套用特徵':'Apply feature', '執行指令':'Run commands',
  '依序套用到目前零件。可使用 create、set、feature、replace、remove 與 validate。匯出請用工具列或 CLI。':
    'Apply commands in order to the current part. Use create, set, feature, replace, remove or validate. Export from the toolbar or CLI.',
  'JSON 指令陣列':'JSON command array', 'JSON 格式錯誤':'Invalid JSON',

  '。未套用變更。':'. No changes were applied.', '。保留上次有效模型。':'. Keeping the last valid model.',
  '無法開啟專案。':'Could not open the project. ', '正在匯出 ':'Exporting ',
  '無法啟動工作區。請確認 WebGL 2 與 WebAssembly。':'Could not start the workspace. Check WebGL 2 and WebAssembly support. ',

  // Core v1 catalog
  '控制器外殼':'Controller enclosure', '外寬':'Outer width', '深度':'Depth', '高度':'Height', '壁厚':'Wall thickness',
  '外圓角':'Outer radius', '螺絲孔徑':'Screw hole Ø', '接頭開口寬':'Port width', '散熱槽數':'Vent count', '個':'pcs',
  '圓角盒殼':'Rounded shell', '螺絲柱 × 4':'Screw posts × 4', '接頭與指示燈':'Port and indicator', '側面散熱槽':'Side vents',
  '手機支架':'Phone stand', '支架寬':'Stand width', '背板長':'Back length', '後傾角':'Tilt angle',
  '手機槽寬':'Slot width', '充電線槽寬':'Cable slot width', '圓角底板':'Rounded base', '傾斜背板':'Angled back',
  '前擋片':'Front lip', '充電線槽':'Cable slot', '手錶充電座':'Watch dock', '底座寬':'Base width',
  '充電盤直徑':'Charger Ø', '單邊間隙':'Side clearance', '嵌入深度':'Recess depth', '底座':'Base',
  '斜面支撐':'Angled support', '充電盤沉孔':'Charger recess', '背面穿線孔':'Rear cable hole',
  '長方體':'Box', '寬度':'Width', '圓角半徑':'Fillet radius', '矩形拉伸':'Rectangle extrusion',
  '圓柱體':'Cylinder', '外徑':'Outer diameter', '中心孔徑':'Bore diameter', '圓形拉伸':'Circle extrusion', '中心通孔':'Through bore',

  // Status and error text shared by the local and remote engines
  '載入幾何核心…':'Loading geometry kernel…', '無法載入工具圖示':'Could not load toolbar icons',
  '無法讀取零件規格':'Could not read the part catalog', '請選擇運算位置':'Choose where to compute',
  '尺寸尚未更新，請在欄位按 Enter 套用。':'Dimensions have not been applied. Press Enter in the field to apply them.',
  '連線至 CJScope…':'Connecting to CJScope…', '正在重新建模…':'Rebuilding…', '載入本機建模引擎…':'Loading local engine…',
  '尺寸待更新':'Dimensions pending', '專案檔太大':'Project file too large', '請提供不含 export 的指令陣列':'Enter a command array without export.',
  '正在送往 CJScope…':'Sending to CJScope…', 'CJScope 運算中…':'Computing on CJScope…',
  '正在處理上一個模型':'The previous model is still processing', '建模已取消':'Modeling canceled', '已取消建模':'Modeling canceled',
  '建模逾時，請確認網路或簡化零件後重試':'Modeling timed out. Check the connection or simplify the part and retry',
  '無法載入本機建模引擎，請確認瀏覽器支援 WebAssembly':'Could not load the local engine. Check browser support for WebAssembly',
  '幾何運算失敗，請檢查尺寸與交集':'Geometry failed. Check dimensions and intersections',
  '結果含多個實體或游離幾何，請檢查交集':'Multiple solids or disconnected geometry. Check intersections',
  '無效的邊界表示實體':'Invalid boundary representation', '空的幾何集合':'Empty geometry',
  '結果不是實體':'The result is not a solid', '實體尺寸或體積無效':'Invalid solid dimensions or volume',
  '圓角須為 0 或至少 0.1 mm，並保留至少 0.1 mm 直邊':'Use a radius of 0 or at least 0.1 mm and leave at least 0.1 mm of straight edge',
  '外圓角須比壁厚至少大 0.5 mm':'The outer radius must exceed the wall thickness by at least 0.5 mm',
  '接頭開口寬度須比外寬至少小 40 mm':'The port must be at least 40 mm narrower than the enclosure',
  '散熱槽超出直壁，請減少槽數或增加深度':'Vents exceed the straight wall. Reduce the vent count or increase the depth',
  '底座太窄，充電盤兩側須保留支撐':'Widen the base to support both sides of the charger',
  '中心孔須為 0 或至少 0.1 mm，並保留至少 0.1 mm 壁厚':'Use a bore of 0 or at least 0.1 mm and leave at least 0.1 mm of wall',
  '特徵沒有改變實體，請檢查位置及尺寸':'The feature did not change the solid. Check its position and dimensions',
  '請指定有效的匯出格式':'Select a valid export format', '匯出暫存檔已存在':'The temporary export file already exists',
  '匯出內容為空':'Export is empty', '未知的零件類型':'Unknown part type', '只接受第 1 版毫米專案':'Only version 1 projects in millimeters are supported',
  '槽數須為整數':'Vent count must be an integer', '每份設計最多八個附加特徵':'A design supports up to eight additional features',
  '特徵類型無效':'Invalid feature type', '位置或尺寸欄位數量錯誤':'Wrong number of position or size values',
  '位置':'Position', '工具尺寸':'Tool size', '請先建立零件':'Create a part first', '缺少參數':'Missing parameters',
  '特徵索引無效':'Invalid feature index', '未知指令':'Unknown command', '指令須在 64 KiB 內':'Commands must fit within 64 KiB',
  '須提供 1 至 24 條指令':'Provide 1–24 commands', '指令須為物件':'Each command must be an object', '尚無零件':'No part yet',
  '請指定有效且不重複的匯出格式':'Choose a valid format only once', '匯出後不能再修改，請分批執行':'Use a new command batch to make changes after export',
  '無法讀取 CJScope 的回應':'Could not read the response from CJScope', 'CJScope 未回傳工作編號':'CJScope did not return a job ID',
  '工作狀態異常':'Invalid job status', '運算結果不完整':'Incomplete result', 'CJScope 連線逾時':'CJScope connection timed out',
  'CJScope 連線中斷，請重試或切回本機':'Lost connection to CJScope. Retry or switch to local mode',
  '工作已取消':'Job canceled', 'CJScope 建模逾時，請簡化零件':'CJScope timed out. Simplify the part',
  'CJScope 正在降溫，請稍後再試':'CJScope is cooling down. Try again later', '運算結果超過限制':'Result exceeds the size limit',
  'CJScope 工作程序中止，請稍後再試':'CJScope worker stopped. Try again later', '無效的建模請求':'Invalid modeling request',
  'CJScope 暫時無法運算，請稍後再試':'CJScope is unavailable. Try again later', 'CJScope 佇列已滿，請稍後再試':'CJScope queue is full. Try again later',
  '工作不存在、已過期或已取回':'Job not found, expired or already retrieved', 'CJScope 負載或溫度超限，工作已停止':'Job stopped. CJScope exceeded its load or temperature limit',
  '運算中止':'Computation stopped', '轉送忙碌，請稍後再試':'Gateway busy. Try again later',
  '無法連線至 CJScope，請稍後重試或切回本機':'Could not reach CJScope. Try again later or switch to local mode',
  'CJScope 回應不完整':'Incomplete response from CJScope', '需要登入':'Sign in required', '來源不符':'Origin mismatch',
  '請先選擇 CJScope':'Select CJScope first', '只接受 JSON':'Only JSON is supported', '請求不完整':'Incomplete request', '不支援此操作':'Unsupported operation'
}

export function t(source) {
  if (language !== 'en') return source
  if (Object.hasOwn(english,source)) return english[source]
  if (source.startsWith('欄位須為 ')) return 'Required fields: '+source.slice(5)
  let match = source.match(/^(.+) 須介於 (.+) 和 (.+) 之間$/)
  if (match) return t(match[1])+' must be between '+match[2]+' and '+match[3]
  match = source.match(/^(.+) 須在 (.+) 內$/)
  if (match) return t(match[1])+' must be within '+match[2].replace('個','pcs')
  return source
}

// Bind only initial, trusted UI copy. The editor owns its later, stateful messages.
export function bindLanguage(button, update) {
  const copy = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const source = node.data
    const key = source.trim()
    if (Object.hasOwn(english,key)) copy.push(() => { node.data = source.replace(key,t(key)) })
  }
  for (const element of document.querySelectorAll('[title],[aria-label]')) {
    for (const attr of ['title','aria-label']) {
      const key = element.getAttribute(attr)
      if (Object.hasOwn(english,key)) copy.push(() => element.setAttribute(attr,t(key)))
    }
  }
  function render() {
    document.documentElement.lang = language
    button.lang = language === 'en' ? 'zh-Hant' : 'en'
    button.title = language === 'en' ? '切換為繁體中文' : 'Switch to English'
    button.setAttribute('aria-label',button.title)
    button.querySelector('span').textContent = language === 'en' ? '繁中' : 'EN'
    for (const apply of copy) apply()
    update()
  }
  button.onclick = () => {
    language = language === 'en' ? 'zh-Hant' : 'en'
    try { localStorage.setItem(preference,language) } catch { /* Tab-only preference. */ }
    render()
  }
  render()
}
