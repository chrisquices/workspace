// @description Place State after Event Listeners with subscribe, notify, and getState in order.
import createHeadlessRegionRule from "#eslint/create-headless-region-rule.js";

export default createHeadlessRegionRule({
    description: "Place State after Event Listeners with subscribe, notify, and getState in order.",
    name: "State",
    after: "Event Listeners",
    index: 3,
    methods: ["subscribe", "notify", "getState"],
    orderedMethods: true,
    exclusiveMethods: true,
});
