import zh from "../../languages/zh-cn.json";
import en from "../../languages/en-us.json";

class I18n {
    language;
    i18nData = {};
    sessionUpdateLog = [];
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
        this.language = String(language).toLowerCase();
        // Preload 2 languages
        this.i18nData["zh-cn"] = zh;
        this.i18nData["en-us"] = en;
        // Merge with localStorage i18n cache
        try {
            const i18nCache = JSON.parse(localStorage.getItem("Wikiplus_i18nCache"));
            if (i18nCache && typeof i18nCache === "object") {
                for (const key of Object.keys(i18nCache)) {
                    if (key !== "zh-cn" && key !== "en-us") {
                        this.i18nData[key] = i18nCache[key];
                    }
                }
            }
        } catch {
            // Fail to parse i18n cache, reset
            localStorage.setItem("Wikiplus_i18nCache", "{}");
        }
    }
    resolveLanguage(language) {
        if (!language) {
            return "en-us";
        }
        if (language in this.i18nData) {
            return language;
        }
        if (language.startsWith("zh")) {
            if (
                language === "zh-tw" ||
                language === "zh-hk" ||
                language === "zh-mo" ||
                language.startsWith("zh-hant")
            ) {
                return "zh-tw" in this.i18nData ? "zh-tw" : "zh-cn";
            }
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

        let result = String(
            this.i18nData[resolvedLang]?.[key] ?? this.i18nData["en-us"]?.[key] ?? key,
        );

        if (placeholders.length > 0) {
            placeholders.forEach((placeholder, index) => {
                result = result.replace(`$${index + 1}`, placeholder);
            });
        }
        return result;
    }
    async loadLanguage(language) {
        if (!language || this.sessionUpdateLog.includes(language)) {
            // Has been updated this session.
            return;
        }
        this.sessionUpdateLog.push(language);
        try {
            const response = await (
                await fetch(`https://wikiplus-app.com/languages/get.php?lang=${language}`)
            ).json();
            if (!response || typeof response !== "object" || !response.__language) {
                return;
            }
            const nowVersion = localStorage.getItem("Wikiplus_LanguageVersion") || "000";
            if (response.__version !== nowVersion || !(language in this.i18nData)) {
                // Language get updated
                console.info(`Update ${language} support to version ${response.__version}`);
                this.i18nData[language] = response;
                // Update localStorage cache
                localStorage.setItem("Wikiplus_i18nCache", JSON.stringify(this.i18nData));
            }
        } catch {
            // Unsupported language
        }
    }
}

export default new I18n();
