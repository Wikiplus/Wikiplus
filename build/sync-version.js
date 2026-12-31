const fs = require("fs");
const path = require("path");

const CONSTANTS_FILE = "src/utils/constants.js";
// The runtime reads its version from this class field rather than from package.json,
// so a release must rewrite it in lockstep: a stale value means Wikiplus reports the
// wrong version to users.
const VERSION_FIELD = /^(\s*version\s*=\s*")([^"]+)(";)/gm;

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/**
 * Find the version class field in the constants source.
 * @param {string} source
 * @returns {RegExpMatchArray} the single `version = "...";` match
 */
const matchVersionField = (source) => {
    const matches = [...source.matchAll(VERSION_FIELD)];
    if (matches.length !== 1) {
        throw new Error(
            `Expected exactly one version field in ${CONSTANTS_FILE}, found ${matches.length}`,
        );
    }
    return matches[0];
};

/**
 * Swap the version class field for `version`, leaving the rest of the source untouched.
 * @param {string} source
 * @param {string} version
 * @returns {string}
 */
const replaceVersion = (source, version) => {
    matchVersionField(source);
    return source.replace(VERSION_FIELD, (_, start, _current, end) => `${start}${version}${end}`);
};

/**
 * List every copy of the version that disagrees with package.json.
 * `npm ci` does not validate the root version in package-lock.json, so nothing else
 * would catch a hand-edited bump that skipped the lockfile.
 * @param {string} rootDir
 * @returns {string[]} empty when everything agrees
 */
const collectDrift = (rootDir) => {
    const { version } = readJson(path.join(rootDir, "package.json"));
    const problems = [];
    const constants = fs.readFileSync(path.join(rootDir, CONSTANTS_FILE), "utf8");
    const current = matchVersionField(constants)[2];
    if (current !== version) {
        problems.push(`${CONSTANTS_FILE} has version ${current}, expected ${version}`);
    }
    const lock = readJson(path.join(rootDir, "package-lock.json"));
    const lockFields = [
        ['"version"', lock.version],
        ['packages[""].version', lock.packages?.[""]?.version],
    ];
    for (const [field, actual] of lockFields) {
        if (actual !== version) {
            problems.push(`package-lock.json ${field} is ${actual}, expected ${version}`);
        }
    }
    return problems;
};

/**
 * Rewrite constants.js to the package.json version.
 * @param {string} rootDir
 * @returns {boolean} whether the file was rewritten
 */
const syncConstants = (rootDir) => {
    const file = path.join(rootDir, CONSTANTS_FILE);
    const source = fs.readFileSync(file, "utf8");
    const { version } = readJson(path.join(rootDir, "package.json"));
    if (matchVersionField(source)[2] === version) {
        return false;
    }
    fs.writeFileSync(file, replaceVersion(source, version));
    return true;
};

/**
 * @param {string[]} argv arguments after the script path; `--check` reports drift instead of fixing it
 * @param {string} rootDir
 * @returns {number} process exit code
 */
const main = (argv, rootDir) => {
    if (argv.includes("--check")) {
        const problems = collectDrift(rootDir);
        for (const problem of problems) {
            console.error(problem);
        }
        return problems.length === 0 ? 0 : 1;
    }
    const updated = syncConstants(rootDir);
    console.log(updated ? `Updated ${CONSTANTS_FILE}` : `${CONSTANTS_FILE} is up to date`);
    return 0;
};

module.exports = { collectDrift, main, replaceVersion, syncConstants };

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2), path.resolve(__dirname, ".."));
}
