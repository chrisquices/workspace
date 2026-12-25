// @description Use inline options and the approved configuration order for createTextToSpeech().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createTextToSpeech().",
    moduleName: "lib-strata/headless/text-to-speech",
    factoryName: "createTextToSpeech",
    configOrder: [
        {
            voice: ["uri", "lang", "loadTimeoutMs"],
        },
        {
            speech: ["rate", "pitch", "volume"],
        },
        {
            events: ["onChange", "onBoundary", "onError"],
        },
    ],
});
