import Constants from "../utils/constants";
import Notification from "./notification";
import i18n from "../utils/i18n";
import Log from "../utils/log";
import sleep from "../utils/sleep";
import { canQuickEditLink, parseEditUrl } from "../utils/helpers";

function fireQuickEditHook(phase, $dialog, pageInfo) {
    const name = `wikiplus.quickEdit.${phase}`;
    try {
        mw.hook(name).fire($dialog, pageInfo);
    } catch (error) {
        console.error(`[Wikiplus] Error in ${name}`, error);
    }
}

class UI {
    closeQuickEditPanel = null;
    scrollTop = 0;

    /**
     * 创建居中对话框
     * @param {string} title 窗口标题
     * @param {string | JQuery<HTMLElement>} content 内容
     * @param {*} width 宽度
     * @param {*} callback 回调函数
     * @param {Function} [onClose] 关闭处理函数
     */
    createDialogBox(title = "Wikiplus", content = "", width = 600, callback = () => {}, onClose) {
        if (this.closeQuickEditPanel?.(true) === false) {
            return null;
        }
        $(".Wikiplus-InterBox").stop(true).remove();
        const clientWidth = window.innerWidth;
        const clientHeight = window.innerHeight;
        const dialogWidth = Math.min(clientWidth, width);
        const dialogBox = $("<div>")
            .addClass("Wikiplus-InterBox")
            .css({
                "margin-left": clientWidth / 2 - dialogWidth / 2,
                top: $(document).scrollTop() + clientHeight * 0.2,
                display: "none",
            })
            .append($("<div>").addClass("Wikiplus-InterBox-Header").html(title))
            .append($("<div>").addClass("Wikiplus-InterBox-Content").append(content))
            .append($("<span>").text("×").addClass("Wikiplus-InterBox-Close"));
        $("body").append(dialogBox);
        $(".Wikiplus-InterBox").width(dialogWidth);
        dialogBox.find(".Wikiplus-InterBox-Close").on(
            "click",
            onClose ??
                function () {
                    $(this)
                        .parent()
                        .fadeOut("fast", function () {
                            $(this).remove();
                        });
                },
        );
        //拖曳
        const bindDragging = function (element) {
            element.mousedown(function (e) {
                var baseX = e.clientX;
                var baseY = e.clientY;
                var baseOffsetX = element.parent().offset().left;
                var baseOffsetY = element.parent().offset().top;
                $(document).on("mousemove", function (e) {
                    element.parent().css({
                        "margin-left": baseOffsetX + e.clientX - baseX,
                        top: baseOffsetY + e.clientY - baseY,
                    });
                });
                $(document).on("mouseup", function () {
                    element.unbind("mousedown");
                    $(document).off("mousemove");
                    $(document).off("mouseup");
                    bindDragging(element);
                });
            });
        };
        bindDragging($(".Wikiplus-InterBox-Header"));
        $(".Wikiplus-InterBox").fadeIn(500);
        callback();
        return dialogBox;
    }

    /**
     * 在搜索框左侧「更多」菜单内添加按钮
     * Add a button in "More" menu (left of the search bar)
     * @param {string} text 按钮名 Button text
     * @param {string} id 按钮id Button id
     * @return {JQuery<HTMLElement>} button
     */
    addFunctionButton(text, id) {
        if (Constants.skin === "moeskin") {
            const button = $("<li>")
                .addClass("Wikiplus-More-Function-Button")
                .attr("id", id)
                .append($("<a>").attr("href", "javascript:void(0);").text(text));
            $(".more-actions-list").first().append(button);
            return $(`#${id}`);
        }
        const [primaryPortlet, fallbackPortlet] =
            Constants.skin === "minerva" ? ["p-tb", "p-cactions"] : ["p-cactions", "p-tb"];
        const node =
            mw.util.addPortletLink(primaryPortlet, "#", text, id) ||
            mw.util.addPortletLink(fallbackPortlet, "#", text, id);
        if (node) {
            return $(node);
        }
        Log.info(i18n.translate("cant_add_funcbtn"));
    }

    /**
     * 插入快速重定向按钮
     * @param {*} onClick
     */
    insertSimpleRedirectButton(onClick = () => {}) {
        const button = this.addFunctionButton(i18n.translate("redirect_from"), "Wikiplus-SR-Intro");
        if (button) {
            button.on("click", (e) => {
                e.preventDefault();
                onClick(e);
            });
        }
    }

    /**
     * 插入设置面板按钮
     * @param {*} onClick
     */
    insertSettingsPanelButton(onClick = () => {}) {
        const button = this.addFunctionButton(
            i18n.translate("wikiplus_settings"),
            "Wikiplus-Settings-Intro",
        );
        if (button) {
            button.on("click", (e) => {
                e.preventDefault();
                onClick(e);
            });
        }
    }

    /**
     * 插入顶部快速编辑按钮
     * Insert QuickEdit button besides page edit button.
     */
    insertTopQuickEditEntry(onClick) {
        const topBtn = $("<li>").attr("id", "Wikiplus-Edit-TopBtn").attr("class", "mw-list-item");
        const topBtnLink = $("<a>")
            .attr("href", "javascript:void(0)")
            .text(`${i18n.translate("quickedit_topbtn")}`);
        topBtn.append(topBtnLink);
        switch (Constants.skin) {
            case "minerva": {
                const topBtnLabel = i18n.translate("quickedit_topbtn");
                topBtn.css({ "align-items": "center", display: "flex" });
                topBtnLink
                    .empty()
                    .addClass(
                        "cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--weight-quiet cdx-button--icon-only",
                    )
                    .attr({
                        "aria-label": topBtnLabel,
                        title: topBtnLabel,
                    })
                    .css("vertical-align", "middle")
                    .append(
                        $("<span>")
                            .addClass(
                                "cdx-icon cdx-icon--medium Wikiplus-Minerva-Icon Wikiplus-Minerva-EditIcon",
                            )
                            .attr("aria-hidden", "true"),
                    )
                    .append(
                        $("<span>")
                            .addClass("page-actions-menu__list-item")
                            .css({
                                position: "absolute",
                                width: "1px",
                                height: "1px",
                                overflow: "hidden",
                                clip: "rect(0, 0, 0, 0)",
                                "white-space": "nowrap",
                            })
                            .text(topBtnLabel),
                    );
                break;
            }
            case "vector-2022": {
                topBtn.addClass("vector-tab-noicon");
                break;
            }
            case "vector": {
                topBtn.addClass("collapsible");
                topBtn.append($("<span>").append(topBtnLink));
                break;
            }
            default: {
            }
        }
        $(topBtn).on("click", () => {
            onClick({
                sectionNumber: -1,
                targetPageName: Constants.currentPageName,
            });
        });
        if ($("#ca-edit").length > 0 && $("#Wikiplus-Edit-TopBtn").length === 0) {
            Constants.skin === "minerva"
                ? $("#ca-edit").parent().after(topBtn)
                : $("#ca-edit").after(topBtn);
        }
    }

    /**
     * 插入段落快速编辑按钮
     * Insert QuickEdit buttons for each section.
     */
    insertSectionQuickEditEntries(onClick = () => {}) {
        const sectionBtn =
            Constants.skin === "minerva"
                ? $("<span>").append(
                      $("<a>")
                          .addClass(
                              "Wikiplus-Edit-SectionBtn edit-page cdx-button cdx-button--fake-button cdx-button--fake-button--enabled cdx-button--weight-quiet cdx-button--icon-only",
                          )
                          .css("margin-left", "0.75em")
                          .attr("href", "javascript:void(0)")
                          .attr("aria-label", i18n.translate("quickedit_sectionbtn"))
                          .attr("title", i18n.translate("quickedit_sectionbtn"))
                          .append(
                              $("<span>")
                                  .addClass(
                                      "cdx-icon cdx-icon--medium Wikiplus-Minerva-Icon Wikiplus-Minerva-EditIcon",
                                  )
                                  .attr("aria-hidden", "true"),
                          ),
                  )
                : $("<span>")
                      .append($("<span>").addClass("mw-editsection-divider").text(" | "))
                      .append(
                          $("<a>")
                              .addClass("Wikiplus-Edit-SectionBtn")
                              .attr("href", "javascript:void(0)")
                              .text(i18n.translate("quickedit_sectionbtn")),
                      );
        $(".mw-editsection").each(function (i) {
            try {
                const editURL = $(this).find("a[href*='action=edit']").first().attr("href");
                const parsed = parseEditUrl(editURL, Constants.articlePath);
                if (!parsed?.section || !canQuickEditLink(parsed, Constants.currentPageName)) {
                    return;
                }
                const sectionNameElement = $(this).prev().clone();
                sectionNameElement.find(".mw-headline-number").remove();
                const _sectionBtn = sectionBtn.clone();
                _sectionBtn.find(".Wikiplus-Edit-SectionBtn").on("click", () => {
                    onClick({
                        sectionNumber: parsed.section,
                        sectionName: sectionNameElement.text().trim(),
                        targetPageName: parsed.title,
                    });
                });
                Constants.skin === "minerva"
                    ? $(this).append(_sectionBtn)
                    : $(this).find(".mw-editsection-bracket").last().before(_sectionBtn);
            } catch (e) {
                Log.error("fail_to_init_quickedit");
            }
        });
    }

    /**
     * 插入任意链接编辑入口
     * @param {*} onClick
     */
    insertLinkEditEntries(onClick = () => {}) {
        $("#mw-content-text a.external").each(function (i) {
            const url = $(this).attr("href");
            const parsed = parseEditUrl(url, Constants.articlePath);
            if (canQuickEditLink(parsed, Constants.currentPageName)) {
                $(this).after(
                    $("<a>")
                        .attr({
                            href: "javascript:void(0)",
                            class: "Wikiplus-Edit-EveryWhereBtn",
                        })
                        .text(`(${i18n.translate("quickedit_sectionbtn")})`)
                        .on("click", () => {
                            onClick({
                                targetPageName: parsed.title,
                                sectionNumber: parsed.section ?? -1,
                            });
                        }),
                );
            }
        });
    }

    showQuickEditPanel({
        title = "",
        content = "",
        summary = "",
        pageInfo,
        onParse = () => {},
        onEdit = () => {},
        escExit = false,
    }) {
        const self = this;
        const isNewPage = $(".noarticletext").length > 0;
        // DOM 定义开始
        const backBtn = $("<span>")
            .attr("id", "Wikiplus-Quickedit-Back")
            .addClass("Wikiplus-Btn")
            .text(`${i18n.translate("back")}`); // 返回按钮
        const jumpBtn = $("<span>")
            .attr("id", "Wikiplus-Quickedit-Jump")
            .addClass("Wikiplus-Btn")
            .append(
                $("<a>")
                    .attr("href", "#wpTextbox1")
                    .text(`${i18n.translate("goto_editbox")}`),
            ); // 到编辑框
        const inputBox = $("<textarea>")
            .attr("id", "wpTextbox1")
            .addClass("Wikiplus-Quickedit"); // 主编辑框
        const previewBox = $("<div>").attr("id", "Wikiplus-Quickedit-Preview-Output"); // 预览输出
        const summaryBox = $("<input>")
            .attr("id", "Wikiplus-Quickedit-Summary-Input")
            .attr("placeholder", `${i18n.translate("summary_placehold")}`); // 编辑摘要输入
        const editSubmitBtn = $("<button>")
            .attr("id", "Wikiplus-Quickedit-Submit")
            .text(`${i18n.translate(isNewPage ? "publish_page" : "publish_change")}(Ctrl+S)`); // 提交按钮
        const previewSubmitBtn = $("<button>")
            .attr("id", "Wikiplus-Quickedit-Preview-Submit")
            .text(`${i18n.translate("preview")}`); // 预览按钮
        const minorInput = $("<input>").attr({
            type: "checkbox",
            id: "Wikiplus-Quickedit-MinorEdit",
        });
        const isMinorEdit = $("<div>")
            .append(minorInput)
            .append(
                $("<label>")
                    .attr("for", "Wikiplus-Quickedit-MinorEdit")
                    .text(`${i18n.translate("mark_minoredit")}(Ctrl+Shift+S)`),
            )
            .css({ margin: "5px 5px 5px -3px", display: "inline" });
        // DOM定义结束
        const editBody = $("<div>").append(
            backBtn,
            jumpBtn,
            previewBox,
            inputBox,
            summaryBox,
            $("<br>"),
            isMinorEdit,
            editSubmitBtn,
            previewSubmitBtn,
        );
        const dialog = this.createDialogBox(
            title,
            editBody,
            1000,
            () => {
                inputBox.val(content);
                summaryBox.val(summary);
            },
            () => close(),
        );
        if (!dialog) {
            return;
        }
        this.scrollTop = $(document).scrollTop();
        Object.freeze(pageInfo);
        let closing = false;
        let saving = false;
        let saved = false;
        const getEditValues = () => ({
            summary: summaryBox.val(),
            content: inputBox.val(),
            isMinorEdit: minorInput.is(":checked"),
        });
        const initialValues = getEditValues();
        const isDirty = () => {
            const { summary, content, isMinorEdit } = getEditValues();
            return (
                !saved &&
                (summary !== initialValues.summary ||
                    content !== initialValues.content ||
                    isMinorEdit !== initialValues.isMinorEdit)
            );
        };
        const beforeUnload = (event) => {
            if (saving || isDirty()) {
                event.preventDefault();
                event.returnValue = i18n.translate("onclose_confirm");
            }
        };
        window.addEventListener("beforeunload", beforeUnload);
        const finishClosing = () => {
            if (this.closeQuickEditPanel !== close) {
                return;
            }
            dialog.remove();
            $(document).off("keydown.wikiplusQuickEdit");
            window.removeEventListener("beforeunload", beforeUnload);
            this.closeQuickEditPanel = null;
            fireQuickEditHook("close", dialog, pageInfo);
        };
        const close = (immediate = false) => {
            if (saving || saved) {
                Notification.warning(
                    i18n.translate(saved ? "quickedit_wait_for_reload" : "quickedit_wait_for_save"),
                );
                return false;
            }
            if (
                !closing &&
                isDirty() &&
                !window.confirm(i18n.translate("quickedit_discard_changes"))
            ) {
                return false;
            }
            if (immediate) {
                dialog.stop(true);
                finishClosing();
            } else if (!closing) {
                closing = true;
                dialog.stop(true).fadeOut("fast", finishClosing);
            }
        };
        this.closeQuickEditPanel = close;
        // Back
        backBtn.on("click", () => close());
        // Preview
        let previewGeneration = 0;
        previewSubmitBtn.on("click", async () => {
            if (previewSubmitBtn.prop("disabled")) {
                return;
            }
            const generation = ++previewGeneration;
            const isCurrentPreview = () =>
                generation === previewGeneration && !closing && this.closeQuickEditPanel === close;
            previewSubmitBtn.prop("disabled", true);
            previewBox
                .stop(true, true)
                .empty()
                .append(
                    $("<div>").addClass("Wikiplus-Banner").text(i18n.translate("loading_preview")),
                )
                .show();
            $("html, body").animate({ scrollTop: self.scrollTop }, 200); //返回顶部
            try {
                const result = await onParse(inputBox.val());
                if (typeof result !== "string") {
                    throw new Error("Missing preview HTML");
                }
                if (isCurrentPreview()) {
                    previewBox.html('<hr><div class="mw-body-content">' + result + "</div><hr>");
                }
            } catch {
                if (isCurrentPreview()) {
                    previewBox
                        .empty()
                        .append(
                            $("<div>")
                                .addClass("Wikiplus-Banner Wikiplus-Banner-error")
                                .attr("role", "alert")
                                .text(i18n.translate("cant_parse_wikitext")),
                        );
                }
            } finally {
                if (isCurrentPreview()) {
                    previewSubmitBtn.prop("disabled", false);
                }
            }
        });
        // Edit
        editSubmitBtn.on("click", async function () {
            if (closing || saving || saved) {
                return;
            }
            ++previewGeneration;
            saving = true;
            const timer = new Date().valueOf();
            const editBanner = $("<div>")
                .addClass("Wikiplus-Banner")
                .text(`${i18n.translate("submitting_edit")}`);
            const payload = getEditValues();
            // 准备编辑 禁用按钮 执行动画
            const editControls = inputBox
                .add(summaryBox)
                .add(minorInput)
                .add(editSubmitBtn)
                .add(previewSubmitBtn);
            editControls.prop("disabled", true);
            $("html, body").animate({ scrollTop: self.scrollTop }, 200);
            $("#Wikiplus-Quickedit-Preview-Output").fadeOut(100, function () {
                $("#Wikiplus-Quickedit-Preview-Output").html("").append(editBanner);
                $("#Wikiplus-Quickedit-Preview-Output").fadeIn(100);
            });
            try {
                await onEdit(payload);
                const useTime = new Date().valueOf() - timer;
                $("#Wikiplus-Quickedit-Preview-Output")
                    .find(".Wikiplus-Banner")
                    .addClass("Wikiplus-Banner-success");
                $("#Wikiplus-Quickedit-Preview-Output")
                    .find(".Wikiplus-Banner")
                    .text(`${i18n.translate("edit_success", [useTime.toString()])}`);
                saved = true;
                window.removeEventListener("beforeunload", beforeUnload);
                setTimeout(function () {
                    location.reload();
                }, 500);
            } catch (e) {
                console.log(e);
                $(".Wikiplus-Banner").addClass("Wikiplus-Banner-error");
                $(".Wikiplus-Banner").html(e.message);
            } finally {
                saving = false;
                if (!saved) {
                    editControls.prop("disabled", false);
                }
            }
        });
        //Ctrl+S提交 Ctrl+Shift+S小编辑
        $(".Wikiplus-Quickedit,#Wikiplus-Quickedit-Summary-Input,#Wikiplus-Quickedit-MinorEdit").on(
            "keydown",
            function (e) {
                if (e.ctrlKey && e.which === 83) {
                    if (e.shiftKey) {
                        $("#Wikiplus-Quickedit-MinorEdit").trigger("click");
                    }
                    $("#Wikiplus-Quickedit-Submit").trigger("click");
                    e.preventDefault();
                    e.stopPropagation();
                }
            },
        );
        //Esc退出
        if (escExit) {
            $(document).on("keydown.wikiplusQuickEdit", function (e) {
                if (e.which === 27) {
                    backBtn.trigger("click");
                }
            });
        }
        fireQuickEditHook("open", dialog, pageInfo);
    }

    /**
     * 显示快速重定向弹窗
     * @param {*}
     */
    showSimpleRedirectPanel({ onEdit = () => {}, onSuccess = () => {} } = {}) {
        const input = $("<input>")
            .addClass("Wikiplus-InterBox-Input")
            .attr("id", "Wikiplus-SR-Title");
        const summaryInputTitle = $("<p>").text(i18n.translate("redirect_summary_desc"));
        const summaryInput = $("<input>")
            .addClass("Wikiplus-InterBox-Input")
            .attr("id", "Wikiplus-SR-Summary");
        const applyBtn = $("<div>")
            .addClass("Wikiplus-InterBox-Btn")
            .attr("id", "Wikiplus-SR-Apply")
            .text(i18n.translate("submit"));
        const cancelBtn = $("<div>")
            .addClass("Wikiplus-InterBox-Btn")
            .attr("id", "Wikiplus-SR-Cancel")
            .text(i18n.translate("cancel"));
        const continueBtn = $("<div>")
            .addClass("Wikiplus-InterBox-Btn")
            .attr("id", "Wikiplus-SR-Continue")
            .text(i18n.translate("continue"));
        const content = $("<div>")
            .append(input)
            .append(summaryInputTitle)
            .append(summaryInput)
            .append($("<hr>"))
            .append(applyBtn)
            .append(cancelBtn); //拼接
        const dialog = this.createDialogBox(i18n.translate("redirect_desc"), content, 600);
        if (!dialog) {
            return;
        }
        applyBtn.on("click", async () => {
            const title = $("#Wikiplus-SR-Title").val();
            const summary = $("#Wikiplus-SR-Summary").val();
            $(".Wikiplus-InterBox-Content").html(
                `<div class="Wikiplus-Banner">${i18n.translate("submitting_edit")}</div>`,
            );
            try {
                await onEdit({
                    title,
                    summary,
                    forceOverwrite: false,
                });
                $(".Wikiplus-Banner").text(i18n.translate("redirect_saved"));
                this.hideSimpleRedirectPanel(dialog);
                onSuccess({ title });
            } catch (e) {
                $(".Wikiplus-Banner").addClass("Wikiplus-Banner-error");
                $(".Wikiplus-Banner").text(e.message);
                if (e.code === "articleexists") {
                    $(".Wikiplus-InterBox-Content")
                        .append($("<hr>"))
                        .append(continueBtn)
                        .append(cancelBtn);
                    cancelBtn.on("click", () => {
                        this.hideSimpleRedirectPanel(dialog);
                    });
                    continueBtn.on("click", async () => {
                        $(".Wikiplus-InterBox-Content").html(
                            `<div class="Wikiplus-Banner">${i18n.translate(
                                "submitting_edit",
                            )}</div>`,
                        );
                        try {
                            await onEdit({
                                title,
                                summary,
                                forceOverwrite: true,
                            });
                            $(".Wikiplus-Banner").text(i18n.translate("redirect_saved"));
                            this.hideSimpleRedirectPanel(dialog);
                            onSuccess({ title });
                        } catch (e) {
                            $(".Wikiplus-Banner").addClass("Wikiplus-Banner-error");
                            $(".Wikiplus-Banner").text(e.message);
                        }
                    });
                }
            }
        });
        cancelBtn.on("click", () => {
            this.hideSimpleRedirectPanel(dialog);
        });
    }

    /**
     * 隐藏快速重定向弹窗
     * @param {*} dialog
     */
    hideSimpleRedirectPanel(dialog = $("body")) {
        dialog.find(".Wikiplus-InterBox-Close").trigger("click");
    }

    showSettingsPanel({ onSubmit = () => {} } = {}) {
        const input = $("<textarea>").attr("id", "Wikiplus-Setting-Input").attr("rows", "10");
        const applyBtn = $("<div>")
            .addClass("Wikiplus-InterBox-Btn")
            .attr("id", "Wikiplus-Setting-Apply")
            .text(i18n.translate("submit"));
        const cancelBtn = $("<div>")
            .addClass("Wikiplus-InterBox-Btn")
            .attr("id", "Wikiplus-Setting-Cancel")
            .text(i18n.translate("cancel"));
        const content = $("<div>")
            .append(input)
            .append($("<hr>"))
            .append(applyBtn)
            .append(cancelBtn); //拼接

        const dialog = this.createDialogBox(
            i18n.translate("wikiplus_settings_desc"),
            content,
            600,
            function () {
                if (localStorage.Wikiplus_Settings) {
                    $("#Wikiplus-Setting-Input").val(localStorage.Wikiplus_Settings);
                    try {
                        const settings = JSON.parse(localStorage.Wikiplus_Settings);
                        $("#Wikiplus-Setting-Input").val(JSON.stringify(settings, null, 2));
                    } catch (e) {
                        // ignore
                    }
                } else {
                    $("#Wikiplus-Setting-Input").attr(
                        "placeholder",
                        i18n.translate("wikiplus_settings_placeholder"),
                    );
                }
            },
        );
        if (!dialog) {
            return;
        }
        applyBtn.on("click", async () => {
            const savedBanner = $("<div>")
                .addClass("Wikiplus-Banner")
                .text(i18n.translate("wikiplus_settings_saved"));
            const settings = $("#Wikiplus-Setting-Input").val();
            try {
                onSubmit({ settings });
                $(".Wikiplus-InterBox-Content").html("").append(savedBanner);
                await sleep(1500);
                this.hideSettingsPanel(dialog);
            } catch (e) {
                Notification.error(i18n.translate("wikiplus_settings_grammar_error"));
            }
        });
        cancelBtn.on("click", () => {
            this.hideSettingsPanel(dialog);
        });
    }

    hideSettingsPanel(dialog = $("body")) {
        dialog.find(".Wikiplus-InterBox-Close").trigger("click");
    }

    bindPreloadEvents(onPreload) {
        $("#toc")
            .children("ul")
            .find("a")
            .each(function (i) {
                $(this).on("mouseover", function () {
                    $(this).off("mouseover");
                    onPreload({
                        sectionNumber: i + 1,
                    });
                });
            });
    }
}

export default new UI();
