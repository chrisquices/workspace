// @description Place the Event Listeners region after Init with its cleanup collection and registration functions.
import createHeadlessRegionRule from "#eslint/create-headless-region-rule.js";

export default createHeadlessRegionRule({
    description: "Place the Event Listeners region after Init with its cleanup collection and registration functions.",
    name: "Event Listeners",
    after: "Init",
    index: 2,
    constants: ["cleanups"],
    methods: ["registerEventListener", "registerAllEventListeners"],
});
