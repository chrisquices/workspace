import createUiEngineRegionRule from "#eslint/helpers/create-ui-engine-region-rule.js";

export default createUiEngineRegionRule({
    description: "Place State after Event Listeners with subscribe, notify, and getState in order.",
    name: "State",
    after: "Event Listeners",
    index: 3,
    methods: ["subscribe", "notify", "getState"],
    orderedMethods: true,
    exclusiveMethods: true,
});
