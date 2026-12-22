import createUiEngineOptionsRule from "#eslint/helpers/create-ui-engine-options-rule.js";

export default createUiEngineOptionsRule({
    description: "Use inline element and config options in the approved dropzone engine order.",
    moduleName: "workspace-packages/ui-engines/dropzone",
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
