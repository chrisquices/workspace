import createUiEngineOptionsRule from "#eslint/helpers/create-ui-engine-options-rule.js";

export default createUiEngineOptionsRule({
    description: "Use inline element and config options in the approved image engine order.",
    moduleName: "workspace-packages/ui-engines/image",
    factoryName: "createImage",
    configOrder: [
        "src",
        {
            document: ["width", "height", "background"],
        },
        {
            viewport: [
                "element",
                "fit",
                {
                    zoom: [
                        "value",
                        "min",
                        "max",
                        "step",
                        {
                            wheel: ["enabled"],
                        },
                        {
                            pinch: ["enabled"],
                        },
                        {
                            doubleClick: ["enabled"],
                        },
                    ],
                },
                {
                    pan: [
                        {
                            offset: ["x", "y"],
                        },
                        "bounds",
                        {
                            dragPan: ["enabled"],
                        },
                    ],
                },
                {
                    rotation: ["value", "step"],
                },
                {
                    flip: [
                        {
                            horizontal: ["enabled"],
                        },
                        {
                            vertical: ["enabled"],
                        },
                    ],
                },
            ],
        },
        {
            shortcuts: ["enabled"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
