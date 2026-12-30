# Maker Studio

AI-assisted parametric 3D design for 3D printing and fabrication

## LeafClick 雙鍵藍牙翻頁器

搭配外殼與兩顆現成鍵帽的顏色，切換透明 PC、霧面 PC 或實色 ABS。拖曳模型，或用上方按鈕查看俯視及側視。在不支援 WebGL 2 的裝置會改用三種固定視角。

點鍵帽、左右鍵或畫面下方的換頁鍵可以試翻頁。點書本圖示顯示試讀文字。選標準軸或矮軸，試聽茶軸、紅軸、青軸與靜音紅軸的合成聲。手機可能受靜音模式影響。

這是外觀與操作示意。實際阻力、相容性、尺寸和製造公差需另行驗證。鍵帽、定位板與外殼要符合選定的軸體系列。網頁不會連線到實體閱讀器。

## 展示與分享

點右上角的「展示與分享」，開啟[免登入展示頁](https://leafclick-showcase.morrischen2-9.chatgpt.site/)、用手機掃 QR Code，或把連結傳給朋友。朋友能旋轉模型、試按和調整配色，變更只會反映在自己開啟的頁面。再次分享會產生新搭配的連結。任何取得連結的人都能開啟展示，請勿將私人資訊放在分享內容中。

選取外殼、左鍵帽或右鍵帽，在 HEX 欄位輸入 `#9ACFB9`、`9acfb9` 或 `#ABC`，按 Enter 或移開焦點套用。按 Escape 可取消。下載的 PNG 會列出各部位的完整色號。

分享網址由六個參數組成，包含三個色號、材質、軸體高度和軸體類型。QR Code 在瀏覽器內產生。收藏保存在目前瀏覽器，獨立展示與登入的工作台各自儲存。分享時不傳送帳號、登入資訊、收藏或專案原始碼。

### 使用展示頁

下載包已包含所有靜態檔。可直接開啟 `dist/showcase/leafclick/index.html`。在本機預覽免登入版，可用 Node.js 22 或 24 執行 `./maker showcase`，Windows 使用 `node server/run.mjs --showcase`。線上分享不需要啟動本機伺服器。

### 接到原本的工作台

靜態入口是 `/showcase/leafclick/`。若保留其他網站的原介面和登入機制，只需加入一個連結至[獨立展示](https://leafclick-showcase.morrischen2-9.chatgpt.site/)。可將 `dist/leafclick-link.mjs` 放在原網站公開資源目錄，由現有按鈕送入目前搭配。

```html
<a id="leafclick-show" target="_blank" rel="noopener noreferrer"
   href="https://leafclick-showcase.morrischen2-9.chatgpt.site/">展示與分享</a>
<script type="module">
  import {configureLeafClickLink} from '/leafclick-link.mjs'
  configureLeafClickLink(document.querySelector('#leafclick-show'), {
    body:'#9ACFB9', left:'#F6F3E9', right:'#FF9861',
    finish:'clear', height:'normal', switch:'brown'
  })
</script>
```

可用 `shareURL(selection)` 單獨取得連結。支援 `clear / frost / solid`，`normal / low`，`brown / red / blue / silent`。如需改用自己的公開網域，先變更 `src/leafclick/share.js` 內的 publicShowcase，再建置並部署獨立展示檔。

## 使用本機私人工作台

使用 [Node.js 22 或 24](https://nodejs.org/) 開啟帳號版。ZIP 已含打包結果，執行時不用安裝 npm 套件。若是從 Git 取得原始碼，請先執行下方的開發指令。

在 macOS 或 Linux 的終端機切換到解壓後的 maker-studio 資料夾，執行

```sh
chmod +x maker
./maker account add reader
./maker start
```

把 reader 換成管理者選擇的本機帳號名稱。依畫面提示輸入兩次 12 到 256 字元的專用密碼，輸入時不會顯示。可用 1 到 32 個英數字及句點、底線、連字號，首字要是英數。也可用一般電子郵件格式作為名稱。帳號不分大小寫，不會寄出郵件。

開啟 [本機工作台](http://127.0.0.1:3000/)，用剛建立的帳號登入。朋友只需開啟分享連結。若需要第二組帳號，再執行一次 add 並指定新名字。每次執行 start 或 share 只需其中一個，按 Ctrl+C 可結束。可用 PORT 改連接埠。Windows 可在 PowerShell 使用下列對應指令。

```powershell
node scripts/accounts.mjs add reader
node server/run.mjs
```

## 選用的臨時網址

若要自架臨時展示而不使用既有線上展示，可另行安裝 [Cloudflare 官方 cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) 後執行 `./maker share`。此指令只開放互動展示，不開放登入端點。傳輸經過 Cloudflare，按 Ctrl+C 可結束臨時網址。頁面裡的「複製連結」仍使用建置時指定的公開網域。

若已有 HTTPS 反向代理，可以執行 `MAKER_ORIGIN=https://studio.example.org ./maker start` 並由代理轉送至本機 127.0.0.1 的工作台連接埠。請替換為實際網域。伺服器始終綁定在回送位址，工作台與登出端點仍受保護，只有展示路徑允許匿名進入。請勿將整個專案或帳號目錄放進靜態網頁目錄。

## 管理帳號

```sh
./maker account list
./maker account passwd reader
./maker account disable reader
./maker account enable reader
```

只有能在伺服器執行指令的人可以建立與管理這套工作台的帳號。這些帳號與 ChatGPT、Sites 或 GitHub 各自獨立。帳號資料預設存於 .maker-data/accounts.json，以隨機鹽及 scrypt 儲存密碼雜湊。不要把該目錄交給其他人。可用 MAKER_DATA_DIR 設定另一個權限為 0700 的專用資料夾，所有指令需設為同一處。請用檔案系統權限保護主機上的使用者資料。

登入最長 12 小時，伺服器重啟會清除所有登入。停用帳號、修改密碼或登出會讓舊登入在下次請求失效。已載入的互動網頁可以在裝置上繼續操作。

## 開發

```sh
npm ci
npm run build
npm test
```

模型和參數在 src/leafclick，工作台在 src/app.js，Web Audio 音效在 src/leafclick/sound.js。建置會產生含所有素材及授權聲明的 dist/index.html。帳號管理只依賴 Node.js 內建模組。測試使用獨立暫存目錄，不改動真實帳號。
