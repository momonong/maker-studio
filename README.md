# Maker Studio

AI-assisted parametric 3D design for 3D printing and fabrication

## LeafClick 雙鍵藍牙翻頁器

搭配外殼與兩顆現成鍵帽的顏色，切換透明 PC、霧面 PC 或實色 ABS。拖曳模型，或用上方按鈕查看俯視及側視。在不支援 WebGL 2 的裝置會改用三種固定視角。

點鍵帽、左右鍵或畫面下方的換頁鍵可以試翻頁。點書本圖示顯示試讀文字。選標準軸或矮軸，試聽茶軸、紅軸、青軸與靜音紅軸的合成聲。手機可能受靜音模式影響。

這是外觀與操作示意。實際阻力、相容性、尺寸和製造公差需另行驗證。鍵帽、定位板與外殼要符合選定的軸體系列。網頁不會連線到實體閱讀器。

## 直接使用下載包

使用 [Node.js 22 或 24](https://nodejs.org/) 開啟帳號版。ZIP 已含打包結果，執行時不用安裝 npm 套件。若是從 Git 取得原始碼，請先執行下方的開發指令。

在 macOS 或 Linux 的終端機切換到解壓後的 maker-studio 資料夾，執行

```sh
chmod +x maker
./maker account add reader
./maker start
```

把 reader 換成朋友的帳號名稱。依畫面提示輸入兩次 12 到 256 字元的專用密碼，輸入時不會顯示。可用 1 到 32 個英數字及句點、底線、連字號，首字要是英數。也可用一般電子郵件格式作為名稱。帳號不分大小寫，不會寄出郵件。

開啟 [本機工作台](http://127.0.0.1:3000/)，用剛建立的帳號登入。若需要第二組帳號，再執行一次 add 並指定新名字。每次執行 start 或 share 只需其中一個，按 Ctrl+C 可結束。可用 PORT 改連接埠。Windows 可在 PowerShell 使用下列對應指令。

```powershell
node scripts/accounts.mjs add reader
node server/run.mjs
```

## 讓朋友在自己的手機上用

本機網址只能在啟動工作台的電腦使用。需要臨時 HTTPS 網址時，先安裝 [Cloudflare 官方 cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/)。macOS 有 Homebrew 可以執行下列指令。

```sh
brew install cloudflared
./maker share
```

Windows 可執行 `node server/run.mjs --share`。此功能會開啟 Cloudflare Quick Tunnel，傳輸經過 Cloudflare，任何取得網址的人能看到登入頁，登入後才能取得工作台。分享給朋友時，請分開傳送終端機印出的 HTTPS 網址與專用密碼。請讓電腦保持喚醒，終端機持續執行。按 Ctrl+C 結束，重新啟動會產生新網址。此服務適合短時間試用。

若已有 HTTPS 反向代理，可以執行 `MAKER_ORIGIN=https://studio.example.org ./maker start` 並由代理轉送至本機 127.0.0.1 的工作台連接埠。請替換為實際網域。伺服器始終綁定在回送位址，只提供登入頁、工作台及登出端點。請勿將整個專案或帳號目錄放進靜態網頁目錄。

## 管理帳號

```sh
./maker account list
./maker account passwd reader
./maker account disable reader
./maker account enable reader
```

只有能在伺服器執行指令的人可以建立與管理這套工作台的帳號。這些帳號與 ChatGPT、Sites 或 GitHub 各自獨立。帳號資料預設存於 .maker-data/accounts.json，以隨機鹽及 scrypt 儲存密碼雜湊。不要把該目錄交給其他人。可用 MAKER_DATA_DIR 設定另一個權限為 0700 的專用資料夾，所有指令需設為同一處。請用檔案系統權限保護主機上的使用者資料。

登入最長 12 小時，伺服器重啟會清除所有登入。停用帳號、修改密碼或登出會讓舊登入在下次請求失效。已載入的互動網頁可以在裝置上繼續操作。

## 帶回朋友的選擇

收藏保存在該帳號、網址與瀏覽器的本機儲存區。臨時網址換掉後，舊收藏不會跟著移轉。請朋友按「分享設計」存 PNG 設計卡，或在同一個分享網址有效期間傳回設計連結。連結會帶入相同的配色、材質、鍵高與軸體。

直接開啟 dist/index.html 會使用獨立離線版，無需登入，也沒有帳號管理。離線檔案可另存帶有特定設計的互動頁面。只把離線檔提供給可持有完整副本的人。

## 開發

```sh
npm ci
npm run build
npm test
```

模型和參數在 src/leafclick，工作台在 src/app.js，Web Audio 音效在 src/leafclick/sound.js。建置會產生含所有素材及授權聲明的 dist/index.html。帳號管理只依賴 Node.js 內建模組。測試使用獨立暫存目錄，不改動真實帳號。
