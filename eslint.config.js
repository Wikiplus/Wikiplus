const eslintPluginPrettierRecommended = require("eslint-plugin-prettier/recommended");

module.exports = [
    {
        ignores: ["dist/**", "node_modules/**", "statistics/**"],
    },
    {
        files: ["build/**/*.js", "eslint.config.js"],
        languageOptions: {
            sourceType: "commonjs",
        },
    },
    eslintPluginPrettierRecommended,
];
