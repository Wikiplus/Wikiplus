const pluginEsX = require("eslint-plugin-es-x");
const eslintPluginPrettierRecommended = require("eslint-plugin-prettier/recommended");

module.exports = [
    {
        ignores: ["dist/**", "node_modules/**", "statistics/**"],
    },
    {
        ...pluginEsX.configs["flat/restrict-to-es2022"],
        files: ["src/**/*.js"],
    },
    {
        files: ["build/**/*.js", "eslint.config.js"],
        languageOptions: {
            sourceType: "commonjs",
        },
    },
    eslintPluginPrettierRecommended,
];
