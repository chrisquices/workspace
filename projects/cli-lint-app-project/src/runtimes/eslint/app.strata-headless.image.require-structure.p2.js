// @description Use inline element and config options in the approved order for createImage().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createImage().",
    moduleName: "lib-strata/headless/image",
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
