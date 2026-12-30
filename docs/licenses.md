# 授權、相依與獨立運行

**本產品使用 Open CASCADE Technology 提供的功能。** [Open CASCADE Technology 8.0.2](https://github.com/Open-Cascade-SAS/OCCT/tree/V8_0_2) 由 OPEN CASCADE SAS 與各權利人提供。[LGPL 2.1](https://github.com/Open-Cascade-SAS/OCCT/blob/V8_0_2/LICENSE_LGPL_21.txt) 與 [Open CASCADE Exception 1.0](https://github.com/Open-Cascade-SAS/OCCT/blob/V8_0_2/OCCT_LGPL_EXCEPTION.txt) 均適用。

2026-12-29 依[開源定義](https://opensource.org/osd)檢查可取得源碼、可改作、自由散布、用途與對象不受歧視。完整專案篩選見[技術調查](research.md)。已核對 Linux x86-64 路徑可以本機運行，建模無付費／雲端呼叫，不要求 GPU、CUDA 或特定推論模型。尚未決定本專案的對外授權。登入後提供的第三方 JS 與 WASM 另見下節，本文不構成法律保證。若未來開源 Maker Studio 自有程式，可考慮 Apache-2.0，須由權利人選定。

## 2026-12-29 瀏覽器交付

本站以獨立模組提供 [Replicad 1.2.2](https://github.com/sgenoud/replicad/tree/7904f46d3f08f16198c8a218ae5df37cbb23d20d/packages/replicad) 及 [replicad-opencascadejs 1.2.1](https://github.com/sgenoud/replicad/tree/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs)。核對 [Tau 3.1.0 所用版本](https://github.com/taucad/opencascade.js/blob/341fa789f49ce73db76a0209d89ae518cc64a52d/DEPS.json)，瀏覽器為 [OCCT 8.0.1](https://github.com/Open-Cascade-SAS/OCCT/tree/b8f597c677811d1f9f4d8a97f5ae2825c0353a42)，原生為 8.0.2。已按 [LGPL 2.1 §§4、6](https://opensource.org/license/lgpl-2-1) 準備[同站聲明與原始碼索引](https://maker.momonong.me/notices.txt)和[可獨立替換函式庫的前端](https://maker.momonong.me/sources/frontend.tar)，同樣須登入。保留為自身使用修改及為此逆向除錯的權利。

[來源程式](../deploy/sources.py) 固定單緒 JS 與 WASM 的 SHA-256，收集上游的包裝原始碼、生成設定、Tau、OCCT、RapidJSON、FreeType、Emscripten 和 zlib 等建置材料，含 LGPL、OCCT 例外、MIT、ISC、OFL 和其他上游聲明。Replicad 發行檔已內嵌 Flatbush 4.6.2、Flatqueue 3.1.0、opentype.js 2.0.0、tiny-inflate 與 Rolldown 執行期片段，與本機 npm 展開樹不同。原版發行檔不經二次捆綁。已確認封包與登入後的下載路徑，未重編 OCCT 或比對重編後的所有位元。

## 實際執行樹

[現版逐包清單](../evidence/core/dependencies.json) 由 [inventory.py](../tests/inventory.py) 掃描本次乾淨環境 metadata 與實際授權檔路徑，含上游來源連結。Python 50 個運行套件、2 個僅供網格對照，npm 8 個運行樹套件、1 個研發套件。授權檔存在不保證上游已滿足整個供應鏈義務。相依圖、源 URL 和雜湊看 [uv](../uv.lock) 和 [npm](../package-lock.json)。這裡的 Python 路徑相對於 site-packages。

|層|核對結果|獨立維護及散布要點|
|---|---|---|
|本機運行|[CPython 3.12.3](https://docs.python.org/3.12/license.html) 標準庫 HTTP、JSON、檔案與 CLI。編輯器不靠遠端帳號。|PSF 及所附各別條款。測試採 Chromium 151 與 SwiftShader。瀏覽器為使用者提供的執行環境，未打包 Chrome。|
|實體與代數|[build123d 0.15.0](https://github.com/build123d/build123d/blob/v0.15.0/pyproject.toml) Apache-2.0。實際依賴 nanocct、NumPy、SciPy、anytree、typing_extensions、IPython、ezdxf、fonttools、ocpsvg、ocp_gordon、svgpathtools、trianglesolver、webcolors、requests、lib3mf、bd_materials、threejs-materials。|框架可替換，保留 [LICENSE](https://github.com/build123d/build123d/blob/v0.15.0/LICENSE) 及附帶聲明。ocpsvg 0.8.0 的 metadata 無明確 SPDX，查實 wheel 內 licenses/LICENSE 是 Apache-2.0。ptyprocess 0.7.0 metadata 為 UNKNOWN，檔案為 ISC。|
|原生綁定|[nanocct 8.0.2.2](https://github.com/build123d/nanocct/blob/v8.0.2.2/NOTICE) 生成工具 Apache，nanobind BSD-3、robin_map MIT。Linux wheel 中可見 libTKBO、libTKBRep、libTKDESTEP 等動態庫。依 [README](https://github.com/build123d/nanocct/blob/v8.0.2.2/licenses/README.md)，含 OCCT 註解的 .pyi 整份適用 LGPL 加例外。|完整聲明在 nanocct-8.0.2.2.dist-info/licenses/。若打包，應提供對應 OCCT、生成碼、修改與建置材料，測試替換 ABI 相符動態庫。例外僅及標頭材料進入使用者的目的碼，仍需顯著告知。Windows wheel 含專有 VC runtime，不能套用這份 Linux 結論。|
|內嵌原生元件|[元件清冊](https://github.com/build123d/nanocct/blob/v8.0.2.2/licenses/components.toml) 含 RapidJSON MIT、FreeType FTL、FlexLexer、Unicode、dtoa、Khronos、Bitstream Vera 等。[FreeImage 3.19.15](https://github.com/danoli3/FreeImage) 為動態庫。|依 [FIPL 1.0 §§2–3](https://github.com/build123d/nanocct/blob/v8.0.2.2/licenses/FreeImage-FIPL.txt) 可商用及修改，保留授權、來源管道，修改須記日期、同條款提供涵蓋源碼，履行 §3.2 提供期限。另核 libjpeg、zlib、libpng、TIFF、OpenJPEG、Imath、fontconfig、bzip2、libuuid。即使未用圖像路徑，打包整個 wheel 仍涉及這些庫。|
|數值與工具|[NumPy 2.4.4](https://pypi.org/project/numpy/2.4.4/)、[SciPy 1.18.1](https://pypi.org/project/scipy/1.18.1/) 為 BSD 為主，另查輪內 OpenBLAS、LAPACK、GCC runtime 等。[lib3mf 2.5.0](https://github.com/3MFConsortium/lib3mf/blob/v2.5.0/LICENSE) BSD-2。certifi MPL-2.0。|保留數值庫各條款，確認 [GCC Runtime Library Exception](https://www.gnu.org/licenses/gcc-exception-3.1.html) 適用的組合與編譯條件。不可只複製套件首頁的單一 SPDX。|
|瀏覽器|[Three r188](https://github.com/mrdoob/three.js/blob/r188/LICENSE) MIT，OrbitControls、STLLoader 和 BufferGeometryUtils 同包。本地 @fontsource/ibm-plex-sans、ibm-plex-mono 6.0.1，[IBM Plex](https://github.com/IBM/plex/blob/master/LICENSE.txt) OFL-1.1，中文採系統字型。|保留 MIT 和字型著作權、OFL，字型不可單獨販售，修改須注意保留名稱 Plex。前端圖示自繪。開發期直接解析已安裝套件，不將 node_modules 上版。|
|瀏覽器建模|Replicad 1.2.2 MIT、replicad-opencascadejs 1.2.1 LGPL-2.1-only。|隨網頁提供，依上節保留來源與聲明。|
|原型及測試|Playwright Core Apache、manifold3d Apache、trimesh MIT。|不供應至正式工作區。|

## 技術授權比較矩陣

|類別與官方條文|商用、修改|重新散布、衍生與服務|
|---|---|---|
|[MIT](https://opensource.org/license/mit)、[BSD-3](https://opensource.org/license/bsd-3-clause)、[ISC](https://opensource.org/license/isc-license-txt)|允許|依條款保留著作權、許可與免責，二進位通常需在文件重現，BSD-3 禁止未許可背書。|
|[Apache-2.0 §§3–4](https://www.apache.org/licenses/LICENSE-2.0)|允許，有條件專利授權|附條款、標示修改檔、保留適用歸屬與 NOTICE，注意專利訴訟終止條件及商標。|
|[MPL-2.0](https://www.mozilla.org/MPL/2.0/)|允許|散布須提供涵蓋檔案及其修改的源碼與取得方式，較大作品可依條件採別的授權。|
|[LGPL-2.1 §§1–6](https://opensource.org/license/lgpl-2-1)|允許|函式庫修改部分依相應條款提供，附聲明與授權，履行對應源碼義務，允許為自身使用修改與為此除錯逆向，採可替換共享庫或交付能重連結的材料等合規方式。|
|[GPLv2](https://github.com/openscad/openscad/blob/openscad-2021.01/COPYING)、[GPLv3](https://github.com/dune3d/dune3d/blob/v1.4.0/LICENSE)|允許|散布衍生整體須遵循相容 GPL、附聲明、修改及日期、依規定交付完整相應源碼與建置材料。v2-only、v2+ 不可混同。瀏覽器下載 JS/WASM 涉及傳遞副本。|
|[AGPLv3 §13](https://github.com/prusa3d/PrusaSlicer/blob/version_2.9.8/LICENSE)|允許|除上述散布責任，修改版經網路與使用者互動，須顯著免費提供該版本相應源碼。CLI 和標準檔案有助解耦，不能僅憑分程序判定獨立。|
|[CC BY-NC](https://creativecommons.org/licenses/by-nc/4.0/)、[NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/)、[ELv2](https://www.elastic.co/licensing/elastic-license)|前二者限制商業用途，後者有限制服務形式等條款|不納入完全開源路徑。程式、權重、資料、模型輸出及字型需分開判定。|

尚未逐檔審計完整二進位、重建相依或驗證重連結，也未作跨平台包裝。對外發行前應鎖定平台，逐包收集條款、NOTICE、源碼與修改，驗證乾淨重建及替換，再檢查下載端實得內容。這是工程判斷，實際散布安排需再依權利與條款查核。
