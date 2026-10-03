export async function saveMediaFile(url, filename) {
    const id = await chrome.downloads.download({url, filename, saveAs: false, conflictAction: 'uniquify'});

    return new Promise(function (resolve, reject) {
        let settled = false;
        const timer = setTimeout(function () {
            void chrome.downloads.cancel(id).catch(function () {});
            finish(new Error('The download timed out. Try again.'));
        }, 120000);

        function finish(error) {
            if (settled) return;

            settled = true;
            clearTimeout(timer);
            chrome.downloads.onChanged.removeListener(handleChange);

            if (error) reject(error);
            else resolve(id);
        }

        async function checkDownload() {
            try {
                const [item] = await chrome.downloads.search({id});

                if (!item || item.state === 'interrupted') {
                    const error = new Error(`Media download interrupted${item?.error ? ` (${item.error})` : ''}.`);
                    error.retryable = !/USER_CANCELED|FILE_/.test(item?.error || '');
                    finish(error);
                } else if (item.state === 'complete') {
                    const invalidFile = item.fileSize <= 0 || item.mime?.startsWith('text/');
                    finish(invalidFile ? new Error('The server returned an empty file or page instead of media.') : undefined);
                }
            } catch {
                finish(new Error('Could not verify the media download.'));
            }
        }

        function handleChange(delta) {
            if (delta.id === id && (delta.state || delta.error)) void checkDownload();
        }

        chrome.downloads.onChanged.addListener(handleChange);
        void checkDownload();
    });
}

export function orderMediaCandidates(candidates) {
    const unique = new Map();

    for (const candidate of candidates) {
        const key = `${candidate.url}|${(candidate.audio || []).map(track => track.url).join('|')}`;
        const previous = unique.get(key);

        if (!previous || candidate.width * candidate.height > previous.width * previous.height) unique.set(key, candidate);
    }

    return [...unique.values()].sort((a, b) => Number(Boolean(b.original)) - Number(Boolean(a.original))
        || (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)
        || (b.bitrate || 0) - (a.bitrate || 0));
}

export async function tryMediaCandidates(candidates, save, onProgress = function () {}) {
    let failure = new Error('No media variants are available.');
    const attempted = new Set();
    const failures = [];

    for (const candidate of candidates) {
        const key = `${candidate.url}|${(candidate.audio || []).map(track => track.url).join('|')}`;

        if (attempted.has(key)) continue;

        attempted.add(key);
        const quality = candidate.original ? 'original' : candidate.width && candidate.height ? `${candidate.width} × ${candidate.height}` : candidate.resolution ? `${candidate.resolution}p` : 'available quality';
        onProgress({quality, width: candidate.width, height: candidate.height,
            status: `${attempted.size > 1 ? 'Trying next quality' : 'Downloading'} · ${quality}${candidate.kind === 'dash' ? ' · combining video and audio' : ''}…`});

        try {
            const result = await save(candidate);

            return {ok: true, ...result, quality, failures, width: candidate.width, height: candidate.height, resolution: candidate.resolution};
        } catch (error) {
            if (error.retryable === false) throw error;

            failure = error;
            failures.push({quality, error: error.message});
            onProgress({status: `${quality} failed: ${error.message}`, failures});
        }
    }

    throw failure;
}

export function mediaDownloadProgress(sender, requestId) {
    return function (progress) {
        if (!sender.tab?.id || !requestId) return;

        void chrome.tabs.sendMessage(sender.tab.id, {type: 'media:progress', requestId, ...progress}, {frameId: sender.frameId}).catch(function () {});
    };
}

export async function requestMediaDownload(message, state, host) {
    const requestId = crypto.randomUUID();
    const runtime = globalThis.chrome?.runtime;

    if (!runtime?.sendMessage || !runtime?.onMessage) throw new Error('Blackbox was reloaded. Refresh this page once, then try again.');

    function progress(message) {
        if (message?.type !== 'media:progress' || message.requestId !== requestId) return;

        state.status = message.status;

        if (host) {
            host.title = message.status;

            if (message.quality) host.dataset.quality = message.width && message.height ? `${message.width}x${message.height}` : message.quality;
            if (message.failures) host.dataset.failures = JSON.stringify(message.failures);
        }
    }

    runtime.onMessage.addListener(progress);

    try {
        const result = await runtime.sendMessage({...message, requestId});

        if (host && result?.failures) host.dataset.failures = JSON.stringify(result.failures);

        return result;
    } finally {
        runtime.onMessage.removeListener(progress);
    }
}

// Chrome's worker cannot create blob URLs. Keep the assembled file in an offscreen document
// until Chrome has finished saving it, then release it even when a fallback is necessary.
let creatingDocument;

export async function saveDashMediaFile(candidate, filename) {
    const url = chrome.runtime.getURL('media.html');
    const contexts = await chrome.runtime.getContexts({contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url]});

    if (!contexts.length) {
        creatingDocument ||= chrome.offscreen.createDocument({url: 'media.html', reasons: ['BLOBS'], justification: 'Combine the selected video and audio tracks into a local download.'}).finally(function () {
            creatingDocument = null;
        });
        await creatingDocument;
    }

    const result = await chrome.runtime.sendMessage({type: 'media:prepare', target: 'offscreen', candidate});

    if (!result?.ok) throw Object.assign(new Error(result?.error || 'Could not combine the video tracks.'), {retryable: result?.retryable});
    if (!result.url.startsWith(`blob:chrome-extension://${chrome.runtime.id}/`)) throw new Error('Invalid assembled media address.');

    try {
        return await saveMediaFile(result.url, filename);
    } finally {
        await chrome.runtime.sendMessage({type: 'media:release', target: 'offscreen', url: result.url}).catch(function () {});
    }
}

export async function closeMediaDocument() {
    if (!chrome.offscreen) return;

    const contexts = await chrome.runtime.getContexts({contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL('media.html')]});

    if (contexts.length) await chrome.offscreen.closeDocument();
}
