// @description Use inline element and config options in the approved order for createVideo().
import createHeadlessOptionsRule from "#eslint/create-headless-options-rule.js";

export default createHeadlessOptionsRule({
    description: "Use inline element and config options in the approved order for createVideo().",
    moduleName: "lib-strata/headless/video",
    factoryName: "createVideo",
    configOrder: [
        "videoId",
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
                    autoplay: ["enabled", "muted"],
                },
                {
                    loop: ["enabled"],
                },
            ],
        },
        "poster",
        {
            thumbnails: ["src", "scale"],
        },
        {
            captions: ["src", "language", "label", "kind", "default"],
        },
        {
            caption: ["src", "language", "label", "kind", "default", "active", "readyState"],
        },
        {
            shortcuts: ["enabled", "seekStep", "volumeStep"],
        },
        {
            touchGestures: ["enabled"],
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
            watchProgress: ["enabled", "saveInterval"],
        },
        {
            persistSettings: ["enabled"],
        },
        {
            events: ["onChange", "onError", "onSingleClick", "onDoubleClick", "onSingleTap", "onDoubleTap"],
        },
    ],
});
