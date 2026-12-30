# LeafClick · Maker Studio

[Open Show & Share](https://maker.momonong.me/showcase/leafclick/) · [Add a link to your workspace](INTEGRATION.md)

LeafClick is an interactive example of a two-key Bluetooth page turner. Choose a case material, color each keycap, and compare standard and low-profile switches. Drag the device to rotate it. Tap a key or use the keyboard arrows to turn pages. The book button opens a short sample.

**Maker Studio 0.2.0** includes the original model and controls, with Traditional Chinese by default and an English switch. The language preference stays in this browser. Existing design links and locally saved favorites still work.

## Show & Share

Pick the case or a keycap and type a HEX color such as `#9ACFB9`, `9acfb9` or `#ABC`. Press Enter or leave the field to apply it. Escape cancels the edit.

Choose **Show & Share** to copy a link, scan a QR code, or download a PNG with the three color codes. Anyone with a link can try a variation and share it back. Only the three colors, material, switch height and switch type travel in the URL fragment. Each browser keeps its own favorites. The public page needs no account.

The model and the sounds simulate the design. Actual switch feel, tolerances, electronics and keycap fit need a physical prototype. The page does not connect to a reader. Devices without WebGL 2 get three fixed views.

## Build and test

Run these commands in the LeafClick directory with [Node.js 22 or 24](https://nodejs.org/).

```sh
npm ci
npm test
npm run package
./maker showcase
```

Open [the local showcase](http://127.0.0.1:3000/). On Windows, use `node server/run.mjs --showcase` for the last step. You can also open `dist/showcase/leafclick/index.html` directly. The build embeds the assets and license notices. The integration bundle is in `dist/integration/`.

## Optional local accounts

These scripts belong to the standalone reference. Maker Studio uses its existing authentication and never starts this server in production.

For a private copy of this example, run the commands below after building. Replace `reader` with your local username and enter a unique password of 12 to 256 characters at the hidden prompts.

```sh
./maker account add reader
./maker start
```

On Windows, use `node scripts/accounts.mjs add reader` followed by `node server/run.mjs`. Sign in at [localhost](http://127.0.0.1:3000/). Press Ctrl+C to stop. Set `PORT` to change the port.

```sh
./maker account list
./maker account passwd reader
./maker account disable reader
./maker account enable reader
```

Only the local server uses these accounts. They are independent of ChatGPT, Sites and GitHub. Passwords use salted scrypt hashes in `.maker-data/accounts.json`. Keep the directory private. To relocate it, set the same `MAKER_DATA_DIR` for all commands and give the directory mode 0700. Restarting the server drops sessions. Sessions last at most 12 hours. Password changes and disabling an account invalidate existing sessions on the next request. A loaded page can still run locally.

## Hosting

The server binds to loopback. For a private HTTPS reverse proxy, set `MAKER_ORIGIN` to the site's HTTPS origin and proxy to the local port. The showcase route stays open to guests. Keep account data and the project directory outside publicly served files.

For an optional temporary public demo, install [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) and run `./maker share`. This exposes only the showcase through Cloudflare. Ctrl+C ends the temporary URL. Shared links still use the configured public destination.
