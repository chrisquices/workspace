const startedSources = new WeakMap();
const unmuteButtonSelector = ":is(button, [role=\"button\"]):is([aria-label=\"Unmute\"], :has(svg[aria-label=\"Unmute\"], svg[aria-label=\"Audio is muted\"]))";
const volumeControlSelector = "[role=\"slider\"], button[aria-label=\"Mute\"], " + unmuteButtonSelector;

function findUnmuteButton(video) {
    for (let container = video.parentElement; container && container !== document.body; container = container.parentElement) {
        if (container.querySelectorAll("video").length > 1) {
            break;
        }

        const button = container.querySelector(unmuteButtonSelector);

        if (button) return button;
    }

    return null;
}

function startWithSound(video) {
    if (!video.currentSrc || startedSources.get(video) === video.currentSrc || document.visibilityState !== "visible") {
        return;
    }

    const { left, right, top, bottom } = video.getBoundingClientRect();

    if (right <= 0 || bottom <= 0 || left >= innerWidth || top >= innerHeight || !video.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
    })) {
        return;
    }

    startedSources.set(video, video.currentSrc);

    if (!video.muted && video.volume > 0) return;

    const button = findUnmuteButton(video);

    if (button) {
        button.click();
    } else {
        if (video.volume === 0) video.volume = 0.5;

        video.muted = false;
    }
}

function onPlaying(event) {
    if (event.target instanceof HTMLVideoElement && navigator.userActivation.hasBeenActive) {
        startWithSound(event.target);
    }
}

function onFirstInteraction(event) {
    if (!event.isTrusted || !navigator.userActivation.hasBeenActive) {
        return;
    }

    document.removeEventListener("click", onFirstInteraction);

    const adjustingVolume = event.target instanceof Element && event.target.closest(volumeControlSelector);

    for (const video of document.querySelectorAll("video")) {
        if (video.paused) continue;

        if (adjustingVolume) {
            startedSources.set(video, video.currentSrc);
        } else {
            startWithSound(video);
        }
    }
}

export function setStartVideosWithSound(enabled) {
    if (enabled) {
        document.addEventListener("playing", onPlaying, true);

        // Wait for an interaction before adding sound to a video that began autoplaying muted.
        if (!navigator.userActivation.hasBeenActive) {
            document.addEventListener("click", onFirstInteraction);
        }
    } else {
        document.removeEventListener("playing", onPlaying, true);
        document.removeEventListener("click", onFirstInteraction);
    }
}
