let users = 0;
let opening;
let closing;

async function openMediaDocument() {
    await closing;

    const contexts = await chrome.runtime.getContexts({
        contextTypes: ["OFFSCREEN_DOCUMENT"],
        documentUrls: [chrome.runtime.getURL("media.html")],
    });

    if (contexts.length) return;

    await chrome.offscreen.createDocument({
        url: "media.html",
        reasons: ["BLOBS", "AUDIO_PLAYBACK"],
        justification: "Assemble media downloads and play the Higgsfield completion sound.",
    });
}

async function sendToMediaDocument(message) {
    opening ??= openMediaDocument().catch(function (error) {
        opening = undefined;
        throw error;
    });
    await opening;

    return chrome.runtime.sendMessage(Object.assign({}, message, {
        target: "offscreen",
    }));
}

// Keep the document open until every operation has finished with its audio or blob URLs.
export async function withMediaDocument(operation) {
    users++;

    try {
        return await operation(sendToMediaDocument);
    } finally {
        users--;

        if (users === 0 && opening) {
            opening = undefined;
            closing = chrome.offscreen
                .closeDocument()
                .catch(function (error) {
                    console.warn("Blackbox could not close its media document:", error);
                });
            await closing;
        }
    }
}
