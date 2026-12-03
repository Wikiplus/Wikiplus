import zh from "../../languages/zh-cn.json";
import zhTw from "../../languages/zh-tw.json";
import en from "../../languages/en-us.json";

class I18n {
    language;
    i18nData = Object.create(null);
    languageRetryAt = new Map();
    constructor() {
        let language;
        try {
            language =
                JSON.parse(localStorage.Wikiplus_Settings)?.language ||
                window?.navigator?.language ||
                "en-us";
        } catch {
            language = window?.navigator?.language || "en-us";
        }
        const requestedLanguage = String(language).toLowerCase();
        if (/^zh-(?:hk|mo|hant)(?:-|$)/.test(requestedLanguage)) {
            this.language = "zh-tw";
        } else if (requestedLanguage.startsWith("ja-")) {
            this.language = "ja";
        } else {
            this.language = requestedLanguage;
        }
        // Preload the default languages and Traditional Chinese.
        this.i18nData["zh-cn"] = zh;
        this.i18nData["zh-tw"] = zhTw;
        this.i18nData["en-us"] = en;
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
    resolveLanguage(language) {
        if (!language) {
            return "en-us";
        }
        if (language in this.i18nData) {
            return language;
        }
        if (language === "zh" || language.startsWith("zh-")) {
            return "zh-cn";
        }
        if (language === "en" || language.startsWith("en-")) {
            return "en-us";
        }
        const base = language.split("-")[0];
        if (base) {
            const matched = Object.keys(this.i18nData).find(
                (key) => key === base || key.startsWith(`${base}-`),
            );
            if (matched) {
                return matched;
            }
        }
        return "en-us";
    }
    translate(key, placeholders = []) {
        const resolvedLang = this.resolveLanguage(this.language);
        if (!(this.language in this.i18nData)) {
            this.loadLanguage(this.language);
        } else if (resolvedLang === this.language && !(key in this.i18nData[resolvedLang])) {
            // try update language version
            this.loadLanguage(this.language);
        }

        const translation = this.i18nData[resolvedLang]?.[key];
        let result = typeof translation === "string" ? translation : (en[key] ?? key);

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
