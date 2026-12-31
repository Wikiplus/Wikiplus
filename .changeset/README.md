# 本仓库中的 Changesets 使用说明

本仓库使用 [Changesets](https://github.com/changesets/changesets) 管理发布说明、版本号与 npm 发布流程。

## 快速开始

1. 在仓库根目录执行 `npm run changeset`
2. 选择 `wikiplus-core`（本仓库唯一的包）
3. 选择合适的版本类型：`patch`、`minor` 或 `major`
4. 写一段简洁的中文说明，描述这次变更对使用者的影响
5. 将生成的 `.changeset/*.md` 文件与相关改动一起提交

## 仓库特定规则

- 基线分支是 `dev`
- 包按 public npm package 发布
- Changesets 不会自动提交版本更新结果，版本提交由发布流程处理

## 什么情况下需要写 changeset

新功能、缺陷修复、不兼容变更，以及任何会体现在 `dist/Main.js` 里的改动都需要。
仅影响 CI、工具链或仓库维护、不会进入发布包的改动（例如只改 `.github/workflows/`）不需要。

## 版本号的同步

版本号同时存在于三处：`package.json`、`package-lock.json`，以及 `src/utils/constants.js`
里的 `version` 字段（运行时读取的版本号）。发布流程在生成 release PR 时通过 `npm run version`
一并同步这三处；CI 用 `node build/sync-version.js --check` 校验它们是否一致，不要手工只改其中一处。

## 发布流程

- 通过常规 PR 流程将 changeset 合并到 `dev`
- 发布工作流会执行 `changesets/action`
- 如果存在待处理的发布说明，工作流会创建或更新 release PR
- 如果存在已经版本化但尚未发布的包，工作流会执行 `npm run release`

release PR 需要手动合并。合并后再次触发的工作流才会真正发布：

- npm 发布使用内置的 `changeset publish`，它只发布 registry 上尚不存在的版本，
  所以没有 changeset 的普通 push 反复触发也是安全的
- npm 凭据来自 Trusted Publishing（OIDC），不使用 `NPM_TOKEN`
- 发布后推送 `vX.Y.Z` 格式的 git tag（Changesets 对单包仓库的固定格式），
  并创建 GitHub Release，正文取自 `CHANGELOG.md`
- `dist/Main.js` 与 `dist/Main.js.map` 会作为附件挂到该 Release 上

发布因配置问题失败后，修复配置再重跑同一个 workflow 即可，已完成的步骤不会重复执行。
