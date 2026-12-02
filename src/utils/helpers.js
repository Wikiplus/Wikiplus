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
 * @returns {{ action: string | null, title: string | null, section: string | null, origin: string } | null}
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
        const escapedPath = articlePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = escapedPath.replace("\\$1", "(.+)");
        const match = new RegExp(`^${pattern}$`).exec(parsed.pathname);
        if (match) {
            try {
                title = decodeURIComponent(match[1]);
            } catch {
                title = match[1];
            }
        }
    }
    return {
        action,
        title,
        section,
        origin: parsed.origin,
    };
}
