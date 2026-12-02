Wikiplus 
========

A Mediawiki front-end add-on based on jQuery.

More Information
----------------

<https://zh.moegirl.org/User:妹空酱/Wikiplus>

## Development

Use Node.js 22.23+ on the 22.x line, 24.18+ on the 24.x line, or 26.4+.
Run `npm ci` to install dependencies,
`npm run lint` to lint, and `npm run build` to build `dist/Main.js`.
Run `npm run watch` to rebuild `dist/Main.development.js` as you edit.

Wikiplus targets MediaWiki 1.35+ and ES2022 browsers (Chrome/Edge 94+, Firefox 100+, Safari 15.4+,
iOS 15.4+), covering Windows 7 final releases (Chrome/Edge 109, Firefox 115 ESR), HarmonyOS 4.x
(Chromium 99), and iOS 15 devices. `esbuild` handles syntax lowering and `eslint-plugin-es-x`
enforces the ES2022 JavaScript language and built-in API baseline for `src/`.
Check browser APIs separately against the supported browser versions.

## LICENSE

This work is dual-licensed under Apache 2.0 and CC BY-SA 3.0. You can choose one of them to use this work.
