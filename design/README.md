# Maker Studio 圖示

![應用圖示及零件標誌](../evidence/icons/pair.png)

[首頁插畫 SVG](maker-studio.svg) 與 [512 px 透明 PNG](../evidence/icons/maker-studio.png) 使用 96 × 96 座標、暖灰輪廓和米色機殼。線軸、噴嘴、平台和印件用同一個投影方向。橘色控制鈕呼應列印中的零件。

[工作區標誌 SVG](mark.svg) 與 [512 px 透明 PNG](../evidence/icons/mark.png) 只保留印件、頂面通孔與兩條列印層。網站的 [icons.svg](../web/icons.svg) 用同一個 mark symbol 作為獨立載入時的預設圖像，分頁讀取整份 SVG，標題列繼續引用 #mark。另 26 個工具圖示不變。改稿時保留 symbol 的 stroke="none"，避免工具列的共用描邊填滿孔洞。

## 首頁整合

2026-12-29 在 HP 完成靜態更新。既有首頁工作樹早於 home_portal 目錄，原始插畫在本專案維護。日後若重建首頁，應以當下首頁來源核對是否已有 service-art-maker-studio 及 maker-studio 的對照，避免重複插入。僅需把插畫根元素換成保留相同 viewBox、fill 和筆畫屬性的 symbol，id 使用 service-art-maker-studio，加入首頁 SVG 定義。portal.js 內 serviceArtwork 對應 'maker-studio' 到 'maker-studio'，index.html 引用的 portal.js 版本隨其 SHA-256 前十二碼更新。不取代整頁或整個服務對照表。

[正式桌機](../evidence/icons/card-1440.png) · [平板](../evidence/icons/card-768.png) · [手機寬度](../evidence/icons/card-390.png) · [工作區](../evidence/icons/heading.png) · [瀏覽器結果](../evidence/icons/browser.json)

正式站 Chromium 151 在 1440、768、390 px 各顯示 20 張卡片，未見水平溢位或頁面例外。已測詳情連結、匿名保護、登入後工作區有效實體及標誌。讀取分頁圖示 URL 解碼繪製 16 和 32 px，檢查橘與青藍色面。未直接觀察實體手機、瀏覽器原生分頁列或舊快取更新。
