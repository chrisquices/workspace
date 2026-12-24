// @description Use inline element and config options in the approved order for createDropzone().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createDropzone().",
    moduleName: "lib-strata/headless/dropzone",
    factoryName: "createDropzone",
    configOrder: [
        "enabled",
        {
            files: [
                "accept",
                "exclude",
                {
                    limits: ["minSize", "maxSize", "maxFiles", "maxTotalSize"],
                },
                {
                    multiple: ["enabled"],
                },
                {
                    dedupe: ["enabled"],
                },
            ],
        },
        {
            picker: [
                {
                    openOnClick: ["enabled"],
                },
            ],
        },
        {
            previews: [
                {
                    video: ["enabled"],
                },
            ],
        },
        {
            thumbnails: [
                {
                    image: ["enabled"],
                },
                {
                    video: ["enabled"],
                },
                {
                    audio: ["enabled"],
                },
            ],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
