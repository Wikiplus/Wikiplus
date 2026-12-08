import en from "../../languages/en.json";
import enGb from "../../languages/en-gb.json";
import zhHans from "../../languages/zh-hans.json";
import zhHant from "../../languages/zh-hant.json";
import zhHk from "../../languages/zh-hk.json";

const bundledLanguages = {
    en,
    "en-gb": enGb,
    "zh-hans": zhHans,
    "zh-hant": zhHant,
    "zh-hk": zhHk,
};
const languageFallbacks = new Map([
    ["zh-hk", ["zh-hant", "zh-hans"]],
    ["zh-hant", ["zh-hans"]],
    ["id", ["id-id"]], // Use a cached legacy pack while the renamed pack is loading.
]);
const baseLanguages = new Set(["id", "ja", "ka", "ur", "vi"]);

function normalizeLanguage(language) {
    const requested = String(language).trim().toLowerCase().replaceAll("_", "-");
    const [base, variant, region] = requested.split("-");
    if (base === "en") {
        const englishRegion = variant === "latn" ? region : variant;
        if (englishRegion === "gb" || englishRegion === "uk") {
            return "en-gb";
        }
        return "en";
    }
    if (base === "zh") {
        if (/^zh-(?:hant-)?(?:hk|mo)(?:-|$)/.test(requested)) {
            return "zh-hk";
        }
        return variant === "hant" || variant === "tw" ? "zh-hant" : "zh-hans";
    }
    return baseLanguages.has(base) ? base : requested || "en";
}

class I18n {
    language;
    i18nData = Object.assign(Object.create(null), bundledLanguages);
    languageRetryAt = new Map();
    constructor() {
        let language;
        try {
            language =
                JSON.parse(localStorage.Wikiplus_Settings)?.language ||
                window?.navigator?.language ||
                "en";
        } catch {
            language = window?.navigator?.language || "en";
        }
        this.language = normalizeLanguage(language);
        // Merge with localStorage i18n cache
        try {
            const i18nCache = JSON.parse(localStorage.getItem("Wikiplus_i18nCache"));
            if (i18nCache && typeof i18nCache === "object") {
                for (const [key, entries] of Object.entries(i18nCache)) {
                    if (
                        !(key in this.i18nData) &&
                        entries &&
                        typeof entries === "object" &&
                        !Array.isArray(entries)
                    ) {
                        this.i18nData[key] = entries;
                    }
                }
            }
        } catch {
            // A stale or unavailable cache can be ignored.
        }
    }
    translate(key, placeholders = []) {
        const translation = this.i18nData[this.language]?.[key];
        if (typeof translation !== "string" && !Object.hasOwn(bundledLanguages, this.language)) {
            this.loadLanguage(this.language);
        }

        const fallbacks = languageFallbacks.get(this.language) ?? [this.language.split("-")[0]];
        let result =
            [translation, ...fallbacks.map((code) => this.i18nData[code]?.[key]), en[key]].find(
                (message) => typeof message === "string",
            ) ?? key;

        if (placeholders.length > 0) {
            placeholders.forEach((placeholder, index) => {
                result = result.replace(`$${index + 1}`, () => placeholder);
            });
        }
        return result;
    }
    async loadLanguage(language) {
        if (!language || Date.now() < (this.languageRetryAt.get(language) ?? 0)) {
            return;
        }
        // Suppress duplicate requests while loading or after a definitive response.
        this.languageRetryAt.set(language, Infinity);
        let entries;
        try {
            const response = await fetch(
                `https://wikiplus-app.com/languages/get.php?lang=${encodeURIComponent(language)}`,
            );
            if (response.status === 404) {
                return;
            }
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const text = await response.text();
            if (text.trim() === "?") {
                return;
            }
            entries = JSON.parse(text);
            if (!entries || entries.__language !== language) {
                throw new Error("Invalid language response");
            }
        } catch {
            // Retry transient failures on a later translation call.
            this.languageRetryAt.set(language, Date.now() + 5000);
            return;
        }
        this.i18nData[language] = entries;
        try {
            localStorage.setItem("Wikiplus_i18nCache", JSON.stringify(this.i18nData));
        } catch {
            // In-memory translations still work when storage is unavailable.
        }
    }
}

export default new I18n();
