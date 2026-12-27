import { KEY_PORNHUB_VIEWED_RESET } from "@/config/storage-keys.js";

const videoLinks = "a[href*=\"view_video.php\"]";
const viewedPrefix = "blackbox.pornhub.viewed.";
const resetKey = "blackbox." + KEY_PORNHUB_VIEWED_RESET;
const marked = "data-blackbox-viewed";
const overlayAttribute = "data-blackbox-viewed-overlay";
const thumbnail = ".linkVideoThumb, .js-linkVideoThumb, :has(img, picture, video)";

function videoId(href) {
    let url;

    try {
        url = new URL(href, document.baseURI);
    } catch {
        return null;
    }

    if (url.pathname !== "/view_video.php" || !/(^|\.)pornhub\.com$/i.test(url.hostname)) {
        return null;
    }

    return url.searchParams.get("viewkey");
}

export function markViewedVideos(initialReset) {
    const styles = new CSSStyleSheet();

    styles.replaceSync(`
        :where(a[${marked}]) { position: relative; display: inline-block; }
        a[${marked}] > span[${overlayAttribute}] {
            all: initial;
            position: absolute;
            inset: 0;
            z-index: 2147483647;
            display: grid;
            place-items: center;
            background: rgb(0 0 0 / 90%);
            color: white;
            font: 600 1rem/1.2 system-ui, sans-serif;
            text-indent: 0;
            pointer-events: none;
        }
        @media (any-hover: hover) {
            a[${marked}]:hover > span[${overlayAttribute}] { display: none; }
        }
    `);
    document.adoptedStyleSheets.push(styles);

    let appliedReset;

    function resetViewedVideos(token) {
        if (!token || token === appliedReset) return;

        if (localStorage.getItem(resetKey) !== token) {
            for (const key of Object.keys(localStorage)) {
                if (key.startsWith(viewedPrefix)) {
                    localStorage.removeItem(key);
                }
            }

            localStorage.setItem(resetKey, token);
        }

        appliedReset = token;

        document
            .querySelectorAll("a[" + marked + "]")
            .forEach(function (link) {
                link.removeAttribute(marked);
                link
                    .querySelector(":scope > [" + overlayAttribute + "]")
                    ?.remove();
            });
    }

    function mark(link) {
        const id = link.matches(videoLinks) && videoId(link.href);
        const show = Boolean(id) && link.matches(thumbnail) && localStorage.getItem(viewedPrefix + id) !== null;

        link.toggleAttribute(marked, show);

        const overlay = link.querySelector(":scope > [" + overlayAttribute + "]");

        if (!show) {
            overlay?.remove();
        } else if (!overlay) {
            const label = document.createElement("span");

            label.setAttribute(overlayAttribute, "");

            label.textContent = "Viewed";

            link.append(label);
        }
    }

    function scan(root) {
        if (root.matches(videoLinks)) mark(root);

        root
            .querySelectorAll(videoLinks)
            .forEach(mark);
    }

    function updateVideo(id) {
        for (const link of document.querySelectorAll(videoLinks)) {
            if (videoId(link.href) === id) mark(link);
        }
    }

    resetViewedVideos(initialReset);
    scan(document.documentElement);
    document.addEventListener(
        "pointerover",
        function (event) {
            if (!event.isTrusted || event.pointerType !== "mouse") {
                return;
            }

            const link = event.target instanceof Element && event.target.closest(videoLinks);

            if (!link || (event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) {
                return;
            }

            const id = videoId(link.href);

            if (!id || localStorage.getItem(viewedPrefix + id) !== null) {
                return;
            }

            localStorage.setItem(viewedPrefix + id, "1");
            updateVideo(id);
        },
        true,
    );
    window.addEventListener(
        "storage",
        function (event) {
            if (event.storageArea === localStorage && event.newValue !== null && event.key?.startsWith(viewedPrefix)) {
                updateVideo(event.key.slice(viewedPrefix.length));
            }
        },
    );

    const observer = new MutationObserver(function (records) {
        for (const record of records) {
            if (record.type === "attributes") {
                if (record.target instanceof HTMLAnchorElement) {
                    mark(record.target);
                }
            } else {
                const link = record.target.parentElement && record.target.closest?.(videoLinks);

                if (link) mark(link);

                for (const node of record.addedNodes) {
                    if (node instanceof Element) scan(node);
                }
            }
        }
    });

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href"],
    });

    return resetViewedVideos;
}
