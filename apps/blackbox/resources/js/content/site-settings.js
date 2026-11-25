import {siteSettings} from '../../../config/site-settings.js';

export function watchSiteSettings(site, apply) {
    const installed = Symbol.for('blackbox.settings.' + site);
    if (globalThis[installed]) return;
    globalThis[installed] = true;
    const defaults = Object.fromEntries(Object.entries(siteSettings[site]).map(([name, {defaultValue}]) => [name, defaultValue]));
    const runtime = globalThis.chrome?.runtime;
    let revision = 0;
    async function refresh() {
        const current = ++revision;
        const saved = await runtime?.sendMessage?.({type: 'site-settings:read', site}).catch(() => null);
        if (current === revision) apply(saved || defaults);
    }
    runtime?.onMessage?.addListener(message => {
        if (message?.type === 'site-settings:refresh') void refresh();
    });
    window.addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
    void refresh();
}

export function watchDownloadVisibility(site, selector) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(selector + ' { display: none !important; }');
    watchSiteSettings(site, ({showDownloadButton}) => {
        const sheets = document.adoptedStyleSheets.filter(item => item !== sheet);
        document.adoptedStyleSheets = showDownloadButton ? sheets : [...sheets, sheet];
    });
}
