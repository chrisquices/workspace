import createHeadlessOptionsRule from "#eslint/helpers/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createAudio().",
    moduleName: "lib-strata/headless/audio",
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
