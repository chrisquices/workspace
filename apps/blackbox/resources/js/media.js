import chimeUrl from '../audio/chime.mp3?url';
import {fetchMetaMediaTrack} from './services/meta-media-service.js';
import {muxMp4Tracks} from './services/mp4-service.js';

const tracks = new Map();
const files = new Map();

function loadTrack(url) {
    if (tracks.has(url)) return tracks.get(url);

    const request = fetchMetaMediaTrack(url);
    tracks.set(url, request);

    return request;
}

async function prepare(candidate) {
    const video = await loadTrack(candidate.url);
    const audioTracks = candidate.audio || [];
    let failure;

    for (const audio of audioTracks.length ? audioTracks : [null]) {
        try {
            const blob = muxMp4Tracks(video, audio ? await loadTrack(audio.url) : null);
            const url = URL.createObjectURL(blob);
            files.set(url, undefined);

            return {ok: true, url};
        } catch (error) {
            if (error.retryable === false) throw error;

            failure = error;
        }
    }

    throw failure;
}

function playChime() {
    return new Promise((resolve, reject) => {
        const chime = new Audio(chimeUrl);
        chime.onended = () => resolve({ok: true});
        chime.onerror = () => reject(new Error('Could not load the bundled chime.'));
        chime.play().catch(reject);
    });
}

chrome.runtime.onMessage.addListener(function (message, sender, respond) {
    if (message?.target !== 'offscreen' || sender.id !== chrome.runtime.id || sender.tab) return;
    if (message.type === 'media:play-chime') {
        playChime().then(respond).catch(error => respond({ok: false, error: error.message}));

        return true;
    }
    if (message.type === 'media:release') {
        const release = files.get(message.url);
        if (files.delete(message.url)) URL.revokeObjectURL(message.url);

        Promise.resolve().then(() => release?.()).then(() => respond({ok: true}));

        return true;
    }
    if (message.type === 'media:prepare-youtube') {
        // Chrome resets the worker's idle timer on messages from an offscreen document.
        const heartbeat = setInterval(() => chrome.runtime.sendMessage({type: 'media:keepalive'}).catch(() => {}), 20000);
        import('./services/youtube-media-service.js').then(({prepareYouTubeDownload}) => prepareYouTubeDownload(message.candidate))
            .then(({blob, release}) => {
                const url = URL.createObjectURL(blob);
                files.set(url, release);
                respond({ok: true, url});
            }).catch(error => respond({ok: false, error: error.message, retryable: error.retryable}))
            .finally(() => clearInterval(heartbeat));

        return true;
    }
    if (message.type !== 'media:prepare') return;

    prepare(message.candidate).then(respond).catch(error => respond({ok: false, error: error.message, retryable: error.retryable}));

    return true;
});
