import { siteSettings } from "@/config/site-settings.js";

export function watchSiteSettings(site, apply) {
    const installed = Symbol.for("blackbox.settings." + site);

    if (globalThis[installed]) return;

    globalThis[installed] = true;
    const defaults = Object.fromEntries(Object
        .entries(siteSettings[site])
        .map(function ([name, { defaultValue }]) { return ([name, defaultValue]); }),
    );
    const runtime = globalThis.chrome?.runtime;
    let revision = 0;

    async function refresh() {
        const current = ++revision;
        const saved = await runtime
            ?.sendMessage?.({
                type: "site-settings:read",
                site: site,
            })
            .catch(function () { return (null); });

        if (current === revision) apply(saved || defaults);
    }

    runtime?.onMessage?.addListener(function (message) {
        if (message?.type === "site-settings:refresh") {
            void refresh();
        }
    });
    window.addEventListener("pageshow", function (event) { if (event.persisted) void refresh(); });

    void refresh();
}

export function watchDownloadVisibility(site, selector) {
    const sheet = new CSSStyleSheet();

    sheet.replaceSync(selector + " { display: none !important; }");
    watchSiteSettings(
        site,
        function ({ showDownloadButton }) {
            const sheets = document.adoptedStyleSheets.filter(function (item) { return (item !== sheet); });

            document.adoptedStyleSheets = showDownloadButton ? sheets : [...sheets, sheet];
        },
    );
}
