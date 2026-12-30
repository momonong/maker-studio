// The English labels in the original configurator double as translation keys.
// Language is a browser preference, never part of a saved or shared design.
const key='maker.language'
export function readLanguage(){
  try { if(localStorage.getItem(key)==='en')return 'en' } catch {}
  return 'zh-Hant'
}
export let language=readLanguage()
export function toggleLanguage(){
  language=language==='en'?'zh-Hant':'en'
  try {localStorage.setItem(key,language)} catch {}
}

const zh={
  'LeafClick Page Turner · Maker Studio':'LeafClick 翻頁器 · Maker Studio',
  'Customize the case, keycaps and switches on your LeafClick page turner. Rotate it, try turning a page and share your design.':'自訂 LeafClick 翻頁器的外殼、鍵帽與機械軸。旋轉模型、試著翻頁，並分享你的設計。',
  'Favorites':'收藏',
  'Show & Share':'展示與分享',
  'Sign out':'登出',
  'Interactive page turner':'互動式翻頁器',
  'Drag to rotate. Tap a key or use the left and right arrow keys to turn pages.':'拖曳旋轉模型。點按鍵帽或使用鍵盤左右方向鍵翻頁。',
  'Switch views. Tap a key or use the left and right arrow keys to turn pages.':'切換視角。點按鍵帽或使用鍵盤左右方向鍵翻頁。',
  'View':'視角','Top':'俯視','Side':'側視','Reset view':'重設視角',
  'Expand preview':'放大預覽','Collapse preview':'縮小預覽',
  'Drag to rotate':'拖曳旋轉','Switch views':'切換視角','Tap to turn pages':'點按翻頁',
  'Try turning pages':'試試翻頁','Previous page':'上一頁','Next page':'下一頁',
  'Show sample page':'顯示試讀頁','Hide sample page':'隱藏試讀頁',
  'You’re on the first page.':'已經是第一頁了。','You’re on the last page.':'已經是最後一頁了。',
  'A Walk by the Sea':'海邊散步',
  'Before dawn, I walked along the seawall.':'天還沒亮，我沿著海堤散步。',
  'The breakfast shop’s shutter was halfway up.':'早餐店的鐵捲門才拉開一半。',
  'A white cat sat on a fishing net, waiting for the boats.':'一隻白貓蹲坐在漁網上，等著漁船回來。',
  'The waves drowned out a distant scooter.':'浪聲蓋過了遠處的機車聲。',
  'The clouds parted. A silver line traced the sea.':'雲層散開，海面浮出一道銀線。',
  'The first sunlight fell on the old lighthouse.':'第一道陽光落在老燈塔上。',
  'I found yesterday’s ticket in my pocket.':'我在口袋裡摸到昨天的車票。',
  'Someone had drawn a tiny sailboat on the back.':'不知是誰在背面畫了一艘小帆船。',
  'One by one, the boats slipped back into port.':'漁船一艘接著一艘，悄悄駛回港裡。',
  'The cat stretched and hopped off the net.':'白貓伸個懶腰，跳下漁網。',
  'I tucked the ticket back in my book and headed home.':'我把車票夾回書裡，轉身回家。',
  'Tomorrow I’ll start on this page again.':'明天，再從這一頁讀起。',
  'Design options':'設計選項','Two-key Bluetooth page turner':'雙鍵藍牙翻頁器',
  'Add to favorites':'加入收藏','Remove from favorites':'移除收藏',
  'Added to favorites':'已加入收藏','Removed from favorites':'已移除收藏',
  'You have 24 favorites. Remove one to save another.':'已收藏 24 款設計，請先移除一款再新增。',
  'Storage unavailable. Changes last only for this session.':'無法儲存收藏，這次變更只會保留到關閉頁面。',
  'Favorites are saved in this browser. Select a design to use it.':'收藏只存放在這個瀏覽器。點選設計即可套用。',
  'Tap the heart next to LeafClick to save a design here.':'點按 LeafClick 旁的愛心，即可收藏你的設計。',
  'Colors':'配色','Try #9ACFB9':'試試 #9ACFB9','Part to customize':'選擇配色部位',
  'Color swatches':'色票','Case':'外殼','Left key':'左鍵','Right key':'右鍵',
  'Custom color':'自訂顏色','Custom':'自訂',
  'Use 3 or 6 hex digits, like #ABC or #9ACFB9.':'請輸入 3 或 6 位十六進位色碼，例如 #ABC 或 #9ACFB9。',
  'Mint':'薄荷綠','Cream':'奶油白','Graphite':'石墨灰','Mist Blue':'霧藍',
  'Lavender':'薰衣草紫','Blush':'粉紅','Apricot':'杏橙','Honey':'蜂蜜黃',
  'Deep Blue':'深藍','Oat':'燕麥','Silver':'銀灰','Lilac':'丁香紫',
  'Case material':'外殼材質','About case materials':'外殼材質說明',
  'Clear PC':'透明 PC','Frosted PC':'霧面 PC','Solid ABS':'實色 ABS',
  'Clear polycarbonate (PC) shows the parts inside. Frosted PC softens their outlines. Solid ABS hides the circuitry.':'透明聚碳酸酯（PC）讓你看見內部零件，霧面 PC 讓輪廓更柔和，實色 ABS 則會遮住電路。',
  'This preview is approximate. Wall thickness, surface finish and manufacturing all affect how much light passes through.':'預覽僅供參考。壁厚、表面處理與製程都會影響實際透光度。',
  'Switch height':'軸體高度','About switch height':'軸體高度說明','Standard':'標準軸','Low profile':'矮軸',
  'Standard switches fit common blank 1U MX keycaps. Low-profile switches make the device slimmer and need a matching plate, case and keycaps.':'標準軸可搭配常見的 1U MX 無刻鍵帽。矮軸讓機身更薄，需搭配相容的定位板、外殼與鍵帽。',
  'Use the preview to compare shapes. Check the stem, keycap and cutout dimensions before buying parts.':'預覽可用來比較外型。選購零件前，請確認軸心、鍵帽與開孔尺寸。',
  'Switch feel':'按鍵手感','About switch feel':'按鍵手感說明','Sound':'音效',
  'Brown':'茶軸','Red':'紅軸','Blue':'青軸','Silent Red':'靜音紅軸',
  'Tactile':'段落感','Linear':'線性','Clicky':'有聲段落','Quiet linear':'靜音線性',
  'A gentle bump halfway down lets you feel each page turn.':'按到一半時，會感到輕微的段落回饋。',
  'Smooth all the way down for quick page turns.':'按壓行程滑順，適合快速翻頁。',
  'A distinct bump and a crisp click mark each press.':'段落感明顯，每次按壓都有清脆的喀噠聲。',
  'Dampers soften the sound at the bottom of each press for quiet bedtime reading.':'緩衝墊能減輕觸底聲，適合睡前安靜閱讀。',
  'Select a switch to hear a simulated keypress. Actual feel and volume vary by brand, keycaps and case.':'選取軸體即可試聽模擬按鍵聲。實際手感與音量會因品牌、鍵帽與外殼而異。',
  '1U MX keycaps':'1U MX 鍵帽','Matching low-profile caps':'需搭配矮軸鍵帽',
  'Reset':'重設','Reset to Mint Cream':'已重設為薄荷奶霜',
  'Color presets':'預設配色','Shuffle':'隨機配色',
  'Mint Cream':'薄荷奶霜','Peach Soda':'蜜桃蘇打','Wisteria':'紫藤','Dark Amber':'深色琥珀',
  'Close':'關閉',
  'Your LeafClick design':'你的 LeafClick 設計',
  'Scan the QR code to open this design':'掃描 QR Code 開啟這款設計',
  'Scan the code or share the link.':'掃描 QR Code 或分享連結。',
  'Anyone with the link can try colors and switches without signing in or changing your design.':'收到連結的人無須登入，就能試配顏色、切換軸體，再把新設計分享給你。你的原始設計會保持不變。',
  'Design link':'設計連結','Copy link':'複製連結','Share':'分享',
  'View design':'查看設計','Download card':'下載設計卡','Save interactive page':'儲存互動頁面',
  'Link copied':'已複製連結','Link selected. Use your browser’s Copy command.':'已選取連結，請用瀏覽器的「複製」功能。',
  'Try my LeafClick page turner design!':'試試我設計的 LeafClick 翻頁器！',
  'Couldn’t open the share menu. Try copying the link.':'無法開啟分享選單，請改用複製連結。',
  'This browser can’t export the card. You can still copy the link.':'此瀏覽器無法匯出設計卡，你仍可複製連結。'
}

export function t(english){
  return language==='zh-Hant'&&Object.hasOwn(zh,english)?zh[english]:english
}
