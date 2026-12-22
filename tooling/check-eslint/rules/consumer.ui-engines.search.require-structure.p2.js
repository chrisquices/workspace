import createUiEngineOptionsRule from "#eslint/helpers/create-ui-engine-options-rule.js";

export default createUiEngineOptionsRule({
    description: "Use inline element and config options in the approved search engine order.",
    moduleName: "workspace-packages/ui-engines/search",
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
