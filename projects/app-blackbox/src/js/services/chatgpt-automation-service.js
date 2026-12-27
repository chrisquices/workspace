import { isChatGPTUrl } from "@services/chatgpt-service.js";
import { executeChatgptAction } from "@services/chatgpt-page-service.js";
import { downloadGeneratedImage } from "@services/download-service.js";

export function waitForAutomationDelay(milliseconds, signal, onTick = undefined) {
    signal.throwIfAborted();

    return new Promise(function (resolve, reject) {
        const startedAt = Date.now();
        const countdown = onTick
            ? setInterval(
                    function () {
                        const remaining = Math.max(0, milliseconds - (Date.now() - startedAt));

                        if (!signal.aborted && remaining > 0) {
                            onTick(remaining);
                        }
                    },
                    1000,
                )
            : undefined;

        function onAbort() {
            clearTimeout(timer);
            clearInterval(countdown);
            reject(new DOMException("Stopped", "AbortError"));
        }

        const timer = setTimeout(
            function () {
                clearInterval(countdown);
                signal.removeEventListener("abort", onAbort);
                resolve();
            },
            milliseconds,
        );

        signal.addEventListener("abort", onAbort, {
            once: true,
        });
    });
}

export function createChatgptAutomation({
    getSettings,
    onChange,
    execute = executeChatgptAction,
    download = downloadGeneratedImage,
    wait = waitForAutomationDelay,
    random = Math.random,
}) {
    let currentRun = null;

    function randomDelay(minimum, maximum) { return (minimum + Math.floor(random() * (maximum - minimum + 1))); }

    function stop() {
        if (!currentRun) return;

        currentRun.abort();

        currentRun = null;

        onChange({
            isProcessing: false,
            status: "Stopped",
            error: "",
        });
    }

    async function start(tab) {
        if (currentRun) return;

        const run = new AbortController();
        const { signal } = run;

        currentRun = run;
        let lastStep = "";

        function status(message) {
            signal.throwIfAborted();

            lastStep = message;

            onChange({
                isProcessing: true,
                status: message,
                error: "",
            });
        }

        async function pause(milliseconds, message) {
            function update(remaining) { return (status(`${message} (${Math.ceil(remaining / 1000)}s).`)); }

            update(milliseconds);
            await wait(milliseconds, signal, update);
        }

        function activity(snapshot) { return (`ChatGPT is “${snapshot.activity || "generating"}”${snapshot.progress ? ` (${snapshot.progress})` : ""}`); }

        status("Checking the active ChatGPT tab…");

        try {
            if (!Number.isInteger(tab?.id) || !isChatGPTUrl(tab?.url)) {
                throw new Error("Open a ChatGPT conversation in the loaded Blackbox extension to start.");
            }

            const context = {
                tabId: tab.id,
                url: tab.url,
                documentId: undefined,
            };

            const perform = async function (action) {
                signal.throwIfAborted();

                const result = await execute(context, action, signal);

                signal.throwIfAborted();

                return result;
            };

            status("Looking for the first conversation message and its response…");

            let snapshot = await perform("inspect");
            let completedCycles = 0;
            let restartReason = "First message found. Starting the first-message flow";

            while (!signal.aborted) {
                while (snapshot.busy) {
                    await pause(3000, `${activity(snapshot)}. Checking again before editing`);
                    status("Checking whether the existing ChatGPT generation has finished…");

                    snapshot = await perform("inspect");
                }

                // Start and every restart use this same first-message Edit → Send flow.
                if (completedCycles === 0 && snapshot.workedFor) {
                    restartReason = "Found “Worked for”. Generation has finished. Restarting the first-message flow";
                }

                await pause(randomDelay(5000, 10000), restartReason);

                if (completedCycles > 0 && !getSettings().autoRestart) {
                    signal.throwIfAborted();
                    onChange({
                        isProcessing: false,
                        status: "Auto-restart was turned off. No further message was sent.",
                        error: "",
                    });

                    break;
                }

                status("Looking for “Edit message” on the first conversation message…");
                await perform("find-edit");
                status("Found “Edit message”. Clicking it…");

                const baseline = await perform("edit");

                await pause(randomDelay(1000, 3000), "Clicked “Edit message”. Waiting before looking for “Send”");
                status("Looking for “Send” inside the first message editor…");
                await perform("find-send");
                status("Found “Send”. Clicking it to resend the unchanged first message…");
                await perform("send");

                let freshResponse = false;
                let stableSignature = null;
                let unchangedPolls = 0;
                let poll = 0;
                let nextCheck = "Clicked “Send”. Waiting for a new ChatGPT response; checking again";

                while (!signal.aborted) {
                    await pause(3000, nextCheck);

                    poll += 1;

                    status(`Reply check ${poll}: looking for “Worked for”, “sorry”, Thinking/Analyzing, and a generated image…`);

                    snapshot = await perform("inspect");
                    freshResponse ||= snapshot.busy || (snapshot.hasResponse && snapshot.signature !== baseline.signature);

                    if (!freshResponse || (!snapshot.busy && snapshot.signature === baseline.signature)) {
                        unchangedPolls += 1;
                        nextCheck = `Reply check ${poll}: the old response is still visible. Waiting for the replacement response; checking again`;

                        if (unchangedPolls >= 20) {
                            throw new Error("ChatGPT did not start a new response. Check the first message and try again.");
                        }

                        continue;
                    }

                    if (!snapshot.hasResponse) {
                        stableSignature = null;
                        nextCheck = `Reply check ${poll}: no replacement response is visible yet. Checking again`;

                        continue;
                    }

                    if (snapshot.busy) {
                        stableSignature = null;
                        nextCheck = snapshot.refused
                            ? `Reply check ${poll}: found “sorry”, but ${activity(snapshot)}. Still waiting; this is not a failure yet. Checking again`
                            : `Reply check ${poll}: no “sorry” found. ${activity(snapshot)}. Checking again`;

                        continue;
                    }

                    if (snapshot.refused) {
                        status(`Reply check ${poll}: found “sorry” in the response. This attempt failed.`);

                        break;
                    }

                    if (snapshot.workedFor && !getSettings().autoDownload) {
                        status(`Reply check ${poll}: found “Worked for”; generation has finished. Auto-download is off.`);

                        break;
                    }

                    const completion = snapshot.workedFor ? "Found “Worked for”; generation has finished. " : "";

                    let message;

                    if (snapshot.images.length) {
                        message = "no “sorry” found. Generated image found; confirming it is finished on the next check";
                    } else if (snapshot.imageCount) {
                        message = "no “sorry” found. Generated image found but still loading; checking again";
                    } else if (snapshot.workedFor) {
                        message = "checking once more for an image before restarting";
                    } else {
                        message = "no “sorry”, Thinking/Analyzing, or loaded generated image found. Checking again";
                    }

                    nextCheck = `${completion}Reply check ${poll}: ${message}`;

                    // Two matching polls prevent downloading a transient preview or stale branch.
                    if (stableSignature !== snapshot.signature) {
                        stableSignature = snapshot.signature;

                        continue;
                    }

                    if (snapshot.images.length) {
                        status(`${completion}Reply check ${poll}: generated image is loaded and unchanged across two checks.`);

                        break;
                    }

                    if (snapshot.workedFor && !snapshot.imageCount) {
                        status(`${completion}No generated image is available to download.`);

                        break;
                    }

                    if (snapshot.textComplete && !snapshot.workedFor) {
                        throw new Error("ChatGPT finished without a generated image. Check its response before restarting.");
                    }
                }

                signal.throwIfAborted();

                completedCycles += 1;
                let downloaded = 0;

                if (!snapshot.refused && getSettings().autoDownload) {
                    for (const url of snapshot.images) {
                        const imageLabel = `Image ${downloaded + 1} of ${snapshot.images.length}`;

                        await pause(randomDelay(1000, 3000), `${imageLabel} confirmed. Waiting before downloading`);
                        signal.throwIfAborted();

                        if (!getSettings().autoDownload) {
                            break;
                        }

                        status(`${imageLabel}: starting the download…`);
                        await download(url, signal, undefined, function (message) { return (status(`${imageLabel}: ${message}`)); });
                        signal.throwIfAborted();

                        downloaded += 1;

                        status(`${imageLabel}: download completed successfully.`);
                    }
                }

                const completion = snapshot.workedFor ? "Found “Worked for”. Generation has finished. " : "";
                let result;

                if (snapshot.refused) {
                    result = "Found “sorry” in the response. This attempt failed.";
                } else if (!snapshot.images.length) {
                    result = snapshot.imageCount
                        ? "Auto-download is off. Skipping the generated image download."
                        : "No generated image is available to download.";
                } else if (downloaded === snapshot.images.length) {
                    result = `Downloaded ${downloaded} of ${snapshot.images.length} generated images successfully.`;
                } else {
                    result = `Generated image ready. Downloaded ${downloaded} of ${snapshot.images.length}; Auto-download is off, so the rest are skipped.`;
                }

                const outcome = completion + result;

                if (!getSettings().autoRestart) {
                    onChange({
                        isProcessing: false,
                        status: `${outcome} Auto-restart is off. Stopped.`,
                        error: "",
                    });

                    break;
                }

                restartReason = `${outcome} Restarting the first-message flow`;
            }
        } catch (error) {
            if (!signal.aborted) {
                onChange({
                    isProcessing: false,
                    status: `Stopped during: ${lastStep}`,
                    error: error instanceof Error ? error.message : "Automation stopped unexpectedly.",
                });
            }
        } finally {
            if (currentRun === run) currentRun = null;
        }
    }

    return {
        start: start,
        stop: stop,
    };
}
