// @description Use inline options and the approved configuration order for createHotkeys().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createHotkeys().",
    moduleName: "lib-strata/headless/hotkeys",
    factoryName: "createHotkeys",
    optionOrder: ["config", "bindings"],
    optionalLast: true,
    configOrder: [
        {
            input: ["target", "capture", "enabled", "platform"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
