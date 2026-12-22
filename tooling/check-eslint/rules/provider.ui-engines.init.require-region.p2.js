import createUiEngineRegionRule from "#eslint/helpers/create-ui-engine-region-rule.js";

export default createUiEngineRegionRule({
    description: "Place one Init region after Configuration containing one init function.",
    name: "Init",
    after: "Configuration",
    index: 1,
    methods: ["init"],
});
