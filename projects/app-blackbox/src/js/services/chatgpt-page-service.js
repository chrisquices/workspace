
// This function is serialized by Chrome. Keep every DOM helper inside it.
export function chatgptPageAction({ action, expectedUrl }) {
    const expected = new URL(expectedUrl);

    if (location.origin !== expected.origin || location.pathname !== expected.pathname) {
        return {
            error: "The conversation changed. Start again in the conversation you want to use.",
        };
    }

    const thread = document.querySelector("#thread") ?? document;
    const turns = Array.from(thread.querySelectorAll("[data-testid^=\"conversation-turn-\"]"));
    const first = turns.find(function (turn) { return (turn.getAttribute("data-testid") === "conversation-turn-1"); });

    if (!first) {
        return {
            error: "Open a conversation and scroll to its first message before starting.",
        };
    }

    function label(element) {
        return ((element.getAttribute("aria-label") || element.textContent || "")
            .trim()
            .toLowerCase());
    }

    function enabled(button) { return (!button.disabled && button.getAttribute("aria-disabled") !== "true"); }

    const firstIndex = turns.indexOf(first);
    const nextTurn = turns[firstIndex + 1];

    // Only the response directly after the first user turn belongs to this flow.
    const response = nextTurn && !nextTurn.querySelector("[data-message-author-role=\"user\"]") ? nextTurn : null;

    // Preserve visible block boundaries (e.g. “Worked for…” followed by “Sorry”).
    const text = (response?.innerText ?? response?.textContent)?.trim() ?? "";
    const workedFor = /\bworked\s+for\b/i.test(text);
    const progressNode = response && Array
        .from(response.querySelectorAll("span, div, p"))
        .find(function (node) { return (!node.children.length && /^(thinking|analyzing|generating(?: image)?|creating(?: image)?)[.\s…]*$/i.test(node.textContent.trim())); });
    const loadingImage = response?.querySelector("[data-testid=\"image-gen-loading-state\"], [data-testid=\"image-gen-loading-progress\"], [aria-label=\"Generating image...\"]");
    const progress = response
        ?.querySelector("[data-testid=\"image-gen-loading-progress\"]")?.textContent
        ?.match(/\b\d{1,3}%/)?.[0] ?? "";

    // Finished responses can retain Thinking/Analyzing inside their reasoning details.
    const busy = !workedFor && Boolean(
        loadingImage
        || thread.querySelector("[data-testid=\"stop-button\"], button[aria-label=\"Stop generating\"], button[aria-label=\"Stop streaming\"]")
        || progressNode,
    );
    const imageElements = Array.from(response?.querySelectorAll("img[alt^=\"Generated image\"]") ?? []);
    const images = [
        ...new Set(imageElements
            .filter(function (image) { return (image.complete && image.naturalWidth > 0); })
            .map(function (image) { return (image.currentSrc || image.src); })
            .filter(Boolean)),
    ];
    const signature = JSON.stringify([
        response?.getAttribute("data-turn-id-container"),
        response
            ?.querySelector("[data-message-id]")
            ?.getAttribute("data-message-id"),
        text,
        imageElements.map(function (image) { return (image.currentSrc || image.src); }),
    ]);
    const loadingStatus = loadingImage ? "Generating image" : "Generating response";
    const snapshot = {
        busy: busy,
        signature: signature,
        images: images,
        imageCount: imageElements.length,
        activity: busy ? progressNode?.textContent?.trim() || loadingStatus : "",
        progress: progress,
        workedFor: workedFor,
        hasResponse: Boolean(response),
        refused: /\bsorry\b/i.test(text),
        textComplete: workedFor || Boolean(text && response?.querySelector("[data-testid=\"copy-turn-action-button\"]")),
    };

    if (action === "inspect") {
        return snapshot;
    }

    if (busy) {
        return {
            error: "ChatGPT is still generating. Wait for it to finish before restarting.",
        };
    }

    if (action === "find-edit" || action === "edit") {
        if (!first.querySelector("[data-message-author-role=\"user\"]")) {
            return {
                error: "The first message is already being edited. Finish or cancel that edit first.",
            };
        }

        const button = Array
            .from(first.querySelectorAll("button"))
            .find(function (item) { return (label(item) === "edit message"); });

        if (!button || !enabled(button)) {
            return {
                error: "Could not find Edit message on the first message.",
            };
        }

        if (action === "find-edit") {
            snapshot.found = true;

            return snapshot;
        }

        button.click();

        return snapshot;
    }

    if (action === "find-send" || action === "send") {
        const editor = first.querySelector("textarea, [contenteditable=\"true\"]");
        const button = Array
            .from(first.querySelectorAll("button"))
            .find(function (item) { return (["send", "send message"].includes(label(item))); });

        if (!editor || !button || !enabled(button)) {
            return {
                error: "Could not find Send in the first message editor. No other message was sent.",
            };
        }

        if (action === "find-send") {
            return {
                found: true,
            };
        }

        // Preserve the original prompt and attachments exactly; do not touch the composer.
        button.click();

        return {
            sent: true,
        };
    }

    return {
        error: "Unknown conversation action.",
    };
}

export async function executeChatgptAction(context, action, signal) {
    signal.throwIfAborted();

    if (!globalThis.chrome?.scripting) {
        throw new Error("Load the Blackbox extension and open a ChatGPT conversation to start.");
    }

    const tab = await chrome.tabs.get(context.tabId);

    signal.throwIfAborted();

    if (!tab.active) {
        throw new Error("The ChatGPT tab is no longer active. Start again when you return to it.");
    }

    const target = context.documentId
        ? {
                tabId: context.tabId,
                documentIds: [context.documentId],
            }
        : {
                tabId: context.tabId,
            };
    const [injection] = await chrome.scripting.executeScript({
        target: target,
        func: chatgptPageAction,
        args: [
            {
                action: action,
                expectedUrl: context.url,
            },
        ],
        world: "ISOLATED",
    });

    signal.throwIfAborted();

    if (!injection?.result) {
        throw new Error("Could not read the ChatGPT conversation. Reload the page and try again.");
    }

    if (injection.result.error) {
        throw new Error(injection.result.error);
    }

    context.documentId ??= injection.documentId;

    return injection.result;
}
