import createUiEngineOptionsRule from "#eslint/helpers/create-ui-engine-options-rule.js";

export default createUiEngineOptionsRule({
    description: "Use inline element and config options in the approved audio engine order.",
    moduleName: "workspace-packages/ui-engines/audio",
    factoryName: "createAudio",
    configOrder: [
        "audioId",
        "playerContainer",
        {
            sources: ["src", "type"],
        },
        {
            playback: [
                "volume",
                "muted",
                "rate",
                {
                    autoplay: ["enabled"],
                },
                {
                    loop: ["enabled"],
                },
            ],
        },
        {
            shortcuts: ["enabled", "seekStep", "volumeStep"],
        },
        {
            mediaSession: [
                "title",
                "artist",
                "album",
                {
                    artwork: ["src", "sizes", "type"],
                },
            ],
        },
        {
            pitch: ["enabled", "semitones"],
        },
        {
            watchProgress: ["enabled", "saveInterval"],
        },
        {
            persistSettings: ["enabled"],
        },
        {
            events: ["onChange", "onError"],
        },
    ],
});
