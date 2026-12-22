import createUiEngineRegionRule from "#eslint/helpers/create-ui-engine-region-rule.js";

export default createUiEngineRegionRule({
    description: "Place the Event Listeners region after Init with its cleanup collection and registration functions.",
    name: "Event Listeners",
    after: "Init",
    index: 2,
    constants: ["cleanups"],
    methods: ["registerEventListener", "registerAllEventListeners"],
});
