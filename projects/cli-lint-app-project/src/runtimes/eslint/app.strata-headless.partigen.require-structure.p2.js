// @description Use inline options and the approved configuration order for createPartigen().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createPartigen().",
    moduleName: "lib-strata/headless/partigen",
    factoryName: "createPartigen",
    configOrder: [
        {
            rendering: ["factory", "resolution", "background"],
        },
        {
            brush: ["radius", "depth", "mode"],
        },
        {
            character: ["color"],
        },
        {
            limits: ["maxObjects"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
