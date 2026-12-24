// @description Use inline element and config options in the approved order for createDraggable().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createDraggable().",
    moduleName: "lib-strata/headless/draggable",
    factoryName: "createDraggable",
    configOrder: [
        "enabled",
        {
            snap: ["enabled"],
        },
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
