import assert from "node:assert/strict";
import test from "node:test";
import { canQuickEditLink, getEditConflictParams, parseEditUrl } from "../src/utils/helpers.js";

globalThis.location = new URL("https://wiki.example/wiki/Article");

function canOffer(link) {
    return canQuickEditLink(parseEditUrl(link, "/wiki/$1"), "Local_article");
}

test("same-page numbered sections retain Quick Edit despite space/underscore differences", () => {
    assert.equal(canOffer("/w/index.php?title=Local+article&action=edit&section=2"), true);
    assert.equal(canOffer("/w/index.php?title=Local_article&action=edit&section=0"), true);
});

test("cross-page, transcluded, and ambiguous sections do not get another edit entry", () => {
    for (const link of [
        "/w/index.php?title=Template%3AExample&action=edit&section=T-2&oldid=42#heading",
        "/wiki/Other?action=edit&vesection=2",
        "/w/index.php?title=Local_article&action=edit&section=T-2",
        "/w/index.php?title=Local_article&action=edit&section=T-",
        "/w/index.php?title=Local_article&action=edit&section=new",
        "/w/index.php?title=Local_article&action=edit&section=heading",
    ]) {
        assert.equal(canOffer(link), false);
    }
});

test("same-origin whole-page edits still get Quick Edit; external or non-edit links do not", () => {
    assert.equal(canOffer("/w/index.php?title=Other&action=edit"), true);
    assert.equal(
        canOffer("https://other.example/w/index.php?title=Other&action=edit&section=1"),
        false,
    );
    assert.equal(canOffer("/wiki/Local_article"), false);
});

test("exact revision replaces timestamp on ordinary edits but legacy timestamp mode remains", () => {
    const timestamp = "2026-12-16T12:00:00Z";
    assert.deepEqual(getEditConflictParams({ baseRevisionId: 123, timestamp }), { baserevid: 123 });
    assert.deepEqual(getEditConflictParams({ timestamp }), { basetimestamp: timestamp });
    assert.deepEqual(getEditConflictParams({}), {});
});

test("quick-edit save forwards the exact loaded revision and preserves historical and new-page modes", async (t) => {
    const { build } = await import("esbuild");
    const mw = { config: { get: () => "/w" } };
    globalThis.mw = mw;
    globalThis.window = { mw };
    t.after(() => {
        delete globalThis.mw;
        delete globalThis.window;
    });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (_url, options) => {
        calls.push(Object.fromEntries(options.body));
        return Response.json({ edit: { result: "Success" } });
    });
    const { outputFiles } = await build({
        entryPoints: ["src/core/page.js"],
        bundle: true,
        platform: "node",
        format: "esm",
        write: false,
    });
    const { default: Page } = await import(
        `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`
    );
    const page = new Page({ title: "Article", revisionId: 123 });
    page.timestamp = "2026-12-16T12:00:00Z";
    page.editToken = "test token";
    const draft = { content: "Section text", config: { section: 2 } };

    await page.edit(draft, { useRevisionBase: true });
    assert.equal(calls[0].baserevid, "123");
    assert.equal(calls[0].basetimestamp, undefined);
    assert.equal(calls[0].section, "2");

    await page.edit(draft);
    assert.equal(calls[1].baserevid, undefined);
    assert.equal(calls[1].basetimestamp, page.timestamp);

    const fresh = new Page({ title: "New article" });
    fresh.editToken = "test token";
    await fresh.edit({ content: "New page text" }, { useRevisionBase: true });
    assert.equal(calls[2].createonly, "true");
    assert.equal(calls[2].baserevid, undefined);
    assert.equal(calls[2].basetimestamp, undefined);
});
