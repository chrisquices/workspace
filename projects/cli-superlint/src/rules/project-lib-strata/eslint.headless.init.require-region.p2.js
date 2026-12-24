// @description Place one Init region after Configuration containing one init function.
import createHeadlessRegionRule from "#eslint/create-headless-region-rule.js";

export default createHeadlessRegionRule({
    description: "Place one Init region after Configuration containing one init function.",
    name: "Init",
    after: "Configuration",
    index: 1,
    methods: ["init"],
});
