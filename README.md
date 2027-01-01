Wikiplus 
========

A Mediawiki front-end add-on based on jQuery.

More Information
----------------

<https://zh.moegirl.org/User:妹空酱/Wikiplus>

## Development

Use Node.js 22.23+ on the 22.x line, 24.18+ on the 24.x line, or 26.4+.
Run `npm ci` to install dependencies,
`npm run lint` to lint, `npm test` to run tests, and `npm run build` to build `dist/Main.js`.
Run `npm run watch` to rebuild `dist/Main.development.js` as you edit.

Wikiplus targets MediaWiki 1.35+ and ES2022 browsers (Chrome/Edge 94+, Firefox 100+, Safari 15.4+,
iOS 15.4+), covering Windows 7 final releases (Chrome/Edge 109, Firefox 115 ESR), HarmonyOS 4.x
(Chromium 99), and iOS 15 devices. `esbuild` handles syntax lowering and `eslint-plugin-es-x`
enforces the ES2022 JavaScript language and built-in API baseline for `src/`.
Check browser APIs separately against the supported browser versions.

## Releasing

Releases are managed with [Changesets](https://github.com/changesets/changesets). In a PR that
changes user-visible behaviour, run `npm run changeset` and commit the generated `.changeset/*.md`
with it. Merging the PR opens a release PR; merging that publishes `wikiplus-core` to npm, tags
`vX.Y.Z`, and creates the GitHub Release with `dist/Main.js` attached. See
[`.changeset/README.md`](.changeset/README.md) for details (in Chinese).

## Quick edit hooks

Both hooks receive `($dialog, pageInfo)`. The first argument is a jQuery object
wrapping the quick edit dialog. The original editor textarea is available as
`$dialog.find("#Wikiplus-Quickedit")[0]`. The second argument is a read-only
object with the `pageName` and `contentModel` of the edit target and `section`
(a MediaWiki section identifier string, or `null` for a whole-page edit).
For transcluded sections and quick edit links, the page information refers
to the page being edited.

- `wikiplus.quickEdit.open` fires after Wikiplus inserts the dialog, fills the
  editor and summary, and binds the controls.
- `wikiplus.quickEdit.close` fires after Wikiplus removes the dialog via Back,
  ×, Escape (when enabled), or replacement by another Wikiplus dialog. It
  receives the same dialog and page info as the open hook. Discard confirmation
  appears only for unsaved changes, and a dialog cannot be closed or replaced
  while a save is pending. Saving successfully reloads the page.

MediaWiki replays the last call to each hook independently for new subscribers.
Check `$dialog[0].isConnected` before initializing a gadget in an open handler.
When handling close, look up the gadget instance by the dialog element, for
example in a `WeakMap` keyed by `$dialog[0]`. A late subscriber can receive
the close event for an earlier dialog while a newer dialog is open.

```js
mw.hook("wikiplus.quickEdit.open").add(($dialog, { pageName, section }) => {
    if ($dialog[0].isConnected) {
        console.log("Wikiplus is editing", pageName, section);
    }
});
```

## LICENSE

This work is dual-licensed under Apache 2.0 and CC BY-SA 3.0. You can choose one of them to use this work.
