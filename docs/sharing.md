# 展示與分享 · 0.3.1

## 兩種展示

- **通用模型**沿用工作區的有效實體預覽。只要新零件沿用相同的三角網格介面，就能分享，無須逐件登記。支援整體色彩、表面材質和視角。無 WebGL 2 時改由 Canvas 繪製，透明度為近似效果。尺寸、實體編輯、獨立零件選項和功能模擬均未開放。
- **專屬互動**用 [LeafClick](../showcase/leafclick/INTEGRATION.md) 作範例。新增專屬體驗時須明列公開選項、界定網址格式，在 [showcases.py](../studio/showcases.py) 登記，打包單檔 HTML，驗證舊連結及匿名存取。LeafClick 保留原有六欄位連結，禁止網路請求。

## 資料流

1. [編輯器](../web/share.js)只在明確建立時讀取已確認的顯示網格。取用有參照的頂點，移至包圍盒中心，最長邊縮為 1，保留 Z 向上及原有繞序。每個三角面 18 bytes，三頂點各三個 little-endian uint16，還原座標為數值除以 65535 再減 0.5。沒有單位、文字、原點、檔頭、專案名或歷史。任何能看見模型的人都能保留形狀，包括內部表面，並可能由已知特徵反推尺寸。
2. [網站](../studio/hosted.py)沿用原有單一帳號。管理操作都需登入，寫入另外要求同站 Origin 和 `X-Maker-Share: 1`。先 POST `/api/shares`，JSON 僅含 size（整數位元組數）和 color（#RRGGBB）。201 回傳隨機 128 位元識別碼。循序 POST 至 `/api/shares/{id}`，以 application/octet-stream、X-Offset 位元組位置傳送，每段至多 61440 bytes。依回傳 offset、ready 確認進度。位置不符回 409，不覆寫。結果不明時先 GET 清單核對，不自動重送。
3. [儲存層](../studio/shares.py)在 SQLite 同一筆交易寫完最後一段與狀態才公開。單件 12 MiB，最多 128 筆、合計 256 MiB，包含未完成的預留量。草稿 30 分鐘後不可續傳，下次建立時清除。已完成的連結保留至撤銷。GET `/api/shares` 只列已完成的連結。DELETE `/api/shares/{id}` 撤銷或取消。撤銷阻止日後重新取得內容，無法回收既有副本。
4. [匿名展示](../showcase/model/src/app.js)網址為 `/showcase/model/#{id}`，選用後綴 `.{六位色碼}.{matte|metal|clear}`。預覽以不帶憑證的 GET 取得同站 `/showcase/mesh/{id}` 和 X-Maker-Color。識別碼會經過反向代理及主機，請視完整連結為存取權，避免寫入日誌或工單。頁面和網格僅開放精確路徑的 GET、HEAD。清單、原始檔、編輯器及運算 API 仍需登入。

## 自架

使用 [web_release.py](../deploy/web_release.py) 打包，包含兩個展示頁及 SHA-256 固定的內嵌程式。沿用既有帳號目錄，另加 systemd 服務設定，兩個目錄都必須存在於 STATE_DIRECTORY。不可混放，登入流程依工程原有空目錄規則啟用首次設定。

```ini
[Service]
StateDirectory=maker-studio-shares
StateDirectoryMode=0700
```

DynamicUser 使用的分享目錄可以是一般目錄，或指向同一層 private 子目錄下的同名目錄。服務只使用 Python 內建 SQLite。備份或移轉分享時請使用 SQLite 一致性備份並限制存取。舊版本回復應保留分享資料，移除新增的獨立設定後再啟動舊版本。開發用回環服務無帳號，分享網址只在同一台電腦及同一埠有效。驗證步驟見[測試說明](verification.md)。
