/**
 * 解析URL参数列表
 * Parse URL query.
 * @param {string}} url
 */
export function parseQuery(url) {
    const reg = /(([^?&=]+)(?:=([^?&=]*))*)/g;
    const params = {};
    let match;
    while ((match = reg.exec(url))) {
        try {
            params[match[2]] = decodeURIComponent(match[3]);
        } catch {
            params[match[2]] = match[3];
        }
    }
    return params;
}

/**
 * 解析编辑链接
 * Parse edit URL, extracting title from query or articlePath.
 * @param {string} url
 * @param {string} [articlePath]
 * @returns {{ action: string | null, title: string | null, section: string | null, transcluded: boolean, origin: string } | null}
 */
export function parseEditUrl(url, articlePath) {
    let parsed;
    try {
        parsed = new URL(url, location.href);
    } catch {
        return null;
    }
    const action = parsed.searchParams.get("action");
    const section = parsed.searchParams.get("section") ?? parsed.searchParams.get("vesection");
    let title = parsed.searchParams.get("title");
    if (!title && articlePath) {
        try {
            const template = new URL(articlePath, location.href);
            if (template.origin === parsed.origin && template.pathname.includes("$1")) {
                const escapedPath = template.pathname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                const pattern = escapedPath.replace("\\$1", "(.+)");
                const match = new RegExp(`^${pattern}$`).exec(parsed.pathname);
                if (match) {
                    title = match[1];
                    title = decodeURIComponent(title);
                }
            }
        } catch {
            // Keep the original title if decoding fails.
        }
    }
    return {
        action,
        title,
        section: section?.replace(/^T-/i, "") ?? null,
        transcluded: /^T-/i.test(section ?? ""),
        origin: parsed.origin,
    };
}

/**
 * Only offer section Quick Edit when the number belongs to the rendered page.
 * For unverified sections, keep MediaWiki's existing links unchanged.
 */
export function canQuickEditLink(parsed, renderedTitle) {
    if (
        !parsed?.title ||
        parsed.action !== "edit" ||
        parsed.origin !== location.origin ||
        parsed.transcluded
    ) {
        return false;
    }
    if (!parsed.section) {
        return true;
    }
    return (
        /^(?:0|[1-9][0-9]*)$/.test(parsed.section) &&
        parsed.title.replace(/[ _]+/g, "_") === renderedTitle.replace(/[ _]+/g, "_")
    );
}

export function getEditConflictParams({ baseRevisionId, timestamp }) {
    if (baseRevisionId) {
        // basetimestamp would let MediaWiki ignore some conflicts from the same user.
        return { baserevid: baseRevisionId };
    }
    return timestamp ? { basetimestamp: timestamp } : {};
}
