"""From the project root, stage third-party source and notices. No builds or installs."""
import hashlib
import io
import json
from pathlib import Path
import shutil
import tarfile
import tempfile
import time
import urllib.request
import zipfile

OUT = Path(".local/sources")
NODE = Path("node_modules")
REPL = "5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c"
BASE = f"https://raw.githubusercontent.com/sgenoud/replicad/{REPL}/packages/replicad-opencascadejs/"
# Tau v3.1.0 DEPS.json plus Emscripten 6.0.5 tools/ports/{freetype,zlib}.py.
# Only one upstream archive in flight. Read members in memory, never unpack upstream paths.
ARCHIVES = [
    ("tau-3.1.0.tar.gz", "taucad/opencascade.js/tar.gz/341fa789f49ce73db76a0209d89ae518cc64a52d",
     ["LICENSE", "LICENSE.OCCT-Exception", "DEPS.json", "Dockerfile", "build-wasm.sh"]),
    ("occt-8.0.1.tar.gz", "Open-Cascade-SAS/OCCT/tar.gz/b8f597c677811d1f9f4d8a97f5ae2825c0353a42",
     ["LICENSE_LGPL_21.txt", "OCCT_LGPL_EXCEPTION.txt"]),
    ("rapidjson-24b5e7a.tar.gz", "Tencent/rapidjson/tar.gz/24b5e7a8b27f42fa16b96fc70aade9106cf7102f", ["license.txt"]),
    ("freetype-2.13.0.tar.gz", "freetype/freetype/tar.gz/de8b92dd7ec634e9e2b25ef534c54a3537555c11", ["docs/FTL.TXT"]),
    ("emscripten-6.0.5.tar.gz", "emscripten-core/emscripten/tar.gz/6.0.5",
     ["LICENSE", "system/lib/libc/musl/COPYRIGHT", "system/lib/libcxx/LICENSE.TXT",
      "system/lib/compiler-rt/LICENSE.TXT", "system/lib/libcxxabi/LICENSE.TXT",
      "system/lib/libunwind/LICENSE.TXT", "system/lib/llvm-libc/LICENSE.TXT"]),
    ("freetype-2.13.3.zip", "freetype/freetype/zip/VER-2-13-3", ["docs/FTL.TXT"]),
    ("zlib-1.3.2.tar.gz", "madler/zlib/tar.gz/refs/tags/v1.3.2", ["LICENSE"]),
]
PORT_HASHES = {
    "freetype-2.13.3.zip": "ce413487c24e689631d705f53b64725256f89fffe9aade7cf07bbd785a9cd49eb6b8d2297a55554f3fee0a50b17e8af78f505cdab565768afab833794f968c2f",
    "zlib-1.3.2.tar.gz": "16fea4df307a68cf0035858abe2fd550250618a97590e202037acd18a666f57afc10f8836cbbd472d54a0e76539d0e558cb26f059d53de52ff90634bbf4f47d4",
}
WASM = {
    "replicad_single.js": "465b68c209b416396857fad30a6e33e7f5407907373cfe240c194af6d80c4a1d",
    "replicad_single.wasm": "a9335919fa64bfeaee3e241d3139ad134022682429c6688e20d8ca12093d33d9",
}

INTRO = """Maker Studio Core ｜ 瀏覽器版第三方程式、授權與對應原始碼

本產品使用 Open CASCADE Technology 提供的功能。
Open CASCADE Technology 8.0.1 © OPEN CASCADE SAS 及各權利人。
replicad-opencascadejs 1.2.1（Steve Genoud）、Tau opencascade.js 3.1.0 及其 OCCT 核心
適用 GNU LGPL 2.1，OCCT 另有 Open CASCADE Exception 1.0。下方附授權及免責全文。
本網站提供上游原版單執行緒 JS 與 WebAssembly。上游對核心的修補與綁定隨附在對應原始碼中。
接收者可以為自己使用而修改此組合、替換相容函式庫，並為除錯這些修改而進行逆向工程。
各開源元件仍依各自條款授權。網站登入僅管制下載入口，不限制接收者依該等條款享有的權利。

下載與替換（以下 /sources/ 路徑皆自本站根目錄起算）
1. 下載 /sources/frontend.tar 及下列函式庫原始碼。將前端 tar 解到空目錄作為本機網站根目錄。
2. 解開 replicad-opencascadejs 原始碼包，進入內含 package.json 的目錄。build-config/ 已含
   custom_build_single.yml 與六個 C++ wrapper。若修改 build-source/，請先以 ytt 執行
   npm run generateConfig。使用 Docker 與 npm 執行 npm run buildSingle，該指令使用
   ghcr.io/taucad/opencascade.js:3.1.0-single-threaded 及 link custom_build_single.yml。
   原 README 記載的舊映像名稱已過時，以 package.json 為準。
3. 若要修改 OCCT 或生成器，請先參閱 Tau 的 MAINTAINER.md、Dockerfile、build-wasm.sh、
   DEPS.json、src/patches 與 scripts/。在上述固定版本套用修改，重建單執行緒工具映像，
   將 buildSingle 指向自建映像再連結。編譯環境使用 Emscripten 6.0.5。
4. 同時替換前端樹中的 replicad_single.js 及 replicad_single.wasm，保持匯出介面與檔名。
   在網站根目錄以 python3 -m http.server 8000 --bind 127.0.0.1 啟動測試伺服器，
   開啟 http://127.0.0.1:8000/，清除快取後重新載入並檢查網路面板內載入的檔案。
   本機替換只影響自己的副本。
   工具鏈、上游套件與前端分開提供，未承諾重新編譯後位元完全一致。

Replicad 1.2.2 發行檔內嵌 Flatbush 4.6.2、Flatqueue 3.1.0、opentype.js 2.0.0
（含 tiny-inflate 1.0.3）及 Rolldown 1.2.4 執行期片段。下方依實際隨附版本列示。
Tau 使用 FreeType 2.13.0 標頭，Emscripten FreeType port 另使用 2.13.3 與 zlib 1.3.2。
Port 為建置依賴，未逐一確認所有程式碼是否留在成品中。
Portions of this software are copyright © 2024 The FreeType Project (www.freetype.org).
All rights reserved.

原始碼與建置資料 ｜ 本站下載位置、SHA-256、上游來源
"""


def digest(path, algorithm="sha256"):
    with path.open("rb") as src:
        return hashlib.file_digest(src, algorithm).hexdigest()


def fetch(url, dst):
    for attempt in range(3):
        dst.seek(0)
        dst.truncate()
        try:
            with urllib.request.urlopen(url, timeout=120) as response:
                shutil.copyfileobj(response, dst, 256 * 1024)
                length = response.headers.get("Content-Length")
                if length and dst.tell() != int(length):
                    raise OSError("incomplete download")
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def small(url):
    dst = io.BytesIO()
    fetch(url, dst)
    return dst.getvalue()


def wrappers(path):
    # The monorepo tarball also contains binaries and unrelated apps. Keep original
    # sources, tests, templates, build config, interfaces and notices, verbatim.
    files = ["LICENSE", "README.md", "package.json", "build-source/defaults.yml"]
    for mode in ("single", "multi"):
        files += [f"build-{folder}/custom_build_{mode}.yml" for folder in ("source", "config")]
    files += [f"build-config/wrappers/{name}.cpp" for name in
              ("shape-hasher", "shape-caster", "mesh-extractor", "edge-mesh-extractor", "brep-io", "geom2d-io")]
    files += [f"__tests__/{name}.test.mjs" for name in ("memory", "mesh-extractors")]
    with tarfile.open(path, "w:gz") as out:
        for name in files + ["dist/replicad_single.d.ts"]:
            data = ((NODE / "replicad-opencascadejs" / name).read_bytes()
                    if name.startswith("dist/") else small(BASE + name))
            if not data or data.lstrip().lower().startswith(b"<!doctype html"):
                raise ValueError(name)
            info = tarfile.TarInfo("replicad-opencascadejs-1.2.1/" + name)
            info.size = len(data)
            out.addfile(info, io.BytesIO(data))
    return files


def members(path, names):
    data = {}
    if path.suffix == ".zip":
        with zipfile.ZipFile(path) as src:
            for entry in src.namelist():
                key = entry.partition("/")[2]
                if key in names:
                    data[key] = src.read(entry)
    else:
        with tarfile.open(path, "r|gz") as src:
            for entry in src:
                key = entry.name.partition("/")[2]
                if key in names and entry.isfile():
                    data[key] = src.extractfile(entry).read()
                    if len(data) == len(names):
                        break
    if set(data) != set(names):
        raise ValueError(f"{path}: missing {set(names) - set(data)}")
    return data


def main():
    local = {"replicad": "1.2.2", "replicad-opencascadejs": "1.2.1", "opentype.js": "2.0.0",
             "three": "0.188.0", "@fontsource/ibm-plex-mono": "6.0.1", "@fontsource/ibm-plex-sans": "6.0.1"}
    notices = {}
    for name, version in local.items():
        folder = NODE / name
        if json.loads((folder / "package.json").read_bytes())["version"] != version:
            raise ValueError(f"Recheck notices for {name}")
        notices[f"{name} {version}"] = (folder / "LICENSE").read_bytes()
    for name, expected in WASM.items():
        if digest(NODE / "replicad-opencascadejs/dist" / name) != expected:
            raise ValueError(f"Recheck corresponding source for {name}")
    for name in ("flatbush@4.6.2", "flatqueue@3.1.0", "tiny-inflate@1.0.3", "rolldown@1.2.4"):
        data = small(f"https://cdn.jsdelivr.net/npm/{name}/LICENSE")
        if b"Copyright" not in data or b"Permission" not in data:
            raise ValueError(name)
        notices[name] = data
    OUT.mkdir(parents=True, exist_ok=True)
    index = [INTRO]
    with tempfile.TemporaryDirectory(dir=OUT.parent) as tmp:
        path = Path(tmp) / "replicad-opencascadejs-1.2.1.tar.gz"
        print("Preparing", path.name, flush=True)
        files = wrappers(path)
        data = members(path, files)
        if json.loads(data["package.json"])["version"] != "1.2.1":
            raise ValueError(path)
        index.append(f"/sources/{path.name}\nSHA-256 {digest(path)}\n{BASE}\n")
        path.replace(OUT / path.name)
        for name, route, names in ARCHIVES:
            url = "https://codeload.github.com/" + route
            path = OUT / name
            if not path.is_file():
                path = Path(tmp) / name
                print("Preparing", name, flush=True)
                with path.open("wb") as dst:
                    fetch(url, dst)
            if name in PORT_HASHES and digest(path, "sha512") != PORT_HASHES[name]:
                raise ValueError(f"Port archive checksum mismatch for {name}")
            for key, data in members(path, names).items():
                if key not in ("DEPS.json", "Dockerfile", "build-wasm.sh"):
                    notices[f"{name} / {key}"] = data
            index.append(f"/sources/{name}\nSHA-256 {digest(path)}\n{url}\n")
            if path.parent != OUT:
                path.replace(OUT / name)
        seen = {}
        for label, data in notices.items():
            index.append(f"\n========== {label} ==========\n")
            if data in seen:
                index.append(f"授權全文同上方 {seen[data]}。\n")
            else:
                index.append(data.decode("utf-8-sig").rstrip() + "\n")
                seen[data] = label
        path = Path(tmp) / "notices.txt"
        path.write_text("\n".join(index), encoding="utf-8")
        path.replace(OUT / path.name)
    print("Notices and source bundles ready. Stage /sources/frontend.tar separately.")


if __name__ == "__main__":
    main()
