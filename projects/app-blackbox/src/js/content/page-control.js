import { createApp } from "vue";

export function mountPageControl(root, component, props, styles) {
    const sheet = new CSSStyleSheet();

    sheet.replaceSync(styles.replaceAll(":root", ":host"));
    root.adoptedStyleSheets.push(sheet);

    const container = document.createElement("div");

    container.dataset.theme = "theia-noir";

    root.append(container);

    const app = createApp(component, props);

    app.mount(container);

    return function () { return (app.unmount()); };
}
