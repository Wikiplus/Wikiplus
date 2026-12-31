import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import syncVersion from "../build/sync-version.js";

const { collectDrift, main, replaceVersion, syncConstants } = syncVersion;

/**
 * Build a throwaway project that mirrors the three places the version lives in.
 * Every field defaults to the package.json version so tests only name what drifted.
 */
function makeProject(t, versions = {}) {
    const version = versions.package ?? "1.2.3";
    const root = mkdtempSync(path.join(tmpdir(), "wikiplus-sync-version-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(path.join(root, "src/utils"), { recursive: true });
    writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: "wikiplus-core", version }));
    writeFileSync(
        path.join(root, "src/utils/constants.js"),
        `class Constants {\n    version = "${versions.constants ?? version}";\n}\n`,
    );
    writeFileSync(
        path.join(root, "package-lock.json"),
        JSON.stringify({
            name: "wikiplus-core",
            version: versions.lock ?? version,
            packages: { "": { name: "wikiplus-core", version: versions.lockRoot ?? version } },
        }),
    );
    return root;
}

test("replaceVersion rewrites only the class field", () => {
    const source = 'class Constants {\n    version = "1.0.0";\n    get isArticle() {\n        return true;\n    }\n}\n';
    assert.equal(replaceVersion(source, "2.0.0"), source.replace('"1.0.0"', '"2.0.0"'));
});

test("replaceVersion is a no-op when the version already matches", () => {
    const source = 'class Constants {\n    version = "1.0.0";\n}\n';
    assert.equal(replaceVersion(source, "1.0.0"), source);
});

test("replaceVersion rejects sources without exactly one version field", () => {
    assert.throws(() => replaceVersion("class Constants {\n}\n", "2.0.0"), /exactly one/);
    assert.throws(() => replaceVersion('version = "1.0.0";\nversion = "1.0.0";', "2.0.0"), /exactly one/);
});

test("collectDrift is silent when every copy of the version agrees", (t) => {
    assert.deepEqual(collectDrift(makeProject(t)), []);
});

test("collectDrift names each stale copy of the version", (t) => {
    const root = makeProject(t, { constants: "1.0.0", lock: "1.0.0", lockRoot: "1.0.0" });
    const problems = collectDrift(root);
    assert.equal(problems.length, 3);
    assert.match(problems[0], /src\/utils\/constants\.js.*\b1\.0\.0\b.*\b1\.2\.3\b/);
    assert.match(problems[1], /package-lock\.json.*"version".*\b1\.0\.0\b/);
    assert.match(problems[2], /package-lock\.json.*packages\[""\]\.version.*\b1\.0\.0\b/);
});

test("collectDrift reports each lockfile field independently", (t) => {
    assert.equal(collectDrift(makeProject(t, { lockRoot: "1.0.0" })).length, 1);
    assert.equal(collectDrift(makeProject(t, { lock: "1.0.0" })).length, 1);
});

test("syncConstants rewrites constants.js once and then leaves it alone", (t) => {
    const root = makeProject(t, { constants: "1.0.0" });
    const file = path.join(root, "src/utils/constants.js");
    const before = readFileSync(file, "utf8");
    assert.equal(syncConstants(root), true);
    const after = readFileSync(file, "utf8");
    assert.equal(after, before.replace('"1.0.0"', '"1.2.3"'));
    assert.equal(syncConstants(root), false);
    assert.equal(readFileSync(file, "utf8"), after);
});

test("main --check exits non-zero until the drift is fixed", (t) => {
    const root = makeProject(t, { constants: "1.0.0", lock: "1.0.0", lockRoot: "1.0.0" });
    assert.equal(main(["--check"], root), 1);
    assert.equal(main([], root), 0);
    assert.equal(main(["--check"], root), 1);
    writeFileSync(
        path.join(root, "package-lock.json"),
        JSON.stringify({ version: "1.2.3", packages: { "": { version: "1.2.3" } } }),
    );
    assert.equal(main(["--check"], root), 0);
});
