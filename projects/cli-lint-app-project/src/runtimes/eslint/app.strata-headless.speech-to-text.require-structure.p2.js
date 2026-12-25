// @description Use inline options and the approved configuration order for createSpeechToText().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline options and the approved configuration order for createSpeechToText().",
    moduleName: "lib-strata/headless/speech-to-text",
    factoryName: "createSpeechToText",
    configOrder: [
        {
            recognition: [
                "lang",
                {
                    continuous: ["enabled"],
                },
                {
                    interimResults: ["enabled"],
                },
                "maxAlternatives",
            ],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
