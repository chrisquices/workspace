import {fetchMetaMediaTrack} from './services/meta-media-service.js';
import {muxMp4Tracks} from './services/mp4-service.js';

const tracks = new Map();
const files = new Set();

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
            files.add(url);

            return {ok: true, url};
        } catch (error) {
            if (error.retryable === false) throw error;

            failure = error;
        }
    }

    throw failure;
}

chrome.runtime.onMessage.addListener(function (message, sender, respond) {
    if (message?.target !== 'offscreen' || sender.id !== chrome.runtime.id || sender.tab) return;
    if (message.type === 'media:release') {
        if (files.delete(message.url)) URL.revokeObjectURL(message.url);

        respond({ok: true});

        return;
    }
    if (message.type !== 'media:prepare') return;

    prepare(message.candidate).then(respond).catch(error => respond({ok: false, error: error.message, retryable: error.retryable}));

    return true;
});
