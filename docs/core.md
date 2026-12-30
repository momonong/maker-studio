# Maker Studio Core v1 · 2026-12-29

> 這是 2026-12-29 初次概念驗證的紀錄。2026-12-30 已完成[完整 Core 測試與選用 CJScope 上線](remote.md)。下列一次性測試和限制保留供追溯。

**日常建模已移到瀏覽器。HP 供應網站與驗證登入。CJScope 適合先試單工作、可排隊的短任務。** 這次沒有讓 CJScope 對外提供服務，也沒有把使用者設計送到其他裝置。一般使用者只需打開 [Maker Studio](https://maker.momonong.me/)，在右側「實體資訊」確認運算位置是本機瀏覽器。

## 運算邊界

|使用情境|執行位置與程式|傳送的內容|
|---|---|---|
|開啟網站|HP [登入與靜態站](../studio/hosted.py)，瀏覽器 [載入資源](../web/app.js)|同站網站資產、零件參數表、WASM。原始 WASM 22,942,327 bytes，預先 gzip 後 7,221,408 bytes。授權與原始碼另按需下載。|
|編輯、開啟舊專案、驗證、下載|瀏覽器 [Worker](../maker_core/worker.js) 和 [Replicad 幾何層](../maker_core/geometry.js) 使用 OCCT 8.0.1，Three.js 在主執行緒顯示|只在頁面和 Worker 間交換 JSON。沒有自動上傳、遠端切換或推論。斷線時能繼續目前分頁，重新載入、重啟 Worker 仍可能需要網路。|
|CLI、AI 工具、無畫面的電腦|[原生 Python](../maker_core/model.py) 使用 build123d 0.15.0 和 nanocct 8.0.2.2，或 [Node 載入 WASM](../maker_core/cli.mjs)|命令和回條可走 stdin/stdout 的 JSON Lines。呼叫者保存模型、限制資源並決定何處執行。無需 HP 或瀏覽器。|
|遠端評測|CJScope 一次性的使用者層程序，經現有 SSH 往返|獨立合成板的孔數與結果。沒有常駐程序、HTTP 路由、對外埠或 Agent 註冊。|

[操作介面](commands.md) 中的 `execute(request, preview)` 使用同一份 [contract.json](../maker_core/contract.json)。共享版本、單位、欄位、格式、參數、範圍和上限。兩邊各自實作交易及幾何，沒有要求瀏覽器執行 Python。命令只允許 create、set、feature、replace、remove、validate、export。每次以完整模型重建，再逐一驗證變更。幾何差異以數值與回讀比較，不能要求 STEP 時戳或三角面排列完全相同。

原生程式只需 maker_core 的 Python 檔與 contract.json 及鎖定的套件，沒有 GUI、HTTP、Waitress、遠端帳戶依賴。舊的 studio.model、studio.kernel 和 studio.parts 留相容匯入。瀏覽器載入固定版本的兩個 npm 發行包，使用相對路徑，沒有 CDN。未來增加特徵需同步兩個幾何實作與跨引擎測試。兩個引擎的 OCCT 小版本不同，WASM 的 compound 檢查使用 NbChildren、TopExp_Explorer，未測任意巢狀空集合或外部 CAD 匯入。

## 同一份模型的驗證

* [測試](../tests/test_core.py) 將相同資料送進兩個真實程序。8 筆成功交易涵蓋五種設計、建立、改尺寸、布林新增／替換／移除、舊檔和預覽。另有 20 筆錯誤輸入，含超長資料、重複匯出、未知操作、無效果、分裂與切空，兩邊都拒絕，下一筆正常。合併原有幾何與主機檢查，共 15 項測試通過。
* [逐筆證據](../evidence/core/parity.json) 中的 7 組 WASM 雙格式匯出經原生 STEP 讀取和 Trimesh 獨立回讀，尺寸最大誤差分別低於 0.000001 mm、0.01075 mm，體積相對差分別低於 0.000001%、0.060%。另一筆驗證預覽與復原體積。沒有以這些結果推定實際成品公差。
* [正式站瀏覽器](../evidence/core/hp-browser.json) 本輪初次顯示約 9.56 秒。離線改寬 108 → 120 mm 約 812 ms，包含 320 ms 輸入等候。重載後離線重開和下載，另以 [controller.json](../examples/controller.json) 建立 120 × 72 × 36 mm 外殼並切孔。[四份成品回讀](../evidence/core/hp-readback.json) 的尺寸誤差均為 0 mm。公網實測只有單一網路、單一電腦，首載會隨下載速度和快取狀態改變。
* [本機瀏覽器](../evidence/core/browser.json) 鎖定 Chromium 151，SwiftShader 軟體繪圖，完整載入後模擬離線，五種設計、視圖、復原重做、兩種匯出及三種畫面寬度通過。[桌面](../evidence/core/hp-studio.png) · [平板寬度](../evidence/core/studio-768.png) · [窄版](../evidence/core/studio-390.png)。未測實體低階手機、Safari 或 Firefox。

### 客戶端負擔

[同機量測](../evidence/core/cost.json) 在 Ubuntu 4090 桌機用 playbook-heavy 固定兩個可用 CPU，限制數值庫執行緒，兩程序循序執行。建立 108 mm 預設外殼，然後 109 至 120 mm 每次加 1 mm。計時包含啟動或重建、檢查、預覽 STL、Base64 和本機管線，終點為收到完整行。峰值為 Linux VmHWM。Node 數據只能估算引擎負擔，瀏覽器還需頁面、WebGL 和繪圖資源。

|引擎|第一筆含程序啟動|12 次改寬中位數|程序峰值|
|---|---:|---:|---:|
|原生 CPython 3.12.3|1,844 ms|378 ms|344.4 MiB|
|Node 22.22.2 單執行緒 WASM|654 ms|465 ms|313.1 MiB|

原生啟動後樣本較快，WASM 能在同一分頁免網路重建。實體低階裝置需再測持續編輯、記憶體回收與背景分頁。Worker 保持畫面執行緒可用，仍會消耗裝置 CPU、電力與記憶體。模型規劃或語言模型推論可以獨立執行，無需每個人安裝大型模型。

## CJScope 的判斷

**可作小型零件的遠端備援候選。** 建議未來從單一預熱程序、一次一件、有限佇列、可取消及逐筆逾時開始，主動選擇才傳輸。批次出圖、AI 多步修改或弱裝置主動請求較適合。拖曳和旋轉仍在本機。沒有足夠證據支持共用主機承擔大型組裝、多人同時運算、自然語言推論或長時間滿載。

* Ubuntu 26.04.1 x86-64、i7-7700、8 邏輯 CPU、15,358 MiB 記憶體，初次可用 13,231 MiB，CPU 42°C。共用服務仍在運行。桌機和 CJScope 的時間不可直接當成相同工作量排名。
* 自動審查擋下 239 MiB 既有執行包的傳送，原因是可能含內部原始碼。沒有傳送該包或 Maker Studio 應用。改由 CJScope 自行取得公開 CPython 3.12.16、uv 0.14.0、build123d 0.15.0、nanocct 8.0.2.2、NumPy 2.4.4 等 50 個 wheel，並從 Ubuntu 下載 libgl1、libglx0、libglvnd0 1.7.0-3 解到私人測試目錄，未安裝系統套件。初次 uv 合併互斥的兩個選項被拒，改用 only-binary 後完成。
* [合成基準](../bench/cj_synthetic.py) 只依賴公開套件。每塊板高 7、深 60 mm，依列數改寬，每列四個 Ø6 mm 通孔。檢查單實體、解析體積、STEP 匯出與回讀、STL 長度和面數。systemd 使用者層暫態程序，CPUQuota 70% 單核、MemoryMax 850 MiB、MemorySwapMax 0、TasksMax 24、Nice 15、180 秒硬上限。OCCT、OpenBLAS、MKL、OMP 限單緒。開始時最高溫須低於 65°C、load1 低於 4，取樣達 78°C 或感測失效立即退出。
* [首批](../evidence/core/cj-first.json) 7 件、峰溫 56°C，退出時 nanobind 報告殘留參照。[複測](../evidence/core/cj-repeat.json) 由主程式等待監測執行緒結束並釋放暫存物件後未再出現，無法據此判定根因。4、16 孔暖身後，32 孔連跑 12 次中位 546 ms，最後 10 次 RSS 約 378.4 MiB，峰溫 58°C，無 OOM。記憶體包含共享映射，與 cgroup 計費不同。這是短測，無法排除長時洩漏。
* [實際 SSH 往返](../evidence/core/cj-stream.json) 一次建立連線與程序，約 5.06 秒就緒，其中 Python 程序內載入約 4.72 秒。用同一連線依序送出四行孔數，回應含兩份 Base64 成品。4 孔 91 ms、16 孔 268 ms、兩次 32 孔 593 和 608 ms。32 孔單筆約 1.09 MB。收件端再以獨立讀取器校驗 8 個檔案，全部有效、外徑吻合。往返含序列化、區網與接收解析，未含額外的本機幾何校驗。
* 評測前後 ArchDuel、Projects 和 LaTeX server 的 PID 與重啟數一致，監聽埠數為 7，未新增服務。沒有測 HP 到 CJScope 的公網代理、佇列、登入授權或實際 Core 原始碼。要轉為常駐節點，仍須驗證完整 Core、超時回收、權限隔離、使用者明確同意上傳、刪除時限與共用服務延遲。

### 重現方式

在專案根目錄依 [安裝](../README.md) 準備含 bench 的環境。共用 4090 先檢查服務、溫度、負載和保護器狀態，以下指令逐一於前景執行。測試程序的 CLI 使用實際 stdin/stdout，資料不送到 HP。瀏覽器依[驗證說明](verification.md)指定 Chromium。已部署站驗收另需主機與登入授權。

```sh
~/.local/bin/playbook-heavy status
~/.local/bin/playbook-heavy run test -- taskset -c 0,2 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 .venv/bin/python -m unittest discover -s tests -v
~/.local/bin/playbook-heavy run test -- taskset -c 0,2 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 .venv/bin/python -m bench.core_cost
~/.local/bin/playbook-heavy run browser -- taskset -c 0,2 node tests/browser.mjs
```

CJScope 基準僅適用於已授權、符合上述限制和感測條件的 Linux cgroup v2 環境。用 systemd-run --user --pipe --wait --collect 給予上述屬性，指定私人工作目錄、解壓的 GL 函式庫與 wheel 搜尋路徑，在受限程序內執行獨立腳本。預設輸出暖身加 12 次結果。加上 `--stream` 後等待 ready，依次輸入四行含單一 holes 鍵的 JSON 物件，值依序 4、16、32、32。每次送出前啟動計時，收到完整 JSON 回條並解析後停止。測試程式沒有網路監聽或常駐模式。

### 執行紀錄與保留項目

本次用既有 feat/parametric-studio 工作樹，保留原先尚未提交的變更。沒有建立提交、合併或推送。因專案的程式大多尚未追蹤，以[本輪程式雜湊](../evidence/core/files.json) 保留當時驗證基準。已逐一核對前端下載包內 23 個白名單資產與實際封裝內容，預壓縮前後使用相同 WASM。未從零編譯第三方工具鏈。桌機所有重型工作使用 playbook-heavy 逐項執行，本階段觀察峰值 71°C，未出現保護停測。檢查時保護器已閒置，測試埠未監聽。
