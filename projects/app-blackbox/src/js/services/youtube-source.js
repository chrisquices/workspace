const videoIdPattern = /^[\w-]{11}$/;
export const youTubeDownloadMessage = "youtube:download";

export const youTubeMediaMatch = "https://*.googlevideo.com/videoplayback*";

export function isYouTubeOrigin(origin) {
    return origin === "https://www.youtube.com" || origin === "https://youtube.com";
}

export function getYouTubeVideoId(value) {
    try {
        const url = new URL(value);

        if (!isYouTubeOrigin(url.origin)) return null;

        const id = url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/shorts\/([\w-]+)\/?$/)?.[1];

        return videoIdPattern.test(id ?? "") ? id : null;
    } catch {
        return null;
    }
}

export function getYouTubeMediaUrl(value) {
    try {
        const url = new URL(value);

        if (url.protocol !== "https:" || url.port || url.username || url.password
            || !url.hostname.endsWith(".googlevideo.com") || url.pathname !== "/videoplayback") {
            return null;
        }

        return url;
    } catch {
        return null;
    }
}

// The signed playback ID and event ID identify a player session across CDN hosts.
export function getYouTubePlaybackKey(url) {
    const id = url.searchParams.get("id");
    const event = url.searchParams.get("ei");

    return /^[\w.-]{1,160}$/.test(id ?? "") && /^[\w-]{1,100}$/.test(event ?? "") ? `${id}:${event}` : null;
}

// Executed in YouTube's main world. Keep only the response for the requested video.
export function readYouTubePlayer(expectedId) {
    function summarize(response) {
        if (typeof response === "string") {
            try {
                response = JSON.parse(response);
            } catch {
                return null;
            }
        }

        const details = response?.videoDetails;

        if (details?.videoId !== expectedId || response.playabilityStatus?.status !== "OK") {
            return null;
        }

        if (details.isLive || details.isUpcoming) {
            return {
                live: true,
            };
        }

        if (!response.streamingData) return null;

        const { formats, adaptiveFormats, serverAbrStreamingUrl } = response.streamingData;

        return {
            title: details.title,
            duration: Number(details.lengthSeconds),
            formats: formats,
            adaptiveFormats: adaptiveFormats,
            serverAbrStreamingUrl: serverAbrStreamingUrl,
        };
    }

    for (const player of document.querySelectorAll("#movie_player, .html5-video-player")) {
        try {
            const result = summarize(player.getPlayerResponse?.());

            if (result) return result;
        } catch {

            // A player can be torn down while the Shorts feed swaps it out.
        }
    }

    return summarize(window.ytInitialPlayerResponse) || summarize(window.ytplayer?.config?.args?.raw_player_response);
}
