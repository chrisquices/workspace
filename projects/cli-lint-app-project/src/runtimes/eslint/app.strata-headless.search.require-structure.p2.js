// @description Use inline element and config options in the approved order for createSearch().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createSearch().",
    moduleName: "lib-strata/headless/search",
    factoryName: "createSearch",
    configOrder: [
        {
            sources: ["id", "label", "weight", "type", "items", "collectItems", "subscribe", "collectResults"],
        },
        {
            fields: ["name", "weight"],
        },
        "query",
        "filters",
        {
            matching: [
                "mode",
                {
                    caseSensitive: ["enabled"],
                },
                {
                    diacriticSensitive: ["enabled"],
                },
                "minQueryLength",
            ],
        },
        {
            results: ["order", "batchSize"],
        },
        {
            scheduling: ["debounceMs"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
