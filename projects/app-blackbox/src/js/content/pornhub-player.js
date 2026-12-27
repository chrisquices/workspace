let autoplayEnabled = false;
let focusEnabled = false;
let autoplayState = "ready";
let interruptedSource;
let focusHandled = false;
const observer = new MutationObserver(updatePlayer);

function stopWatching() {
    observer.disconnect();
    document.removeEventListener("loadstart", updatePlayer, true);
    document.removeEventListener("loadedmetadata", updatePlayer, true);
    document.removeEventListener("canplay", updatePlayer, true);
    document.removeEventListener("playing", updatePlayer, true);
    document.removeEventListener("visibilitychange", updatePlayer);
    window.removeEventListener("focus", updatePlayer);
}

function waitingForPlayer() {
    return (autoplayEnabled && autoplayState !== "done") || (focusEnabled && !focusHandled);
}

async function startPlayback(video, source) {
    const retrying = autoplayState === "interrupted";

    autoplayState = "starting";
    try {
        await video.play();
    } catch (error) {
        if (!retrying && error.name === "AbortError") {

            // The player may reload its source while the first play request is still pending.
            autoplayState = "interrupted";
            interruptedSource = source;

            updatePlayer();

            return;
        }

        console.debug("Blackbox: Pornhub autoplay did not start.", error);
    }

    autoplayState = "done";

    if (!waitingForPlayer()) stopWatching();
}

function updatePlayer(event) {
    if (!waitingForPlayer()) return;

    const video = document.querySelector("#vpContentContainer #player video.mgp_videoElement");

    if (!video) return;

    const source = video.srcObject || video.getAttribute("src")
        || video.querySelector("source[src]:not([src=''])")?.src || video.currentSrc;

    if (!source) return;

    if (focusEnabled && !focusHandled && document.visibilityState === "visible" && document.hasFocus()) {
        const player = video.closest(".mgp_container[tabindex]");

        if (player) {
            const active = document.activeElement;

            if (!active || active === document.body || active === document.documentElement) {

                // Let the site's keyboard handlers receive keys through its existing focus target.
                player.focus({
                    preventScroll: true,
                });

                focusHandled = document.activeElement === player;
            } else {
                focusHandled = true;
            }
        }
    }

    const canStart = autoplayState === "ready"
        || (autoplayState === "interrupted" && (event?.target === video || source !== interruptedSource));

    if (autoplayEnabled && canStart) {
        if (video.paused && video.currentTime === 0) {
            void startPlayback(video, source);
        } else {
            autoplayState = "done";
        }
    }

    if (!waitingForPlayer()) stopWatching();
}

export function setPornhubPlayerOptions(autoplay, focus) {
    autoplayEnabled = autoplay;
    focusEnabled = focus;

    if (!waitingForPlayer()) {
        stopWatching();

        return;
    }

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "tabindex"],
    });
    document.addEventListener("loadstart", updatePlayer, true);
    document.addEventListener("loadedmetadata", updatePlayer, true);
    document.addEventListener("canplay", updatePlayer, true);
    document.addEventListener("playing", updatePlayer, true);
    document.addEventListener("visibilitychange", updatePlayer);
    window.addEventListener("focus", updatePlayer);
    updatePlayer();
}
