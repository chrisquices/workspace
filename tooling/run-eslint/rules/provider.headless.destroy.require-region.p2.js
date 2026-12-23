import createHeadlessRegionRule from "#eslint/helpers/create-headless-region-rule.js";

export default createHeadlessRegionRule({
    description: "Place one Destroy region last, containing one destroy function before the final init and return.",
    name: "Destroy",
    last: true,
    methods: ["destroy"],
});
