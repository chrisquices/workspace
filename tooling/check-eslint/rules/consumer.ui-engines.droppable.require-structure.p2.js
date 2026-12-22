import createUiEngineOptionsRule from "#eslint/helpers/create-ui-engine-options-rule.js";

export default createUiEngineOptionsRule({
    description: "Use inline element and config options in the approved droppable engine order.",
    moduleName: "workspace-packages/ui-engines/droppable",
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
