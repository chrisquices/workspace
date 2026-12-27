import { watchDownloadVisibility } from "@js/content/site-settings.js";
import { renderMediaDownloadButton } from "@js/content/media-control.js";
import { downloadErrorMessage, requestMediaDownload } from "@services/media-download-service.js";
import { getYouTubeVideoId, youTubeDownloadMessage } from "@services/youtube-source.js";

let control;
let frame;

function activePlayer() {
    function ready(player) { return (player.querySelector("video") && player.checkVisibility()); }

    if (!location.pathname.startsWith("/shorts/")) {
        return [...document.querySelectorAll("#movie_player")].find(ready);
    }

    const active = [...document.querySelectorAll("ytd-reel-video-renderer[is-active] .html5-video-player")].find(ready);

    if (active) return active;

    const shorts = [...document.querySelectorAll("#shorts-player.html5-video-player, #shorts-player .html5-video-player")].filter(ready);

    return shorts.length === 1 ? shorts[0] : undefined;
}

function placeButton(host, player, container) {
    const inToolbar = container !== player;

    // The Shorts toolbar sits above the video player's stacking context.
    host.style.position = inToolbar ? "relative" : "";
    host.style.inset = inToolbar ? "auto" : "";
    host.style.flex = inToolbar ? "0 0 auto" : "";

    if (inToolbar) {
        container.prepend(host);
    } else {
        host.style.top = "12px";
        host.style.bottom = "auto";

        container.append(host);
    }
}

function mount() {
    frame = undefined;
    const videoId = getYouTubeVideoId(location.href);
    const player = videoId && activePlayer();
    const reel = player && location.pathname.startsWith("/shorts/")
        ? player.closest("ytd-reel-video-renderer") ?? document.querySelector("ytd-reel-video-renderer[is-active]")
        : null;
    const container = reel?.querySelector(".player-controls ytd-shorts-player-controls #right-controls") ?? player;

    if (control?.videoId === videoId && control?.player === player) {
        if (control.host.parentElement !== container) {
            placeButton(control.host, player, container);
        }

        return;
    }

    if (control) {
        control.destroy();
        control.host.remove();

        control = undefined;
    }

    if (!player) return;

    const host = document.createElement("blackbox-video-download");

    placeButton(host, player, container);

    const button = renderMediaDownloadButton(host.attachShadow({
        mode: "closed",
    }), submit, "Download YouTube video");

    control = {
        state: button.state,
        destroy: button.destroy,
        player: player,
        videoId: videoId,
        host: host,
    };

    async function submit(event) {
        const { state } = button;

        if (!event.isTrusted || state.processing || !host.isConnected || getYouTubeVideoId(location.href) !== videoId || activePlayer() !== player) {
            return;
        }

        state.processing = true;
        state.outcome = "";
        state.status = "Finding YouTube playback streams…";
        try {
            const result = await requestMediaDownload({
                type: youTubeDownloadMessage,
                videoId: videoId,
            }, state, host);

            state.outcome = "success";
            state.status = `Saved ${result.filename} · ${result.quality}`;
        } catch (error) {
            state.outcome = "error";
            state.status = downloadErrorMessage(error);
            host.title = "";
        } finally {
            state.processing = false;
        }
    }
}

function scheduleMount() {
    frame ??= requestAnimationFrame(mount);
}

new MutationObserver(scheduleMount).observe(document, {
    childList: true,
    subtree: true,
    attributeFilter: ["is-active"],
});
navigation.addEventListener("currententrychange", scheduleMount);
document.addEventListener("yt-navigate-finish", scheduleMount);
document.addEventListener("loadedmetadata", scheduleMount, true);
mount();

watchDownloadVisibility("youtube", "blackbox-video-download");
