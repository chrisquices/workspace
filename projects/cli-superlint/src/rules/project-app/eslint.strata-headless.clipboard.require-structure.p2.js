// @description Use inline options and the approved configuration order for createClipboard().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createClipboard().",
    moduleName: "lib-strata/headless/clipboard",
    factoryName: "createClipboard",
    configOrder: [
        {
            events: ["onChange", "onError"],
        },
    ],
});
