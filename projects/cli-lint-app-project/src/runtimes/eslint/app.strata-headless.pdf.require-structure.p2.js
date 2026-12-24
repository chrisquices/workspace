// @description Use inline element and config options in the approved order for createPdf().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createPdf().",
    moduleName: "lib-strata/headless/pdf",
    factoryName: "createPdf",
    configOrder: [
        "source",
        "page",
        {
            viewport: [
                "element",
                "fit",
                "rotation",
                {
                    zoom: ["value", "min", "max", "step"],
                },
                {
                    rendering: ["pixelRatio", "maxCanvasPixels"],
                },
            ],
        },
        {
            shortcuts: ["enabled"],
        },
        {
            request: ["password", "httpHeaders", "withCredentials"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
