# maker-studio
AI-assisted parametric 3D design for 3D printing and fabrication

## Maker Studio 0.3.1 · Core v1

在本機用繁中工作區建立與修改實體零件，透過結構化命令重播相同操作，可儲存參數專案並匯出 STEP、STL。**本軟體使用 [Open CASCADE Technology](https://github.com/Open-Cascade-SAS/OCCT) 的功能（瀏覽器 8.0.1、原生 8.0.2）**，詳細聲明見[授權與相依](docs/licenses.md)。

![實際工作區，控制器外殼](evidence/remote/workspace.png)

### 展示與分享 · Show & Share

[LeafClick 展示頁](https://maker.momonong.me/showcase/leafclick/) · [原始展示](https://leafclick-showcase.morrischen2-9.chatgpt.site/) · [整合說明](showcase/leafclick/INTEGRATION.md)

1. 登入工作區，建立或開啟零件，等候「有效實體」。選「展示與分享」→「建立展示連結」後再複製網址。手機版的入口在下方工具列。
2. 收件人免登入即可旋轉、試配色與材質、下載 PNG 設計卡、掃 QR Code，或傳回配色網址。預設繁中，可切換英文。原稿與原連結都不會隨之改變。
3. 原作者可在「已建立的連結」撤銷展示，所有引用同一模型的配色也會失效。已載入或另存的副本無法收回。原稿有更新時請另建新連結。

**公開範圍**　按下建立後，只上傳移除尺寸單位與絕對比例的三角網格和顏色。連結可轉傳，任何持有者都能複製形狀、推算相對尺寸。請勿分享機密外形。專案檔、參數、特徵歷史及帳號資訊都不放入展示。單件上限 12 MiB，詳見[分享契約](docs/sharing.md)。

[LeafClick](https://maker.momonong.me/showcase/leafclick/) 保留獨立的鍵帽、外殼、軸體、按鍵與翻頁體驗。可由同一視窗開啟公開範例。收藏只存在這台裝置，六項選擇寫入網址片段。

### 在瀏覽器使用

開啟 [Maker Studio](https://maker.momonong.me/)，以獨立帳密登入。[首次帳號設定與操作](docs/remote.md) · [圖示與標誌原稿](design/README.md)。HP 負責登入、網站資源、展示快照與選用的運算轉送。預設由瀏覽器的 WebAssembly Worker 建模、修改、驗證和匯出，設計檔請下載到自己的裝置保存。本機模式須支援 WebGL 2、WebAssembly 和模組 Worker，初次開啟請等到「有效實體」。完成載入後可斷網編輯，重新整理需要連線。若已開著舊版，先下載設計再重新整理。

[Maker Studio Core 與 CJScope 實測](docs/core.md) · [共用命令契約](maker_core/contract.json) · [瀏覽器驗收](evidence/core/hp-browser.json) · [原生與 WebAssembly 比對](evidence/core/parity.json)

**本機啟動不需要網站帳號。** 網站採單一帳號，首次設定須由主機管理者在私人終端完成。公開版保留[本機設定程式](studio/enroll.py)與[測試方式](docs/remote.md)，不包含主機連線設定、憑證及內部研究資料。

**低階裝置**可從[先選運算位置](https://maker.momonong.me/?compute=cjscope)開啟，或在工作區左上選「本機運算」。同意使用 CJScope 才會將模型與指令經 HP 傳到節點。遠端仍需 WebGL 2。可查看[正式站測試、限額及操作](docs/remote.md)。

**Agent** 可使用本機 CLI、[JSON Lines](docs/commands.md)，或明確執行 `python3 -m studio.agent --cjscope examples/controller.json maker-result`。輸出目錄須尚未存在。正式站的舊 POST /commands 仍停用。

### 在這台 Ubuntu 4090 使用

已備好專案內的環境。進入本專案目錄，在終端執行以下命令。

```sh
./start.sh
```

看到 Maker Studio 和網址後，在同機支援 WebGL 2 的瀏覽器開啟 [http://127.0.0.1:8787/](http://127.0.0.1:8787/)。如該埠已用，改執行 `./start.sh --port 0`，使用實際印出的網址。結束時在終端按 Ctrl+C。啟動腳本在這台機器會查詢並進入 playbook-heavy，不另開背景程序。使用前確認主機狀態及其他工作，若有保護事件則停止並依本機指南處理。這個指令只開放同機存取。HP 登入與選用運算方式見[網站說明](docs/remote.md)。

### 新環境安裝

驗證過 Ubuntu 24.04.5 x86-64、CPython 3.12.3、uv 0.9.5、Node 22.22.2、npm 10.9.7 與 Chromium 151。初次下載需網路。下列為此共用主機指令，其他沒有保護器的 Linux 主機直接執行每行 `--` 後的命令即可。建置依序進行。專案鎖定 wheel，不需編譯 OCCT。

```sh
~/.local/bin/playbook-heavy status
~/.local/bin/playbook-heavy run build -- env UV_CONCURRENT_INSTALLS=1 UV_CONCURRENT_DOWNLOADS=2 uv sync --locked --python 3.12 --no-build --group bench
~/.local/bin/playbook-heavy run build -- npm ci --ignore-scripts --no-audit --no-fund
~/.local/bin/playbook-heavy run build -- npm --prefix showcase/leafclick ci --no-audit --no-fund
~/.local/bin/playbook-heavy run build -- npm run build:showcase
./start.sh
```

兩個展示頁共用 LeafClick 的鎖定套件，需另外安裝及打包。修改展示頁後請重跑 build:showcase 並重新啟動本機編輯器。只使用編輯器與 CLI 時可省略 `--group bench`，並在 npm ci 加 `--omit=dev`。這會略過瀏覽器測試工具，仍保留 Replicad 和 WASM。本機分享使用 .local/shares 下的 SQLite，連結只適用本機。工作區不需要 Node 常駐、外部資料庫、外部字型 CDN、模型權重或 API key。瀏覽器中文使用系統字型。

### 第一個零件

1. 預設為控制器外殼。修改外寬至 120、接頭開口寬至 26。輸入暫停 320 ms 或按 Enter 即重建。檢查三軸外徑與右下體積。無效參數會保留上次成功的模型，修正數字或在欄位按 Esc。
2. 拖曳旋轉，右鍵拖曳平移，滾輪縮放。F 置中，左上切換立體、俯視、前視和右視。下方工具列切換格線、外徑及線框。窄螢幕用左上選單和下方設計參數。
3. 點「新增特徵」，選切除圓柱體，底面中心填 0、0、-1，直徑 12、高 6。套用後點左側附加特徵可編輯或移除。也可選「長方體」或「圓柱體」從頭做起。合併須接觸原實體且結果有效。
4. 「儲存」下載 .maker.json。「開啟」選回該檔可繼續修改。Ctrl+Z、Ctrl+Shift+Z 可復原重做，記憶體保留最多 50 次變更。重設會移除附加特徵，可復原。更換範本不會代為儲存，關閉或重新整理前請下載。視角、顏色與復原堆疊不存入專案。
5. 「匯出」可選 STEP 或二進位 STL，切片時單位設為 mm。專案重開限 .maker.json，通用 CAD 匯入留待後續。範本也有[手機支架](evidence/phone.png)和[手錶充電座](evidence/watch.png)。這些是可檢查的設計，還需對照實物尺寸與列印條件。

### 直接重播 Agent 操作

```sh
~/.local/bin/playbook-heavy run test -- env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python -m studio run examples/controller.json .local/controller-01
```

STEP、STL 成品在本機產生。此命令會建立新的輸出目錄，不覆寫既有目錄。後續改用不同名稱。已跑過的成果可直接開啟 [可編輯專案](evidence/agent/part.maker.json) 與 [驗證回條](evidence/agent/receipt.json)。亦可在 GUI 點「結構化指令」，編輯 JSON 陣列試做。

### 技術與驗收

- [開源生態調查與候選矩陣](docs/research.md) · [授權矩陣](docs/licenses.md) · [逐包來源與授權檔](evidence/dependencies.json)
- [實驗規約](docs/protocol.md) · [評測結果、選型與替換代價](docs/decision.md) · [原型實作](bench/)
- [CLI、HTTP、模型格式及尺寸基準](docs/commands.md) · [測試、重現與截圖](docs/verification.md) · [後續路線圖](docs/roadmap.md)
