// @description Use inline element and config options in the approved order for createDroppable().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createDroppable().",
    moduleName: "lib-strata/headless/droppable",
    factoryName: "createDroppable",
    configOrder: [
        "getPayload",
        "canDrop",
        {
            drag: ["threshold", "suppressClick", "autoScroll"],
        },
        {
            events: ["onChange", "onError", "onDrop"],
        },
    ],
});
