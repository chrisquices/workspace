import { downloadErrorMessage } from "@services/media-download-service.js";

export async function downloadGeneratedImage(url, signal, downloads = globalThis.chrome?.downloads, onStatus = function () {}) {
    signal.throwIfAborted();

    if (!downloads) {
        throw new Error("Reload Blackbox to enable image downloads.");
    }

    if (!/^(https:\/\/|blob:|data:image\/)/i.test(url)) {
        throw new Error("The generated image has an unsupported download address.");
    }

    // Chrome sends the existing site cookies with HTTPS downloads.
    onStatus("starting the image download…");

    const id = await downloads.download({
        url: url,
        saveAs: false,
        conflictAction: "uniquify",
    });

    if (signal.aborted) {
        await downloads
            .cancel(id)
            .catch(function () {});
        signal.throwIfAborted();
    }

    onStatus("download started. Waiting for Chrome to confirm completion…");

    return new Promise(function (resolve, reject) {
        let settled = false;

        function cleanup() {
            downloads.onChanged.removeListener(onChanged);
            signal.removeEventListener("abort", onAbort);
        }

        function finish(error) {
            if (settled) return;

            settled = true;

            cleanup();

            if (error) {
                reject(error);
            } else {
                resolve(id);
            }
        }

        async function inspect() {
            try {
                if (settled || signal.aborted) return;

                onStatus("checking whether the image download has completed…");

                const [item] = await downloads.search({
                    id: id,
                });

                if (settled || signal.aborted) return;

                if (!item) {
                    finish(new Error("Chrome could not find the image download in its history."));
                } else if (item.state === "interrupted") {
                    const reason = item.error;

                    finish(new Error(reason ? `Chrome interrupted the image download (${reason}).` : "Chrome interrupted the image download without reporting a reason."));
                } else if (item.state === "complete") {
                    finish(item.mime?.startsWith("text/")
                        ? new Error("The download returned a page instead of an image. Check your ChatGPT session.")
                        : undefined);
                } else {
                    onStatus("image download is in progress. Waiting for completion…");
                }
            } catch (error) {
                finish(new Error(`Could not check the image download in Chrome: ${downloadErrorMessage(error)}`));
            }
        }

        const onChanged = function (delta) {
            if (delta.id === id && (delta.state || delta.error)) {
                void inspect();
            }
        };

        const onAbort = function () {
            void downloads
                .cancel(id)
                .catch(function () {});

            finish(new DOMException("Stopped", "AbortError"));
        };

        downloads.onChanged.addListener(onChanged);
        signal.addEventListener("abort", onAbort, {
            once: true,
        });

        // The download may have completed before its ID was returned.
        void inspect();
    });
}

