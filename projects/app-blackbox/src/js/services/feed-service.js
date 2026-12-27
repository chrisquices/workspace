
// region --- Accounts -------------------------------------------------------------------------------------------------
export const feedSites = {
    tiktok: "TikTok",
    instagram: "Instagram",
    facebook: "Facebook",
};

export const feedInterval = 24 * 60 * 60 * 1000;
const domains = {
    tiktok: "tiktok.com",
    instagram: "instagram.com",
    facebook: "facebook.com",
};
const reserved = new Set(["accounts", "explore", "reels", "reel", "p", "stories", "direct", "login", "checkpoint", "watch", "photo", "photo.php", "photos", "groups", "marketplace", "share", "sharer.php", "home.php", "settings", "help", "search", "notifications"]);

export function parseFeedAccount(value) {
    const text = String(value || "").trim();
    let url;

    try {
        url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    } catch {
        throw new Error("Enter a TikTok, Instagram, or Facebook account URL.");
    }

    const site = Object
        .keys(domains)
        .find(function (key) { return ([domains[key], `www.${domains[key]}`, `m.${domains[key]}`].includes(url.hostname)); });

    if (!site || !["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) {
        throw new Error("Use a TikTok, Instagram, or Facebook account URL.");
    }

    const parts = url.pathname
        .split("/")
        .filter(Boolean);
    let username = parts[0] || "";

    if (site === "tiktok") {
        if (parts.length !== 1 || !/^@[\w.-]{1,64}$/.test(username)) {
            throw new Error("Use a TikTok profile URL, such as tiktok.com/@rynkerbelle.");
        }

        username = username
            .slice(1)
            .toLowerCase();
    } else if (site === "facebook" && username === "profile.php" && /^\d{5,30}$/.test(url.searchParams.get("id") || "")) {
        username = url.searchParams.get("id");
    } else if (site === "facebook" && parts[0] === "people" && parts.length === 3 && /^\d{5,30}$/.test(parts[2])) {
        username = parts[2];
    } else {
        if (parts.length !== 1 || !/^[\w.-]{1,100}$/.test(username) || reserved.has(username.toLowerCase())) {
            throw new Error("Use the account’s profile URL, rather than an individual post or feed.");
        }

        username = username.toLowerCase();
    }

    let path = `/${username}/`;

    if (site === "tiktok") {
        path = `/@${username}`;
    } else if (site === "facebook" && /^\d+$/.test(username)) {
        path = `/profile.php?id=${username}`;
    }

    const canonical = `https://www.${domains[site]}${path}`;

    return {
        id: canonical,
        url: canonical,
        site: site,
        domain: domains[site],
        username: username,
    };
}

export function getFeedPost(value, site) {
    try {
        const url = new URL(value, `https://www.${domains[site]}`);

        if (url.protocol !== "https:" || url.username || url.password || url.port || ![domains[site], `www.${domains[site]}`, `m.${domains[site]}`].includes(url.hostname)) {
            return null;
        }

        let match;
        let id;
        let path;

        if (site === "tiktok" && (match = url.pathname.match(/^\/@([\w.-]+)\/(video|photo)\/(\d{10,25})\/?$/))) {
            id = match[3];
            path = `/@${match[1].toLowerCase()}/${match[2]}/${id}`;
        } else if (site === "instagram" && (match = url.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels)\/([\w-]{5,30})\/?$/))) {
            id = match[2];
            path = `/p/${id}/`;
        } else if (site === "facebook") {
            if ((match = url.pathname.match(/^\/([\w.-]+)\/posts\/([\w-]+)\/?$/))) {
                id = match[2];
                path = `/${match[1]}/posts/${id}`;
            } else if ((match = url.pathname.match(/\/(?:reel|videos)\/(?:[^/]+\/)?(\d{5,30})\/?$/))) {
                id = match[1];
                path = `/reel/${id}/`;
            } else if (/^\/photo(?:\.php)?\/?$/.test(url.pathname) && /^\d{5,30}$/.test(url.searchParams.get("fbid") || "")) {
                id = url.searchParams.get("fbid");
                path = `/photo/?fbid=${id}`;
            } else if (/^\/(?:permalink|story)\.php$/.test(url.pathname) && /^[\w-]+$/.test(url.searchParams.get("story_fbid") || "") && /^\d+$/.test(url.searchParams.get("id") || "")) {
                id = url.searchParams.get("story_fbid");
                path = `/permalink.php?story_fbid=${id}&id=${url.searchParams.get("id")}`;
            }
        }

        return id ? { id: `${site}:${id}`, url: `https://www.${domains[site]}${path}` } : null;
    } catch {
        return null;
    }
}

export function feedDate(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const numeric = Number(value);
    const milliseconds = numeric < 1e12 ? numeric * 1000 : numeric;
    const date = new Date(Number.isFinite(numeric) ? milliseconds : value);

    return Number.isFinite(date.getTime()) && date.getTime() >= Date.UTC(2005, 0, 1) && date.getTime() <= Date.now() + 86400000
        ? date
                .toISOString()
                .slice(0, 10)
        : null;
}

export function isFeedThumbnail(value, site) {
    try {
        const url = new URL(value);
        const allowed = site === "tiktok" ? ["tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "byteoversea.com", "ibytedtos.com", "tiktok.com"] : ["fbcdn.net", "cdninstagram.com"];

        return url.protocol === "https:" && !url.username && !url.password && !url.port && allowed.some(function (domain) { return (url.hostname === domain || url.hostname.endsWith(`.${domain}`)); }) && !/\.(mp4|m3u8|mpd|webm)(?:$|\?)/i.test(url.href);
    } catch {
        return false;
    }
}

export function thumbnailKey(value) {
    try {
        return new URL(value).pathname
            .split("/")
            .at(-1)
            .split("~")[0]
            .replace(/\.[^.]+$/, "");
    } catch {
        return "";
    }
}

// endregion

// region --- Metadata already supplied by the page --------------------------------------------------------------------
function preview(value) {
    return typeof value === "string" ? value : value?.url || value?.uri || value?.urlList?.[0] || value?.UrlList?.[0] || "";
}

export function collectFeedMetadata(data, site, records = new Map()) {
    const queue = [
        {
            item: data,
            context: {},
        },
    ];
    let count = 0;

    while (queue.length && count++ < 100000) {
        const { item, context } = queue.pop();

        if (!item || typeof item !== "object") continue;

        const next = {
            post: context.post,
            date: context.date,
            actor: context.actor,
        };
        let post;
        let creator;
        let posted_at;
        let thumbnailUrl;

        if (site === "tiktok" && item.id && item.author && (item.video || item.imagePost)) {
            creator = typeof item.author === "string" ? item.author : item.author.uniqueId;
            post = getFeedPost(`/@${creator}/video/${item.id}`, site);
            posted_at = feedDate(item.createTime);
            thumbnailUrl = preview(item.video?.cover || item.video?.originCover || item.imagePost?.cover?.imageURL);
        } else if (site === "instagram" && (item.code || item.shortcode)) {
            creator = item.user?.username || item.owner?.username;
            post = getFeedPost(`/p/${item.code || item.shortcode}/`, site);
            posted_at = feedDate(item.taken_at || item.taken_at_timestamp);
            thumbnailUrl = preview(item.thumbnail_src || item.thumbnail_url || item.image_versions2?.candidates?.at(-1) || item.display_url);
        } else if (site === "facebook") {
            if (item.__typename === "Story") {
                next.post = getFeedPost(item.permalink_url || item.url, site) || next.post;
                next.date = feedDate(item.creation_time || item.comet_sections?.timestamp?.story?.creation_time) || next.date;
                next.actor = item.actors?.[0] || next.actor;
            }

            if (next.post && ["Video", "Photo"].includes(item.__typename) && item.id) {
                post = next.post;
                posted_at = next.date || feedDate(item.creation_time || item.publish_time);
                const actor = next.actor || item.owner;

                try {
                    creator = parseFeedAccount(actor?.url).username;
                } catch {
                    creator = actor?.username || actor?.id;
                }

                thumbnailUrl = preview(item.preferred_thumbnail?.image || item.thumbnailImage || item.first_frame_thumbnail || item.image || item.thumbnail);
            }
        }

        if (post && (isFeedThumbnail(thumbnailUrl, site) || posted_at)) {
            const previous = records.get(post.id);
            const alternatives = site === "facebook" ? [item.preferred_thumbnail?.image, item.thumbnailImage, item.first_frame_thumbnail, item.image, item.thumbnail].map(preview) : [];
            const keys = [...new Set([...(previous?.keys || []), ...[thumbnailUrl, ...alternatives].map(thumbnailKey)].filter(Boolean))];

            records.set(post.id, Object.assign({}, previous, {
                id: post.id,
                url: post.url,
                creator: creator || previous?.creator,
                posted_at: posted_at || previous?.posted_at || null,
                thumbnailUrl: thumbnailUrl || previous?.thumbnailUrl || "",
                keys: keys,
            }));
        }

        for (const [key, value] of Object.entries(item)) {
            if (site === "facebook" && /^(feedback|comments|comment_rendering_instance|comment_list_renderer)$/.test(key)) {
                continue;
            }

            if (value && typeof value === "object") {
                queue.push({
                    item: value,
                    context: next,
                });
            } else if (typeof value === "string" && value.startsWith("{") && /"(?:taken_at|shortcode|creation_time|createTime)"/.test(value)) {
                try {
                    queue.push({
                        item: JSON.parse(value),
                        context: next,
                    });
                } catch { /* Incomplete embedded JSON can be read on a later pass. */ }
            }
        }
    }

    while (records.size > 500) records.delete(records
        .keys()
        .next().value);

    return records;
}

export function validateFeedItem(item, account) {
    const post = getFeedPost(item?.url, account.site);

    if (!post || !isFeedThumbnail(item.thumbnailUrl, account.site)) {
        return null;
    }

    if (account.site === "tiktok" && !post.url.startsWith(`${account.url}/`)) {
        return null;
    }

    return {
        id: post.id,
        url: post.url,
        accountId: account.id,
        site: account.site,
        creator: account.username,
        posted_at: feedDate(item.posted_at),
        thumbnailUrl: item.thumbnailUrl,
    };
}

export function sortFeedItems(items) {
    return items.sort(function (a, b) { return ((b.posted_at || "").localeCompare(a.posted_at || "") || b.savedAt - a.savedAt || a.id.localeCompare(b.id)); });
}
// endregion

