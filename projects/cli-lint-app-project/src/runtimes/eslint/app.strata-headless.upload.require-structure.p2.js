// @description Use inline options and the approved configuration order for createUpload().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createUpload().",
    moduleName: "lib-strata/headless/upload",
    factoryName: "createUpload",
    optionOrder: ["transport", "config"],
    configOrder: [
        {
            queue: ["enabled", "concurrency"],
        },
        {
            files: ["accept", "exclude", "minSize", "maxSize"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
