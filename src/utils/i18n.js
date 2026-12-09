import en from "../../languages/en.json";
import enGb from "../../languages/en-gb.json";
import id from "../../languages/id.json";
import ja from "../../languages/ja.json";
import ka from "../../languages/ka.json";
import ur from "../../languages/ur.json";
import vi from "../../languages/vi.json";
import zhHans from "../../languages/zh-hans.json";
import zhHant from "../../languages/zh-hant.json";
import zhHk from "../../languages/zh-hk.json";

const bundledLanguages = {
    en,
    "en-gb": enGb,
    id,
    ja,
    ka,
    ur,
    vi,
    "zh-hans": zhHans,
    "zh-hant": zhHant,
    "zh-hk": zhHk,
};
const languageFallbacks = new Map([
    ["zh-hk", ["zh-hant", "zh-hans"]],
    ["zh-hant", ["zh-hans"]],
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
    }
    translate(key, placeholders = []) {
        const translation = this.i18nData[this.language]?.[key];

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
}

export default new I18n();
