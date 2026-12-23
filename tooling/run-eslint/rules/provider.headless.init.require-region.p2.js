import createHeadlessRegionRule from "#eslint/helpers/create-headless-region-rule.js";

export default createHeadlessRegionRule({
    description: "Place one Init region after Configuration containing one init function.",
    name: "Init",
    after: "Configuration",
    index: 1,
    methods: ["init"],
});
