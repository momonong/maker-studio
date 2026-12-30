# Maker Studio · Show & Share

Maker Studio 0.2.0 opens a new tab from the workspace's Show & Share dialog. The authenticated registry at `/showcases.json` supplies names and relative paths, never the editor's model. Only the exact registered presentation path accepts anonymous GET or HEAD. The optional Node account server is not used. External hosts can use this link.

```html
<a id="leafclick-show" target="_blank" rel="noopener noreferrer"
   href="https://maker.momonong.me/showcase/leafclick/">Show &amp; Share</a>
```

To pass the current design, serve the included `leafclick-link.mjs` at the path below. Update the link whenever the selection changes.

```html
<script type="module">
  import {configureLeafClickLink} from '/leafclick-link.mjs'
  configureLeafClickLink(document.querySelector('#leafclick-show'), {
    body:'#9ACFB9', left:'#F6F3E9', right:'#FF9861',
    finish:'clear', height:'normal', switch:'brown'
  })
</script>
```

For a custom button, call `shareURL(selection)` to get the same public link. The options are `clear / frost / solid` for finish, `normal / low` for height and `brown / red / blue / silent` for switches. Unspecified fields use the defaults.

To self-host, serve just `showcase/leafclick/index.html` at `/showcase/leafclick/`. To point shared links there, set `publicShowcase` in `src/leafclick/share.js` to that full public URL and run `npm run package` again. Keep your existing homepage and sign-in routes in place.


## Add a presentation

1. Register the project ID, display name and both descriptions in `studio/showcases.py`. Keep IDs lowercase and URL-safe. Build a standalone `showcase/<id>/dist/showcase/<id>/index.html` with a matching data-showcase marker and a single bundled script. Embed all presentation assets and third-party notices.
2. Validate and encode only the project's public design options. Accept no workspace filename, session, arbitrary URL or arbitrary HTML. Restrict script execution to the packaged digest and disable network connections. Do not serve a source directory.
3. Add tests for the project route, allowed choices and anonymous interaction. Review the built HTML and the intended public hostname before enabling it. A local preview also generates links to the canonical public hostname.

LeafClick retains the six-field v0.2.0 fragment, for example `#leaf=9acfb9-f6f3e9-ff9861-clear-low-red`. Existing links still address their original host. Reusing the fragment on this route restores the same settings. No old host or account data is migrated.
