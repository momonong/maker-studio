# Maker Studio 的選用運算節點

2026-12-30（台灣時間）已在[正式站](https://maker.momonong.me/)驗證兩條路徑。**一般開啟使用本機 WebAssembly。只有選擇 CJScope 才送出目前模型與後續操作。** HP 做登入、資產和受限轉送，沒有載入 CAD。沒有啟用付費推論或使用 4090 當服務。

0.3.0 另提供[展示快照](sharing.md)。選擇本機運算時，主動按「建立展示連結」仍會上傳去除絕對比例的預覽與顏色。

## 首次登入

本機編輯器可直接使用。自架網站須由管理者在主機的私人終端執行[首次設定程式](../studio/enroll.py)，使用單次開放的本機設定介面。已配置管理腳本的工作站可沿用本機的 `./setup-account.sh`。主機專用腳本及憑證不隨原始碼提供。

公開版的[網站入口](../studio/hosted.py)以獲准設定帳號的系統使用者名稱核對初始密碼，並以該名稱連接遠端節點。此設定假定註冊操作員、初始帳號和節點的受限登入名稱相同，部署前須核對。完成設定後，網站使用者名稱可以不同。

按 Enter 沿用預設名稱，或另填 1 到 64 個英數字及 _ @ . + -。新密碼至少 15 字，最多 512 個 UTF-8 位元組，輸入兩次，不會回顯。請使用專屬密碼並保存於自己的密碼管理器。看到「設定完成」後，關閉先前私人視窗，再開新的私人視窗登入。輸入前若看到 SSH 主機驗證失敗，先核對既有主機別名與主機公鑰。不要把密碼放進參數、指令、聊天或專案。

* 只設定一個 Maker Studio 帳號，與 HP SSH、系統登入及其他網站分開。完成後原始隨機密碼失效，重跑不能覆寫。腳本不需要 sudo 或 Doppler。沒有公開註冊、改密碼或重設端點。若傳輸中斷，先檢查新帳密能否登入。遺失密碼需要另行授權復原，請勿刪除帳號目錄或回退到舊認證。
* [HP 登入](../studio/account.py)經 UNIX SOCK_SEQPACKET 檢查設定者的核心 UID，僅允許指定的 HP 管理使用者。首次設定以私有狀態目錄中的一次性檔案發布，殘缺狀態不會退回原密碼。驗證採隨機鹽與 scrypt，N 為 131072，r 為 8，p 為 1，參考 [OWASP 密碼儲存指南](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)。冷驗證串行，成功標記僅存在程序記憶體 300 秒。單一帳號 30 秒內五次計算失敗會暫停新的冷驗證，已快取登入仍能使用。此限制可能造成暫時無法登入。
* 瀏覽器使用 HTTPS Basic。使用同一組帳密的程式與使用者權限相同，沒有多租戶隔離或個別 Agent 金鑰。首次設定只在測試環境走完整輸入。正式站只確認 READY、提示和中途取消，保留給使用者本人。

## 瀏覽器與 Agent

左上「本機運算」可開啟[選擇視窗](../evidence/remote/location.png)。改選 CJScope 前先確認資料傳送範圍。低階裝置可收藏[啟動時先選運算位置](https://maker.momonong.me/?compute=cjscope)，選擇 CJScope 即可略過 WASM 載入。畫面顯示仍需要 WebGL 2，瀏覽器仍需處理網格、互動與檔案下載。未測實體低階裝置。從遠端切回本機會載入 Worker 並重新驗證，保留編輯歷史。頁面重開不記住遠端同意。離線、排隊過久或服務失聯時不會自動切換引擎。儲存請下載 .maker.json。

[Agent 用戶端](../studio/agent.py)只需 Python 標準庫，從專案根目錄執行。請選一個尚不存在的輸出目錄，依提示輸入網站帳密。此操作會將例子的模型和指令送往正式服務。

```sh
python3 -m studio.agent --cjscope examples/controller.json maker-result
```

輸出包含 part.maker.json、part.step、part.stl 和 receipt.json。非互動工具可從自己的秘密管理機制呼叫 `execute_cjscope(request, username=..., password=...)`，或指定 `--credentials-file`，只接受本人持有的 POSIX 0600 一般 JSON 檔，欄位為 username 和 password，留在 Git 以外。不要把帳密交給語言模型。此介面尚未接到 Wisp、Muse 或 Dot 的正式工具清單。

|同源操作|行為|
|---|---|
|POST /api/jobs|登入後送 application/json 的 model、commands。202 回傳 id、state 和 position（前方件數）。不自動重送。|
|GET /api/jobs/{id}|202 繼續等待。200 一次取回可用的 model、events、files，沒有要求匯出時包含預覽 STL。結果已取走、逾期或非同一登入識別回 404。|
|DELETE /api/jobs/{id}|取消尚在等待的工作，或要求中止原生程序。取消和完成可能同時發生。網路中斷時取消只能盡力送達。|
|錯誤|413 大小超限，422 無效操作，429 佇列滿，503 節點或轉送暫不可用，504 工作過久。驗證與授權另有 401／403。|

[HP 入口](../studio/hosted.py)限定同一網域，所有工作呼叫都須帶 `X-Maker-Compute: cjscope`，變更請求要求完全相同的 Origin。HTTP 認證不轉給 CJScope。每次由 HP 用記憶體內金鑰產生登入識別，HP 重啟或改帳密後，之前的工作不能沿用。瀏覽器和 Agent 均拒絕轉址。仍經原網站的 Cloudflare、Caddy 與 HP，兩機間的加密不等於用戶端到 CJScope 的端對端加密。外層平台及 SSH 可留下連線中繼資料。

## 節點與排隊

* [HP 轉送器](../studio/relay.py)最多兩條同時交換，只有回環與 CJScope 私網 IP 列在單元允許清單。固定 SSH 主機公鑰、獨立金鑰和固定目的地。CJScope 上的專屬規則只接受 HP 來源，限定連至本機運算服務，禁用互動終端及 SSH 轉送。參考 [OpenSSH authorized_keys](https://man.openbsd.org/sshd.8#AUTHORIZED_KEYS_FILE_FORMAT)。每次查詢建立短連線，實際等待包含這項開銷。
* 通道內繼續使用 TLS 1.3 和雙向憑證。兩台各自持有私鑰，僅信任對端專用憑證。HP 核對節點 IP 的 SAN。參考 [Python 3.12 ssl](https://docs.python.org/3.12/library/ssl.html)。主機 IP 或 SSH 主機公鑰變動時重新核對，禁止自動接受未知主機。
* [CJScope 服務](../compute/node.py)以使用者單元在回環運行。CPU 上限為單核的 70%，記憶體高水位 650 MiB、硬上限 850 MiB，swap 0、TasksMax 24、Nice 15。BLAS 與 OpenMP 各限一條。啟動檢查 cgroup，缺少有效溫度感測時不接單。接單與開始執行需 CPU 低於 65°C、一分鐘負載低於 4。運算中每約 0.25 秒檢查溫度，達 78°C 停止。這是共用帳號下的服務，沒有另建 VM 或不可信程式執行沙箱。
* [FIFO](../compute/node.py)最多一件運算、四件等候，含未領結果最多十件。單件輸入 64 KiB、最多 24 個操作，輸出 12 MiB，等待 110 秒、執行 25 秒、結果可領取 60 秒。僅處理 Core v1 命令。逾時或取消時終止子程序，下一件可重新啟動。子程序最多處理 32 件，從最後啟動工作起約 120 秒後閒置回收。佇列不落實體資料庫，重啟不保留。領取期限不代表程序記憶體立刻抹除。Core 使用暫存檔，服務使用私人執行目錄。實測產物是合成資料。

## 驗證與重現

|範圍|本次結果與證據|
|---|---|
|CJScope 真實 Core|[六組交易](../evidence/remote/cj-core.json)涵蓋五類零件、改尺寸、加特徵、重開、替換及移除。六組錯誤被拒，12 個輸出經獨立程序回讀並比對 WASM。冷載入 4.722 秒，整批 9.32 秒，RSS 峰值 371788 KiB，最高 55°C。|
|CJScope 真實排隊|[實測](../evidence/remote/cj-queue.json)前方 0 至 4 件，第六件收到 429，跨識別讀取被拒。驗證排隊及執行取消、單次領取、刻意縮短時限觸發 504，下一件成功。|
|正式網站|[Chromium 151](../evidence/remote/browser.json)預設不 POST，切換、修改、匯出、切回與復原、取消及恢復均通過。[桌機](../evidence/remote/workspace.png)與[手機尺寸](../evidence/remote/mobile.png)。檔內的兩次 WASM 載入來自初始頁與切回本機。另開直達入口時新增次數為零。|
|正式 Agent|[操作回條](../evidence/remote/agent.json)由 Python 用戶端送出 controller.json，冷啟動後的暖機狀態耗時 4 秒。外殼尺寸 120 × 72 × 36 mm，含切孔。[專案](../evidence/remote/controller/part.maker.json)。連同瀏覽器的兩份成品，[四份回讀](../evidence/remote/readback.json)皆有效，外形尺寸差 0 mm。|
|資源與限制|歷史驗收中 HP 與 CJScope 最終服務週期記憶體峰值分別約 27.2 和 237.2 MiB。空閒回收後 CJScope 子程序為零，服務 cgroup 約 15.3 MiB。與批次測試 RSS 計量方式不同。未做持續壓測、重新開機或真實帳號驗收。|

測試環境用專案鎖定的 Python 3.12、bench 套件、npm 套件與 Chromium。4090 須先查 playbook-heavy 狀態，再循序使用保護器。命令中的 CHROME_PATH 須指向已核對的 Chromium。

```sh
playbook-heavy run test -- .venv/bin/python -m unittest discover -s tests
playbook-heavy run browser -- env CHROME_PATH="$CHROME_PATH" node tests/remote-preview.mjs
```

此瀏覽器測試使用[本機隔離版](../tests/remote_fixture.py)和原生子程序，不連正式環境。見[既有合成測試](../evidence/remote/fixture.json)。上表記錄歷史驗收，未代表後續各次提交已部署。

在 CJScope 獨立、空白的候選目錄使用與服務相同的 Python、套件、GL 路徑、限額與溫度條件，循序跑 [cj_core.py](../tests/cj_core.py) 與 [cj_queue.py](../tests/cj_queue.py)。前者預期相對路徑 examples/controller.json，建立新的 results.zip。後者從搜尋路徑匯入 node.py。將合成輸出置於 .local/remote/cj.zip，由受控環境執行 python -m tests.cj_readback。
