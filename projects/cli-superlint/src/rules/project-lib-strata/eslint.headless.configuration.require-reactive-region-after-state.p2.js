// @description Place Reactive Configuration immediately after State as the fifth region in the factory.
import createHeadlessRegionRule from "#eslint/create-headless-region-rule.js";

export default createHeadlessRegionRule({
    description: "Place Reactive Configuration immediately after State as the fifth region in the factory.",
    name: "Reactive Configuration",
    after: "State",
    index: 4,
});
