import createHeadlessOptionsRule from "#eslint/helpers/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createSelection().",
    moduleName: "lib-strata/headless/selection",
    factoryName: "createSelection",
    configOrder: [
        {
            items: ["count", "getItemKey", "selector", "getItemIndex", "calculateColumnCount"],
        },
        "mode",
        {
            shortcuts: [
                "enabled",
                {
                    page: ["enabled", "defaultTarget"],
                },
            ],
        },
        {
            click: ["toggleWhenSelected", "delegate", "clearOnEmpty"],
        },
        {
            marquee: ["enabled", "collectIndicesInRect"],
        },
        {
            events: ["onChange", "onError", "onItemClick", "onEnter", "onFocusRequest"],
        },
    ],
});
