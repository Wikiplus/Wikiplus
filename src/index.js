/**
 * Wikiplus
 * Eridanus Sora <sora@sound.moe>
 */
import Page from "./core/page";
import UI from "./core/ui";
import Notification from "./core/notification";
import Wiki from "./services/wiki";
import Settings from "./utils/settings";
import Log from "./utils/log";
import Constants from "./utils/constants";
import i18n from "./utils/i18n";
import "./wikiplus.css";

$(async () => {
    const Pages = {};
    let isCurrentPageEmpty = $(".noarticletext").length > 0 && Constants.articleId === 0;

    /**
     * Get page instance.
     * @param {*} params
     * @param {number} params.revisionId 页面修订版本号
     * @param {string} params.title 页面标题
     */
    const getPage = async ({ revisionId, title }) => {
        // Without a revision, each lookup must initialize the requested title independently.
        const cacheKey = revisionId ? `${revisionId}@${title}` : null;
        if (cacheKey !== null && Pages[cacheKey]) {
            return Pages[cacheKey];
        }
        const newPage = new Page({
            revisionId,
            title,
        });
        await newPage.init();
        if (cacheKey !== null) {
            Pages[cacheKey] = newPage;
        }
        return newPage;
    };

    Log.info(`Wikiplus now loading. Version: ${Constants.version}`);

    if (!window.mw) {
        console.log("Mediawiki JavaScript not loaded or not a Mediawiki website.");
        return;
    }
    await i18n.loadLanguage();
    if (!Constants.userGroups.includes("autoconfirmed")) {
        Notification.error(i18n.translate("not_autoconfirmed_user"));
        Log.info(i18n.translate("not_autoconfirmed_user"));
        return;
    }

    if (!Constants.isArticle || Constants.action !== "view") {
        Log.info(`Not an editable page. Stop initialization.`);
        return;
    }

    // Initialize current page 默认初始化当前页面
    window._WikiplusPages = Pages;
    const currentPageName = Constants.currentPageName;
    const revisionId = Constants.revisionId;
    const currentPage = await getPage({
        revisionId,
        title: currentPageName,
    });

    const handleQuickEditButtonClicked = async ({
        sectionNumber,
        sectionName,
        targetPageName,
    } = {}) => {
        const isOtherPage = targetPageName !== currentPageName;
        if (isOtherPage && Constants.latestRevisionId !== Constants.revisionId) {
            // 在历史版本编辑其他页面有问题 暂时不支持
            Log.error("cross_page_history_revision_edit_warning");
            return;
        }
        const revisionId = isOtherPage
            ? await Wiki.getLatestRevisionIdForPage(targetPageName)
            : Constants.revisionId;

        const page = await getPage({ revisionId, title: targetPageName });
        const customSummary = Settings.getSetting("defaultSummary", {
            sectionName,
            sectionNumber,
            sectionTargetName: targetPageName,
        });
        const summary =
            customSummary ??
            (sectionName
                ? `/* ${sectionName} */ ${i18n.translate("default_summary_suffix")}`
                : i18n.translate("default_summary_suffix"));
        const timer = setTimeout(() => {
            Notification.success(i18n.translate("loading"));
        }, 200);
        const sectionContent = await page.getWikiText({
            section: sectionNumber,
        });
        const isEditHistoryRevision =
            !isOtherPage && Constants.latestRevisionId !== Constants.revisionId;
        const escToExit =
            Settings.getSetting("esc_to_exit_quickedit") === true || // 兼容老设置key
            Settings.getSetting("esc_to_exit_quickedit") === "true" ||
            Settings.getSetting("escToExitQuickEdit") === true ||
            Settings.getSetting("escToExitQuickEdit") === "true";
        const customEditTags = Settings.getSetting("custom_edit_tags");
        const defaultEditTags =
            location.host.includes("zh.wikipedia.org") ||
            location.host.includes("zh.m.wikipedia.org")
                ? ["wikiplus"]
                : [];
        const editTags = customEditTags?.length ? customEditTags : defaultEditTags;
        clearTimeout(timer);
        Notification.empty();

        if (isEditHistoryRevision) {
            Notification.warning(i18n.translate("history_edit_warning"));
        }

        const shouldShowCreatePageTip = isOtherPage ? !revisionId : isCurrentPageEmpty;

        UI.showQuickEditPanel({
            title: `${i18n.translate("quickedit_topbtn")}${
                isEditHistoryRevision ? i18n.translate("history_edit_warning") : ""
            }`,
            content: shouldShowCreatePageTip ? i18n.translate("create_page_tip") : sectionContent,
            summary,
            pageInfo: {
                pageName: targetPageName,
                contentModel: page.contentmodel,
                section: sectionNumber === -1 || sectionNumber === "" ? null : sectionNumber,
            },
            onParse: (wikiText) => {
                return page.parseWikiText(wikiText);
            },
            onEdit: async ({ content, summary, isMinorEdit }) => {
                const editPayload = {
                    content,
                    config: {
                        summary,
                        ...(sectionNumber !== -1 ? { section: sectionNumber } : {}),
                        ...(editTags.length ? { tags: editTags.join("|") } : {}),
                    },
                };
                if (isMinorEdit) {
                    editPayload.config.minor = "true";
                } else {
                    editPayload.config.notminor = "true";
                }
                await page.edit(editPayload, { useRevisionBase: !isEditHistoryRevision });
            },
            escExit: escToExit,
        });
    };

    const handleSimpleRedirectButtonClicked = async () => {
        UI.showSimpleRedirectPanel({
            onEdit: async ({ title, summary, forceOverwrite = false }) => {
                const page = await getPage({ title });
                const currentPageName = Constants.currentPageName;
                const contentmodel = page.contentmodel;
                if (summary == "") {
                    summary = i18n.translate("redirect_from_summary", [title, currentPageName]);
                }
                const content = (() => {
                    let content;
                    switch (contentmodel) {
                        case "javascript":
                            content = `/* #REDIRECT */mw.loader.load("${location.protocol}//${
                                location.host
                            }${Constants.scriptPath}/index.php?title=${mw.util.wikiUrlencode(
                                currentPageName,
                            )}&action=raw&ctype=text/javascript");`;
                            break;
                        case "css":
                            content = `/* #REDIRECT */@import url(${location.protocol}//${
                                location.host
                            }${Constants.scriptPath}/index.php?title=${mw.util.wikiUrlencode(
                                currentPageName,
                            )}&action=raw&ctype=text/css);`;
                            break;
                        case "Scribunto":
                            content = `return require [[${currentPageName}]]`;
                            break;
                        case "wikitext":
                        default:
                            content = `#REDIRECT [[${currentPageName}]]`;
                            break;
                    }
                    return content;
                })();
                const payload = {
                    content: content,
                    config: {
                        summary,
                    },
                };
                if (!forceOverwrite) {
                    payload.config.createonly = "true";
                }
                await page.edit(payload);
            },
            onSuccess: ({ title }) => {
                location.href = Constants.articlePath.replace(/\$1/gi, title);
            },
        });
    };

    const handleSettingsButtonClicked = async () => {
        UI.showSettingsPanel({
            onSubmit: ({ settings }) => {
                JSON.parse(settings);
                localStorage.setItem("Wikiplus_Settings", settings);
            },
        });
    };

    const handlePreload = async ({ sectionNumber }) => {
        await currentPage.getWikiText({
            section: sectionNumber,
        });
    };

    UI.insertTopQuickEditEntry(handleQuickEditButtonClicked);
    UI.insertSectionQuickEditEntries(handleQuickEditButtonClicked);
    UI.insertLinkEditEntries(handleQuickEditButtonClicked);
    UI.bindPreloadEvents(handlePreload);

    if (Constants.skin !== "moeskin") {
        try {
            await mw.loader.using("mediawiki.util");
        } catch {
            Log.info(i18n.translate("cant_add_funcbtn"));
            return;
        }
    }
    UI.insertSimpleRedirectButton(handleSimpleRedirectButtonClicked);
    UI.insertSettingsPanelButton(handleSettingsButtonClicked);
});
