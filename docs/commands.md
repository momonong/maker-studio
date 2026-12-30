# 結構化建模介面 v1

本機 Agent 可執行 CLI 並讀 stdout 的 JSON。執行範例見 [controller.json](../examples/controller.json)，完整輸出見 [receipt.json](../evidence/agent/receipt.json)。已驗證由人提供命令直接執行，未接 Wisp、Muse、Dot 或任何推論服務。

* 在專案目錄以環境中的 Python 執行 `python -m studio catalog` 得設計名稱、參數、型別提示、單位、範圍與預設。4090 先查共用鎖與資源，再由 playbook-heavy 執行，指令見 README。
* `python -m studio run request.json new-directory`，將檔名改成 `-` 可從 stdin 送 JSON。輸出目錄必須不存在。stdout 和 receipt.json 內含 model、events、exports。失敗以非零碼退出，命令處理錯誤寫入 stderr。外層工具另有自身輸出，整合時要分開處理。程式不在幾何驗收前寫入目標目錄。磁碟 I/O 中斷可留下不完整檔，應查驗回條與檔案。
* 本機版啟動後可讀 `GET /catalog`，或以 application/json 呼叫 `POST /commands`。只接受 127.0.0.1 與實際監聽 port，限 64 KiB，單次無狀態。回應 model、events、files，files 依格式為 Base64，沒有要求匯出時仍回預覽 STL。僅供可信本機使用，沒有替其他使用者或雲端服務提供認證。請勿代理到外網。
* [HP 網站版](remote.md)載入同一份契約，預設由瀏覽器呼叫 Worker。選用 [CJScope](remote.md) 時由 /api/jobs 建立、查詢及取消工作，或使用 `python3 -m studio.agent --cjscope examples/controller.json maker-result`。本站的 POST /commands 已停用，同站已登入的請求回 405。原生 HTTP 介面只存在於本機開發伺服器。
* GUI 的「結構化指令」只貼 commands 陣列，不接受 export，執行結果可復原。也可把 CLI 輸出的 part.maker.json 直接開入 GUI。程式不執行使用者提供的 Python、JS 或 Shell。

## 直接呼叫 Core

兩個程序都只經 stdin、stdout 交換 JSON Lines，每行一個完整請求，每行回一個結果，按序執行。Python 以 `python -m maker_core` 啟動，Node 22 用 `node maker_core/cli.mjs`。參數 `--preview` 會在未要求匯出時補一份 STL。輸入為 UTF-8，每行上限 64 KiB，壓成單行後傳入。請檢查每筆回傳是否有 error，單筆遭拒後程序仍可繼續。不要傳入程式碼、路徑或登入資料。共用 4090 應先查資源，按工程指南逐個在保護器內執行。

```sh
mkdir -p .local
python3 -c "import json; print(json.dumps(json.load(open('examples/controller.json'))))" > .local/controller.jsonl
~/.local/bin/playbook-heavy run test -- env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python -m maker_core < .local/controller.jsonl > .local/native.jsonl
~/.local/bin/playbook-heavy run test -- node maker_core/cli.mjs < .local/controller.jsonl > .local/wasm.jsonl
```

應用內嵌時，Python 直接用 `from maker_core import execute`。JavaScript 在 Worker 以 `openWasm(contract)` 開啟，在網頁主執行緒以 `browserCore(contract)` 啟動專用 Worker。兩者皆呼叫 `await core.execute(request, preview)`。完整範例在 [GUI](../web/app.js)、[Worker](../maker_core/worker.js)、[Node](../maker_core/cli.mjs) 與[契約測試](../tests/test_core.py)。瀏覽器客戶端一次只收一筆，呼叫 `close()` 可中止當前工作，後續操作再建立 Worker。首輪限時 90 秒，其餘 30 秒。沒有遠端自動轉送或常駐儲存。

## 資料與交易

請求只含 model 與 commands。新件以 null 起始，第一條須 create。重開用完整 model 物件，命令可只送 validate。模型的 version 必須是整數 1、unit 為 mm，kind 為設計 ID，params 必須包括全部具名值，features 是依序套用的陣列。角度一律為度，vents 為整數，禁止非有限值。未知欄位會拒絕。長度採毫米，體積回傳 mm³，畫面顯示 cm³，size 按 X、Y、Z 回傳軸對齊外徑。底板中心為 (0,0,0)，正 Z 向上，正面在負 Y。

|op|附帶欄位|效果|
|---|---|---|
|create|kind|用 enclosure、phone、watch、box、cylinder 之一及預設值重建，清空附加特徵。|
|set|params 物件|局部合併具名尺寸後重建。彼此依賴的尺寸可同一條修改，避免無效中繼狀態。|
|feature|feature 物件|追加一個布林特徵，最多八個。|
|replace|index、feature|以零起算的附加特徵索引替換，不含範本固定的建模步驟。|
|remove|index|按同一索引刪除，後續特徵前移，依序重算。|
|validate|無|取得目前已重建的單實體、體積與外徑驗證結果。|
|export|format|step 或 stl，各最多一次，排在所有修改之後。|

每批 1 至 24 條。每個變更都檢查幾何，失敗整批不套用到 GUI。輸入模型同樣先驗證。事件記錄該步完成時的尺寸與體積，重送相同參數可能有相同結果。終端輸出目錄由呼叫者指定，指令裡不能指定任意路徑。

特徵範例如下，切除一個以原點為軸的直徑 12 mm 圓孔，起點在底面以下 1 mm，高 6 mm。

```json
{"op":"feature","feature":{"op":"cut","shape":"cylinder","at":[0,0,-1],"size":[12,6]}}
```

內層 op 為 add 或 cut，shape 為 cylinder（直徑、高）或 box（寬、深、高）。at 是工具底面中心的 XYZ，各分量介於 −300 至 300，尺寸 0.1 至 400。合併後必須為單一實體，切除不能切空或切分，無交集且未改變體積者會拒絕。特徵使用絕對座標，改外寬不會自動移到新邊界。舊設計若要改變孔位置須搭配 replace 或以新文件重建。

## 製造意義與界限

* 外殼為無蓋盒。內部淨寬深各扣兩倍壁厚。四個螺絲柱中心距外邊各 11 mm，直徑 9.6 mm，高出底板 15 mm，盲孔未攻牙。接頭開口高 10 mm，中心位於半高，另有直徑 4 mm 指示燈孔。兩側散熱槽數各為 vents。
* 手機架的槽寬指底板頂面 Z=7 的水平距離，背板後傾角由鉛直量起。需考慮手機殼、傾斜截面、充電頭尺寸、重心與止滑。手錶座的孔徑是充電盤直徑加兩倍單邊間隙，背部穿線孔直徑 16 mm。後傾角是生成參數，列印成品為固定角度，沒有活動鉸鏈。
* BRepCheck、單實體、正體積和外徑只驗證模型。沒有全面計算最薄壁、支撐、收縮、承載、耐熱、電氣安全或實機相容性。STL 本身不含單位，匯入切片軟體時按 mm 解讀。先核實設備和零件規格。
