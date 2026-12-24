// @description Use inline element and config options in the approved order for createVirtualizer().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createVirtualizer().",
    moduleName: "lib-strata/headless/virtualize",
    factoryName: "createVirtualizer",
    configOrder: [
        {
            items: ["data", "count", "getItemKey"],
        },
        {
            layout: ["strategy", "threshold"],
        },
        {
            viewport: ["scrollElement", "overscan"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
