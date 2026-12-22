import createUiEngineRegionRule from "#eslint/helpers/create-ui-engine-region-rule.js";

export default createUiEngineRegionRule({
    description: "Place Reactive Configuration immediately after State as the fifth engine region.",
    name: "Reactive Configuration",
    after: "State",
    index: 4,
});
