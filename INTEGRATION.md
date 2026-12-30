# Maker Studio · Show & Share

Use this link in your existing workspace to open the public interactive page. The host keeps its own layout, authentication and project data.

```html
<a id="leafclick-show" target="_blank" rel="noopener noreferrer"
   href="https://leafclick-showcase.morrischen2-9.chatgpt.site/">Show &amp; Share</a>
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
