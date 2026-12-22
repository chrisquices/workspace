import createUiEngineRegionRule from "#eslint/helpers/create-ui-engine-region-rule.js";

export default createUiEngineRegionRule({
    description: "Place one Destroy region last, containing one destroy function before the final init and return.",
    name: "Destroy",
    last: true,
    methods: ["destroy"],
});
