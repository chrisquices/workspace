import { collectFeedMetadata, feedDate, getFeedPost, isFeedThumbnail, parseFeedAccount, thumbnailKey, validateFeedItem } from "@services/feed-service.js";
import { parseMetaResponse } from "@services/meta-media-service.js";

const marker = Symbol.for("blackbox.feed.page");

export function readFeedItems(root, account, records = new Map()) {
    const { site } = account;
    const items = new Map();
    const metadata = [...records.values()];

    for (const image of root.querySelectorAll("img, video[poster]")) {
        const bounds = image.getBoundingClientRect();
        const thumbnailUrl = image.tagName === "VIDEO" ? image.poster : image.currentSrc || image.src;

        if (bounds.width < 100 || bounds.height < 100 || !isFeedThumbnail(thumbnailUrl, site)) {
            continue;
        }

        const link = image.closest("a[href]");
        let post = getFeedPost(link?.href, site);
        const key = thumbnailKey(thumbnailUrl);
        const details = metadata.find(function (item) { return (item.id === post?.id); }) || metadata.find(function (item) { return (item.keys.includes(key)); });

        if (site === "facebook") post = details;
        if (!post) continue;

        if (site === "instagram" && link) {
            const owner = new URL(link.href).pathname.match(/^\/([\w.]+)\/(?:p|reel|reels)\//)?.[1];

            if (owner && owner.toLowerCase() !== account.username) {
                continue;
            }
        }

        let date = details?.posted_at || feedDate(link?.querySelector("time")?.dateTime);

        // TikTok post IDs contain their creation timestamp, including profile photo posts.
        if (!date && site === "tiktok") {
            date = feedDate(Number(BigInt(post.id.split(":")[1]) >> 32n));
        }

        const item = validateFeedItem(Object.assign({}, post, {
            posted_at: date,
            thumbnailUrl: thumbnailUrl,
        }), account);

        if (item && !items.has(item.id)) {
            items.set(item.id, item);
        }
    }

    return [...items.values()];
}

export function rememberFeedData(data, site) {
    if (typeof window === "undefined") return;

    const page = window[marker];

    if (page?.site === site) page.remember(data);
}

export function installFeedPage(site) {
    if (window[marker]) return;

    const records = new Map();
    const scripts = new WeakSet();

    function remember(data) {
        try {
            if (parseFeedAccount(location.href).site === site) {
                collectFeedMetadata(data, site, records);
            }
        } catch { /* Individual posts and home feeds are outside this collector. */ }
    }

    function readEmbedded() {
        for (const script of document.querySelectorAll("script[type=\"application/json\"], script#SIGI_STATE")) {
            if (scripts.has(script) || !script.textContent) {
                continue;
            }

            const data = parseMetaResponse(script.textContent);

            if (data.length) scripts.add(script);

            data.forEach(remember);
        }
    }

    function snapshot(account, scroll = false) {
        if (parseFeedAccount(location.href).id !== account.id) {
            throw new Error("The account page navigated elsewhere.");
        }

        readEmbedded();

        const main = document.querySelector("main, [role=\"main\"]") || document.body;
        const items = readFeedItems(main, account, records);
        const text = main.innerText || "";
        const blocked = !items.length && /try again later|too many requests|temporarily blocked|confirm you.re human|verify to continue|log in to continue|this account is private/i.test(text);

        if (scroll && !blocked) {

            // Move one viewport at a time; never open a post or start a media download.
            window.scrollBy({
                top: Math.max(500, innerHeight * 0.85),
                behavior: "instant",
            });
        }

        for (const video of document.querySelectorAll("video")) video.pause();

        return {
            items: items,
            blocked: blocked,
            ready: document.readyState === "complete",
            height: document.documentElement.scrollHeight,
        };
    }

    window[marker] = {
        site: site,
        remember: remember,
        snapshot: snapshot,
    };
}
