// @description Use inline options and the approved configuration order for createToaster().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createToaster().",
    moduleName: "lib-strata/headless/toast",
    factoryName: "createToaster",
    configOrder: [
        {
            limits: ["maxVisible"],
        },
        {
            timing: ["durationMs", "removalDelayMs"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
