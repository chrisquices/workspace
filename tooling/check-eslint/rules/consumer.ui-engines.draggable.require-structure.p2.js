import createUiEngineOptionsRule from "#eslint/helpers/create-ui-engine-options-rule.js";

export default createUiEngineOptionsRule({
    description: "Use inline element and config options in the approved draggable engine order.",
    moduleName: "workspace-packages/ui-engines/draggable",
    factoryName: "createDraggable",
    configOrder: [
        "enabled",
        {
            position: ["x", "y"],
        },
        {
            size: ["width", "height"],
        },
        {
            drag: [
                "handle",
                "axis",
                {
                    bounds: ["top", "left", "right", "bottom"],
                },
                "threshold",
            ],
        },
        {
            resize: [
                "enabled",
                "handles",
                {
                    limits: ["minWidth", "minHeight", "maxWidth", "maxHeight"],
                },
                "aspectRatio",
                "edgeSize",
            ],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
