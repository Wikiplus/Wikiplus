const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const { version: VERSION } = require("../package.json");
// Target ES2022 and widely deployed browsers (covers Win7 Chrome 109 / Edge 109 /
// Firefox 115 ESR, HarmonyOS 4.x Chromium 99, Sogou/QQ Chromium 94+, and iOS 15.4+).
const target = ["es2022", "chrome94", "firefox100", "safari15.4", "ios15.4"];

const isWatch = process.argv.includes("--watch");
const isProd = !isWatch && !process.argv.includes("--dev");

/**
 * Transform CSS imports into runtime `<style>` injection without rewriting `url(...)`.
 * @param {boolean} minify
 * @returns {import("esbuild").Plugin}
 */
const inlineCssPlugin = (minify) => ({
    name: "inline-css",
    setup(build) {
        build.onLoad({ filter: /\.css$/ }, async (args) => {
            const raw = await fs.promises.readFile(args.path, "utf8");
            const { code } = await esbuild.transform(raw, {
                loader: "css",
                target,
                minify,
            });
            return {
                contents: [
                    'const style = document.createElement("style");',
                    `style.textContent = ${JSON.stringify(code.trim())};`,
                    "document.head.appendChild(style);",
                ].join("\n"),
                loader: "js",
            };
        });
    },
});

const options = {
    entryPoints: [path.resolve(__dirname, "../src/index.js")],
    bundle: true,
    format: "iife",
    platform: "browser",
    target,
    sourcemap: true,
    minify: isProd,
    legalComments: "none",
    banner: {
        js: `/*! Wikiplus - ${VERSION} */`,
    },
    outfile: path.resolve(__dirname, "../dist", isProd ? "Main.js" : "Main.development.js"),
    plugins: [inlineCssPlugin(isProd)],
};

(async () => {
    if (isWatch) {
        const ctx = await esbuild.context(options);
        await ctx.watch();
        console.log("Watching for changes...");
    } else {
        await esbuild.build(options);
        console.log(`Built ${path.relative(process.cwd(), options.outfile)}`);
    }
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
