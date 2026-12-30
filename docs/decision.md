# ADR 001　第一階段建模與交換

> 初版架構決策。新版瀏覽器已改為 WebAssembly Worker，原生核心保留給 CLI 與本機程式。最新驗證、限制和對照數據請見 [Core v1](core.md)。

**決策採 build123d 0.15.0 表達設計、nanocct 8.0.2.2 連接 OCCT 8.0.2、Three.js r188 操作視圖。** 本機 CPython 3.12.3 提供相同命令處理器給 CLI 和只綁 loopback 的編輯器。瀏覽器無需雲端、帳號、外部腳本或編譯環境。Linux x86-64 是已驗證組合。決策日期 2026-12-29。[調查與原始碼](research.md) · [實際相依與授權](licenses.md) · [事前規約](protocol.md)

## 同題實驗

四個可運行原型，兩種幾何表示。三條 B-Rep 路線共享 OCCT 家族，不能當成三個獨立幾何核心投票。原生短路徑是 [nanocct](../bench/native.py)，高階 Python 比較在 [build123d 與 Manifold worker](../bench/worker.py)，純 JS 路徑是 [Replicad 1.2.2 + WASM 1.2.1](../bench/wasm.mjs)，網格另用 Manifold 4.0.0 與 trimesh 5.2.6。WASM 在 Node v22.22.2 單緒量測，瀏覽器實測的是最終產品。桌面 fork、渲染器、約束器和切片器依責任分流，見調查各表。

[輸入樹](../bench/cases.py) 先原形再改尺寸，每案三對，每路線 18 筆。相同建模順序、獨立真值和回讀驗收。Intel Core Ultra 9 285K、Ubuntu 24.04.5、核心 7.0.0-56、125 GiB，固定一個允許 CPU，依序執行。使用 playbook-heavy，正式輪峰溫 66°C。相同硬體下 [重播](../evidence/replay.json) 65°C。時間單位 ms，建模含變換、布林、強制求值與原生檢查，按 18 筆中位數。初始化是三個程序各載入依賴的中位，未含直譯器開機。常駐峰值取三個程序的最高 VmHWM。父程序的 STL 檢查及 WASM 交叉 STEP 回讀不計入 worker。包含 Python 記憶體配置或 WASM JIT 噪音。

|路線|初始化|手機架|外殼|手錶座|建模總中位|最高 MiB|STL 寫／讀|STEP 寫／讀|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|直接 OCCT|135.89|10.74|24.41|5.31|10.74|183.44|2.22 / 1.03|2.09 / 7.80|
|build123d|1593.90|18.78|34.45|8.08|18.78|379.25|3.42 / 0.97|3.13 / 9.52|
|Replicad|191.63|137.87|234.90|60.48|136.06|562.59|36.75 / 1.18|15.74 / 66.31|
|Manifold|635.60|0.27|17.02|1.52|1.52|96.33|0.24 / 1.13|不支援|

[正式逐筆資料](../evidence/benchmark.json) 含檔案大小、驗收量、相對體積誤差及各階段時間。重播四路建模中位依序為 11.07、18.82、135.16、1.51 ms，評分未變。表中數字僅適用於原型，產品外殼另有圓角及兩排透氣槽，還有 HTTP、渲染和輸入等待，不能當成產品端到端延遲。

* 正例 72/72 原生幾何與 STL 回讀達標。B-Rep 54/54 的 STEP 可讀，含孔件 STEP 均找到解析柱面，最差體積相對誤差 2.25×10⁻¹⁴ 以內、最大外徑誤差 2.28×10⁻¹³ mm 以內。Replicad 的 18 份 STEP 另用原生 reader 回讀。相同核心家族的結果無法證明其他商業 CAD 相容性。
* 網格原生最大相對誤差約 0.00344%，全組 STL 最大約 0.00512%，最大外徑差約 0.00000352 mm。離散策略不同。直接 OCCT 用絕對 0.03 mm / 0.12 rad，build123d STL 封裝用相對 0.001 / 0.12 rad，Replicad 傳 0.03 / 0.12，Manifold 固定 128 段。採一致誤差門檻，不視為相同三角面預算。局部孔公差須另外查核。
* [共同負例](../bench/negative.py) 直接送入兩個相離方塊的聯集和完全切空。共 8 筆均未通過，詳見[失敗輸出](../evidence/negative.json)。Replicad 的 BRepCheck 和 STEP 均可接受兩個各自有效的實體，直到檢查 STL 連通性才被擋。切空時只回報 WebAssembly.Exception。Manifold 空物體的包圍盒為負無限，無法取得可用 STL 外徑。直接路徑與 build123d 的共用檢核提早拒絕零個或多個實體。這是驗證機制差異，合法的組裝另需多實體契約。
* [早期失敗紀錄](../evidence/failures.md) 保留記憶體量測修訂與應用除錯。未跨多台、未做持續滿載、長期洩漏、拓撲壓測或機械裝配試驗。

## 計分及敏感度

按[五條件規約](protocol.md)各項 0 至 5 分，加權滿分 100。硬門檻先於總分。每個 Y 表示哪項成立可查[旗標](../evidence/score.json)與[評分程式](../bench/score.py)。文件能力評估和量測分開，允許依新證據推翻判斷。

|候選|幾何 20|參數 10|複雜 8|Agent 10|開發 9|部署 8|資源 10|製造 12|授權 8|成熟 5|合計|門檻|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
|直接 OCCT|5|4|4|5|4|4|5|4|4|4|88.0|過|
|build123d|5|5|5|5|4|4|3|5|4|5|91.0|過|
|Replicad|5|5|4|5|5|5|2|4|4|5|88.4|過|
|Manifold|3|4|3|5|4|4|4|2|5|5|74.2|缺 STEP|

1. 幾何、尺寸變更、時間和 RSS 由實測換算。Agent 五條都由各 worker 接受共同操作樹並回傳狀態證明，沒有測 LLM 理解力。開發、部署與授權依[原始碼表](research.md)及[套件明細](../evidence/dependencies.json)。開發依賴數採單一路線必要的語言套件，排除共同測試器，不將 wheel 內的原生元件假作不存在，另在授權表列出。
2. 原生有 TopExp、XDE 和拓撲 API，須自行串 Builder。build123d 有 [Sketch](https://github.com/build123d/build123d/blob/v0.15.0/src/build123d/objects_sketch.py)、[joints](https://github.com/build123d/build123d/blob/v0.15.0/src/build123d/joints.py)、[Mesher](https://github.com/build123d/build123d/blob/v0.15.0/src/build123d/mesher.py)。Replicad 可查面、草圖及 createAssembly，未核實同等關節約束。Manifold 的 [CrossSection](https://github.com/elalish/manifold/blob/v4.0.0/bindings/python/manifold3d.cpp) 與 compose 提供截面及組合，未給具名機械組立和 B-Rep 選擇器分。其 JS 移植另有套件，實測 Python + trimesh 此組不加瀏覽器分。
3. 成熟度依 [build123d](https://github.com/build123d/build123d/releases)、[Replicad](https://github.com/sgenoud/replicad)、[Manifold](https://github.com/elalish/manifold/releases) 既有介面歷史、文件範例及 CI 評估，兩年指產品級公開建模介面延續，不保證所有 API 向後相容。[nanocct](https://github.com/build123d/nanocct) 為新綁定，直接使用者承擔版本變更。分數不採星數。相依版本與社群如有變化應重新檢查。
4. 前三名差距小，權重具決策性。把製造的 6 點改配給資源，直接 OCCT 對 build123d 的相對優勢增加 3.6 分，排序反轉。此階段優先可維護的零件特徵及製造擴充，接受約 1.6 秒框架初始化和較大的相依樹。若硬需求改為純瀏覽器計算，應重新實測 Replicad 的 Worker、實際瀏覽器記憶體及 WASM 再散布。

## 實作邊界與替換代價

專案 JSON → 共用命令與尺寸檢查 → build123d 模板與布林 → OCCT 單實體與量測 → STEP 或 STL。Three.js 只接收顯示網格和外徑。參數與附加特徵為可編輯資料，STEP 是實體快照，STL 是三角化快照。原生結構、Python 物件與面索引都不寫入專案。

|替換|成本判斷|須保留或重驗|
|---|---|---|
|Three.js → Babylon|低至中|只改 view、輸入和顯示工具，保留 JSON 與核心，重驗座標、光照、尺寸、觸控。|
|build123d → 直接 nanocct|中|重寫 parts 和附加布林，保留核心交換、CLI 和瀏覽器。已有原型，但圓角與孔柱定位需補齊。|
|改由 Replicad Worker 計算|中至高|重作特徵及檢查、取消與物件釋放、下載及 CLI 路徑，重驗 WASM 授權和跨環境重建。|
|換核心或改完整 FreeCAD 文件|高|容差、拓撲、裝配及交易模型不同，須用規約和實物重新驗收。網格可作旁路，不可逆升級成保有設計歷史的解析實體。|

本機程序序列化核心呼叫，限制請求、模型版本、欄位、命令數、工具大小及特徵數。單人本機用途，沒有多租戶隔離、排程、身分或遠端網路邊界。GUI 預覽再生成只在有效結果時更新。產品用原生序列式 STL 寫出，避免預設平行離散。STEP 逐步查核 Transfer 和 Write。
