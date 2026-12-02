const pluginEsX = require("eslint-plugin-es-x");
const eslintPluginPrettierRecommended = require("eslint-plugin-prettier/recommended");

const es2022 = pluginEsX.configs["flat/restrict-to-es2022"];

module.exports = [
    {
        ignores: ["dist/**", "node_modules/**", "statistics/**"],
    },
    {
        ...es2022,
        files: ["src/**/*.js"],
        languageOptions: {
            globals: {
                window: "readonly",
                self: "readonly",
            },
        },
        rules: {
            ...es2022.rules,
            "no-restricted-globals": [
                "error",
                {
                    globals: [
                        {
                            name: "structuredClone",
                            message: "structuredClone requires Chrome and Edge 98 or later.",
                        },
                    ],
                    checkGlobalObject: true,
                },
            ],
        },
    },
    {
        files: ["build/**/*.js", "eslint.config.js"],
        languageOptions: {
            sourceType: "commonjs",
        },
    },
    eslintPluginPrettierRecommended,
];
