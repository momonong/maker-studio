## Maker Studio 0.3.1 本機驗證

先依 README 安裝工作區和展示範例、打包兩個展示頁。下列指令使用測試帳號及隨機回環埠。測試輸出位於 .local/showcase、.local/model-sharing 和 .local/remote/ui，沒有讀取正式站帳號。

```sh
playbook-heavy run test -- npm run test:showcase
playbook-heavy run test -- .venv/bin/python -B -m unittest discover -s tests
playbook-heavy run browser -- env CHROME_PATH="$CHROME_PATH" node tests/showcase.mjs
playbook-heavy run browser -- env CHROME_PATH="$CHROME_PATH" node tests/model-sharing.mjs
playbook-heavy run browser -- env CHROME_PATH="$CHROME_PATH" node tests/remote-preview.mjs
```

本機結果為 12 項 LeafClick 測試、36 項 Python 測試通過，另以 Chromium 151 驗證 320、390、768、1440 像素寬度。訪客可開啟舊格式、切換語言、收藏、改配色、翻頁、重分享和匯出 960 × 1080 PNG。關閉 WebGL 2 時改用固定視圖。登入測試涵蓋修改尺寸、切語言、另開展示頁、復原、遠端佇列模擬及 CAD 匯出。另以五種零件經過實際 WebAssembly 建模，核對分段上傳的網格、獨立訪客開啟、配色回傳、剪貼簿、PNG、無 WebGL 顯示和撤銷。這些是本機證據，並未驗證實體行動裝置或硬體手感。

# 驗證與重現 · 2026-12-29

> 第一版實測與歷史證據。新版瀏覽器已改為 WebAssembly Worker，原生核心保留給 CLI 與本機程式。最新驗證、限制和對照數據請見 [Core v1](core.md)。

**本機工程驗收通過。** Ubuntu 24.04.5 x86-64，Core Ultra 9 285K。未在手機、Windows、macOS、遠端瀏覽器、第三方 CAD 或實體印表機驗收。所有重型步驟由 playbook-heavy 單工執行，原型正式輪固定一個 CPU，瀏覽器限制兩個可用 CPU，單一 Chromium，SwiftShader 軟體 WebGL。未啟動 VM、訓練、大型渲染或操作 GPU 服務。最高觀察值 72°C 為原型試跑。未觸發熱停。

|範圍|實際結果|證據|
|---|---|---|
|來源及相依|開始時目錄只含 README 的已追蹤檔。遠端 HEAD 與本機 main 均為 5fee15862706dd0dbbafd84ab8e933e4bab77c1610104f67d447ce451494f9e0。uv lock --check、uv pip check 和 npm ls --all 離線通過。研究文件 105 個 GitHub blob 連結轉為對應公開 raw 路徑檢查 HTTP HEAD，均 200，僅證可達。|[版本與授權清單](../evidence/dependencies.json)|
|原型|四組 × 三設計 × 兩種參數 × 三次。STL 72/72，精確 STEP 54/54，無 STEP 的網格路線另列。最終程式重播分數一致。8 個故意無效案例均被整體判定拒絕。|[完整結果](../evidence/benchmark.json)、[重播](../evidence/replay.json)、[負例](../evidence/negative.json)、[評分](../evidence/score.json)|
|產品核心|10/10 測試通過。五種成品分別用原始和修改參數重建、存取及回讀。另檢查孔柱、接頭、散熱槽、手機槽寬、手錶孔深、布林增刪替換、無效數值及游離面。|[測試程式](../tests/test_studio.py)、[輸出](../evidence/unittest.txt)|
|本機入口|以 ./start.sh --port 0 啟動。首頁 HTTP 200，catalog 五種件。API 重播前四條命令得 120 × 72 × 36 mm，體積 50526.003 mm³。異源請求 403，未列入公開檔案的 README 404。以 Ctrl+C 停止，保護器回傳中斷碼 130，該本機測試已結束。HP 獨立部署另見[主機驗證](remote.md)。|[API 程式](../studio/server.py)、[目錄回讀](../evidence/catalog.json)|
|GUI|Chromium 151.0.7922.34。實際滑鼠旋轉、平移與縮放後比較 canvas 畫面，切換格線、尺寸、線框及視角。連續改值、存回、復原、重做、切換設計、重開、錯誤復原、布林特徵、JSON 命令、雙格式下載。頁面無腳本錯誤，未向外部 URL 發請求。不合理的壁厚及圓角觸發一次預期的 422。|[瀏覽器記錄](../evidence/browser.json)、[下載回讀](../evidence/roundtrip.json)|
|Agent|[輸入](../examples/controller.json) 由 CLI 實際執行。建立原始外殼，調成 120 × 72 × 36 mm，底板切穿 Ø12 mm。體積 44071.234 → 50797.437 → 50526.003 mm³。差量符合 π × 6² × 2.4。兩個檔案回讀尺寸完全一致，STEP 體積相對誤差約 1.31×10⁻¹⁴，STL 約 0.00825%，11,880 面。|[模型](../evidence/agent/part.maker.json)、[回條](../evidence/agent/receipt.json)|
|版面與狀態|桌面 1440、平板 768、窄版 390。390 實際開側欄修改外寬至 110 mm，並切換長方體。無水平溢出，窄版邊距修正後檢查 0 FAIL、1 WARN。|[量測前後](../evidence/layout.json)、[失敗與限制](../evidence/failures.md)|

## 畫面核對

[桌面](../evidence/studio.png) · [手機支架](../evidence/phone.png) · [充電座](../evidence/watch.png) · [平板](../evidence/studio-768.png) · [窄版](../evidence/studio-390.png) · [窄版修改](../evidence/inspector-390.png)

採 Framed sheet，seed 1933281688，無重抽。工作區以「尺寸變更後，零件變成什麼樣子」為主題。冷灰外框及單一畫布，立體件用青藍顯色，尺寸延長線跟隨投影。桌面同時顯示設計與特徵、視圖及參數，窄版收進側欄。數據均由實體與網格衍生。初始外徑標註和面板均為 108 × 72 × 32 mm。畫面色彩占比 14% 警告保留，主要來自工件表面，便於辨識內外輪廓。靜態 lint 兩則提示為指令編輯器等寬字型及浮動選單陰影，僅用於這兩處。

## 從專案根目錄重現

先按 README 安裝含 bench 與 npm 開發套件的環境。下列使用 Ubuntu 4090 本機入口。每次啟動前查看 status、負載與共用工作。保持前景，單工執行，依本機熱保護停止。其他 Linux 工作站不含該工具時，依當地規則直接執行相應子命令。評測讀取 Linux /proc 與 taskset。選用新的輸出路徑。瀏覽器及 verify_exports 會更新專案內同名測試截圖及紀錄，需保留先前版本時預先備份該批證據。

```sh
mkdir -p .local
~/.local/bin/playbook-heavy status
~/.local/bin/playbook-heavy run --timeout 240 test -- sh bench/compare.sh .local/measure.json
.venv/bin/python -m bench.score .local/measure.json
~/.local/bin/playbook-heavy run --timeout 240 test -- taskset -c 0 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python -m bench.negative
~/.local/bin/playbook-heavy run --timeout 240 test -- taskset -c 0 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python -m unittest discover -v
~/.local/bin/playbook-heavy run --timeout 240 test -- taskset -c 0 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python -m studio run examples/controller.json .local/agent-replay
```

瀏覽器驗證使用現有 Chromium 可執行檔，CHROME_PATH 可換成其他已安裝的 Chromium。測試腳本自建一個動態 loopback 埠，結束時關閉該程序。下載至 .local/core/ui，下一步以實際檔案核對本輪瀏覽器輸出及 .local/agent-replay 範例。

```sh
export CHROME_PATH="$HOME/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell"
~/.local/bin/playbook-heavy run --timeout 240 browser -- taskset -c 0,2 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 node tests/browser.mjs
~/.local/bin/playbook-heavy run --timeout 240 test -- taskset -c 0 env OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv/bin/python -m tests.verify_exports
```

[可編輯命令](commands.md) 及 [重現規約](protocol.md) 說明更多細節。獨立檔案檢查以一個實體為目標，排除空結果、非正體積、游離面和失效的實體拓撲。STL 封閉性、繞序及單連通是實驗和回歸測試的獨立檢查，日常 GUI 的「有效實體」只代表當前 B-Rep 驗證。未量測所有可能的使用者特徵組合，未驗證壓力、實際公差與實體製造。
