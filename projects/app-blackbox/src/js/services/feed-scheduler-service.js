import * as repository from "@repositories/feed-repository.js";
import { feedInterval, isFeedThumbnail, parseFeedAccount, validateFeedItem } from "@services/feed-service.js";

export const feedStateKey = "blackbox:feed";
const tabKey = "blackbox:feed-tab";
const dailyAlarm = "blackbox:feed-daily";
const stepAlarm = "blackbox:feed-step";

export async function fetchFeedThumbnail(item, { request = fetch, signal } = {}) {
    if (!isFeedThumbnail(item.thumbnailUrl, item.site)) {
        throw new Error("Invalid thumbnail address.");
    }

    const response = await request(item.thumbnailUrl, {
        credentials: "omit",
        redirect: "follow",
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
    });

    if (response.status === 429) {
        throw new Error("Rate limited. This account will wait until the next scan.");
    }

    if (!response.ok || (response.url && !isFeedThumbnail(response.url, item.site))) {
        throw new Error("The thumbnail is unavailable.");
    }

    const type = response.headers
        .get("content-type")
        ?.split(";")[0];

    if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(type || "")) {
        throw new Error("The response was not a thumbnail image.");
    }

    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;

    try {
        while (true) {
            const { value, done } = await reader.read();

            if (done) break;

            bytes += value.byteLength;

            if (bytes > 10 * 1024 * 1024) {
                throw new Error("The thumbnail is unexpectedly large.");
            }

            chunks.push(value);
        }
    } finally {
        await reader
            .cancel()
            .catch(function () {});
    }

    if (!bytes) throw new Error("The thumbnail was empty.");

    return new Blob(chunks, {
        type: type,
    });
}

// region --- Durable, one-account-at-a-time queue ---------------------------------------------------------------------
export function createFeedScheduler({ api = chrome, store = repository, now = Date.now, random = Math.random, wait = function (milliseconds) { return (new Promise(function (resolve) { return (setTimeout(resolve, milliseconds)); })); }, thumbnail = fetchFeedThumbnail } = {}) {
    let busy = false;
    let writes = Promise.resolve();
    let controller;

    function pause(minimum, maximum) { return (wait(minimum + Math.floor(random() * (maximum - minimum)))); }

    async function state() { return ((await api.storage.local.get(feedStateKey))[feedStateKey] || {}); }

    function update(transform) {
        const operation = writes.then(async function () {
            const next = transform(await state());

            if (next) {
                await api.storage.local.set({
                    [feedStateKey]: Object.assign({}, next, {
                        updatedAt: now(),
                    }),
                });
            }

            return next;
        });

        writes = operation.catch(function () {});

        return operation;
    }

    function change(runId, values) {
        return (update(function (current) {
            return (current.running && current.runId === runId ? Object.assign({}, current, values) : null);
        }));
    }

    async function active(runId) {
        const current = await state();

        return current.running && current.runId === runId;
    }

    async function usingTab(tab, owned) {
        if (owned.windowId === undefined) return tab.active;
        if (tab.windowId !== owned.windowId) return true;

        return (await api.windows.get(owned.windowId)).focused;
    }

    async function closeTab() {
        const owned = (await api.storage.session.get(tabKey))[tabKey];

        if (!owned) return;

        await api.storage.session.remove(tabKey);

        try {
            const tab = await api.tabs.get(owned.id);
            let matches = false;

            try {
                matches = parseFeedAccount(tab.url).id === owned.accountId;
            } catch { /* A manually navigated tab belongs to the user now. */ }

            if (matches && !await usingTab(tab, owned)) {
                await api.tabs.remove(tab.id);
            } else {
                await api.tabs.update(tab.id, {
                    autoDiscardable: true,
                });
            }
        } catch { /* Leave closed, selected, or manually navigated tabs alone. */ }
    }

    async function scan(account, runId) {
        let tab;
        let windowId;

        if (account.site === "tiktok") {

            // TikTok defers its grid when the tab isn't visible. A selected tab in an unfocused
            // window can render without switching the user's tab or keyboard focus.
            await change(runId, {
                status: `Opening ${account.username} in an unfocused TikTok window…`,
            });

            const window = await api.windows.create({
                url: account.url,
                type: "normal",
                focused: false,
                width: 1100,
                height: 800,
            });

            tab = window?.tabs?.[0];
            windowId = window?.id;

            if (!tab) {
                throw new Error("Could not open the TikTok scan window.");
            }
        } else {
            tab = await api.tabs.create({
                url: account.url,
                active: false,
            });
        }

        const owned = {
            id: tab.id,
            accountId: account.id,
        };

        if (windowId !== undefined) {
            owned.windowId = windowId;
        }

        await api.storage.session.set({
            [tabKey]: owned,
        });

        const deadline = now() + 60000;
        const items = new Map();
        const seen = await store.listSeenFeedIds();
        let unchanged = 0;
        let passes = 0;

        try {
            if (!await active(runId)) return [];

            await api.tabs.update(tab.id, {
                muted: true,
                autoDiscardable: false,
            });
            await change(runId, {
                status: `Waiting for ${account.username}’s profile to load…`,
            });
            await pause(10000, 14000);

            while (now() < deadline && await active(runId) && await store.getFeedAccount(account.id)) {
                const currentTab = await api.tabs.get(tab.id);

                if (await usingTab(currentTab, owned)) {
                    throw new Error("Paused because you started using the scan window or tab.");
                }

                await change(runId, {
                    status: `Reading ${account.username}’s profile…`,
                });

                let page;

                try {
                    const results = await api.scripting.executeScript({
                        target: {
                            tabId: tab.id,
                        },
                        world: "MAIN",

                        func: function (account, scroll) { return (window[Symbol.for("blackbox.feed.page")]?.snapshot(account, scroll)); },

                        args: [account, false],
                    });

                    page = results[0]?.result;
                } catch { /* A loading page may not have installed its collector yet. */ }

                if (page?.blocked) {
                    throw new Error("This account needs attention on the website. No retries were made.");
                }

                const before = items.size;

                for (const candidate of page?.items || []) {
                    const item = validateFeedItem(candidate, account);

                    if (item) items.set(item.id, item);
                }

                passes++;
                unchanged = items.size === before && items.size ? unchanged + 1 : 0;

                if (passes >= 3 && (unchanged >= 2 || (items.size && [...items.keys()].every(function (id) { return (seen.has(id)); })))) {
                    break;
                }

                if (page?.ready) {
                    await change(runId, {
                        status: `Scrolling ${account.username} slowly…`,
                    });
                    await api.scripting.executeScript({
                        target: {
                            tabId: tab.id,
                        },
                        world: "MAIN",

                        func: function (account) { return (window[Symbol.for("blackbox.feed.page")]?.snapshot(account, true)); },

                        args: [account],
                    });
                }

                await wait(Math.max(0, Math.min(deadline - now(), 6000 + Math.floor(random() * 3000))));
            }

            if (!items.size) {
                throw new Error("No post previews loaded within 60 seconds.");
            }

            return [...items.values()].filter(function (item) { return (!seen.has(item.id)); });
        } finally {
            await closeTab();
        }
    }

    async function start(ids) {
        const accounts = (await store.listFeedAccounts()).sort(function (a, b) { return (a.domain.localeCompare(b.domain) || a.createdAt - b.createdAt); });
        const queue = accounts
            .filter(function (account) { return (!ids || ids.includes(account.id)); })
            .map(function (account) { return (account.id); });

        if (!queue.length) return;

        const revision = await store.getFeedRevision();
        const daily = await api.alarms.get(dailyAlarm);

        await update(function (current) {
            return (current.running
                ? Object.assign({}, current, {
                        queue: [...new Set([...current.queue, ...queue.filter(function (id) { return (id !== current.accountId); })])],
                    })
                : Object.assign({}, current, {
                        runId: crypto.randomUUID(),
                        revision: revision,
                        running: true,
                        queue: queue,
                        pending: [],
                        accountId: null,
                        saved: 0,
                        failed: 0,
                        startedAt: now(),
                        nextStepAt: now(),
                        nextRunAt: daily?.scheduledTime,
                        status: "Starting feed check…",
                    }));
        });
        await api.alarms.create(stepAlarm, {
            periodInMinutes: 0.5,
        });

        void advance();
    }

    async function stop(message = "Feed check stopped") {
        controller?.abort();
        await update(function (current) {
            return ((Object.assign({}, current, {
                running: false,
                queue: [],
                pending: [],
                accountId: null,
                status: message,
            })));
        });
        await api.alarms.clear(stepAlarm);
        await closeTab();
    }

    async function savePreviews(job) {
        const deadline = now() + 20000;

        while (job.pending.length && now() < deadline && await active(job.runId)) {
            const item = job.pending[0];

            if (!await store.getFeedAccount(item.accountId)) {
                break;
            }

            await change(job.runId, {
                status: `Saving ${item.creator}’s thumbnail…`,
            });

            try {
                const image = await thumbnail(item, {
                    signal: controller.signal,
                });

                if (!await active(job.runId)) return;

                if (await store.saveFeedItem(item, image, job.revision)) {
                    job.saved++;
                }
            } catch (error) {
                if (!await active(job.runId)) return;

                job.failed++;

                if (/Rate limited/.test(error.message)) {
                    job.pending = [];

                    await store.updateFeedAccount(item.accountId, {
                        status: error.message,
                    });

                    break;
                }
            }

            job.pending.shift();
            await change(job.runId, {
                pending: job.pending,
                saved: job.saved,
                failed: job.failed,
            });
            await pause(800, 1500);
        }

        if (!await store.getFeedAccount(job.accountId)) {
            job.pending = [];
        }

        return change(job.runId, {
            pending: job.pending,
            saved: job.saved,
            failed: job.failed,
            nextStepAt: now() + 30000 + Math.floor(random() * 15000),
            status: job.pending.length ? "Taking a short break between thumbnails…" : "Waiting before the next account…",
        });
    }

    async function advance() {
        if (busy) return;

        busy = true;
        controller = new AbortController();

        try {
            let job = await state();

            if (!job.running || now() < job.nextStepAt) {
                return;
            }

            if (!job.pending.length) {
                const id = job.queue[0];

                if (!id) {
                    const skipped = job.failed ? ` · ${job.failed} skipped` : "";

                    await change(job.runId, {
                        running: false,
                        accountId: null,
                        lastRunAt: now(),
                        status: `Check complete · ${job.saved} new ${job.saved === 1 ? "post" : "posts"}${skipped}`,
                    });
                    await api.alarms.clear(stepAlarm);

                    return;
                }

                job = await update(function (current) {
                    return (current.runId === job.runId && current.running
                        ? Object.assign({}, current, {
                                queue: current.queue.filter(function (value) { return (value !== id); }),
                                accountId: id,
                                status: "Opening the next account in the background…",
                            })
                        : null);
                });

                if (!job) return;

                const account = await store.getFeedAccount(id);

                if (!account) return;

                // Manual checks cannot immediately reload an account that was just checked.
                if (account.lastCheckedAt && now() - account.lastCheckedAt < 60000) {
                    return;
                }

                try {
                    await store.updateFeedAccount(id, {
                        lastCheckedAt: now(),
                        status: "Checking…",
                    });

                    job.pending = await scan(account, job.runId);

                    await store.updateFeedAccount(id, {
                        status: job.pending.length ? `${job.pending.length} new previews found` : "Up to date",
                    });
                    await change(job.runId, {
                        pending: job.pending,
                    });
                } catch (error) {
                    await store.updateFeedAccount(id, {
                        status: error.message || "Could not load this account.",
                    });

                    job.failed++;
                }
            }

            if (await active(job.runId)) {
                await savePreviews(job);
            }
        } catch (error) {
            await stop(`Feed check stopped: ${error.message || "Unexpected error"}`);
        } finally {
            busy = false;
        }
    }

    async function initialize() {
        const alarm = await api.alarms.get(dailyAlarm);

        if (!alarm) {
            await api.alarms.create(dailyAlarm, {
                delayInMinutes: 1440,
                periodInMinutes: 1440,
            });
        }

        const daily = await api.alarms.get(dailyAlarm);

        await update(function (current) {
            return ((Object.assign({}, current, {
                nextRunAt: daily.scheduledTime,
            })));
        });
        await closeTab();

        const job = await state();

        if (job.running) {
            if (job.accountId && !job.pending?.length) {
                await store.updateFeedAccount(job.accountId, {
                    status: "Interrupted; will check on the next daily scan.",
                });
            }

            await api.alarms.create(stepAlarm, {
                periodInMinutes: 0.5,
            });
        } else if (job.lastRunAt && now() - job.lastRunAt >= feedInterval) {
            await start();
        }
    }

    return {
        start: start,
        stop: stop,
        advance: advance,
        initialize: initialize,

        notify: function () {
            return (update(function (current) {
                return ((Object.assign({}, current)));
            }));
        },
    };
}

export function registerFeedScheduler() {
    const scheduler = createFeedScheduler();
    const ready = scheduler.initialize();

    chrome.alarms.onAlarm.addListener(function (alarm) {
        if (alarm.name === dailyAlarm) {
            void ready
                .then(function () { return (scheduler.start()); })
                .catch(console.error);
        }

        if (alarm.name === stepAlarm) {
            void ready
                .then(function () { return (scheduler.advance()); })
                .catch(console.error);
        }
    });
    chrome.runtime.onMessage.addListener(function (message, sender, respond) {
        if (!message?.type?.startsWith("feed:") || sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL("newtab.html"))) {
            return;
        }

        async function handle() {
            await ready;

            if (message.type === "feed:start") {
                await scheduler.start();
            } else if (message.type === "feed:stop") {
                await scheduler.stop();
            } else if (message.type === "feed:clear") {
                await scheduler.stop("Feed cleared");
                await repository.clearFeedItems();
            } else if (message.type === "feed:add") {
                if (!Array.isArray(message.urls) || !message.urls.length) {
                    throw new Error("Enter at least one account URL.");
                }

                const accounts = message.urls.map(parseFeedAccount);
                const added = [];

                for (const account of accounts) {
                    if (await repository.addFeedAccount(account)) {
                        added.push(account.id);
                    }
                }

                if (added.length) {
                    await scheduler.start(added);
                }
            } else if (message.type === "feed:delete") {
                await repository.deleteFeedAccount(message.id);
            } else {
                throw new Error("Unknown feed action.");
            }

            await scheduler.notify();

            return {
                ok: true,
            };
        }

        handle()
            .then(respond)
            .catch(function (error) {
                return (respond({
                    ok: false,
                    error: error.message,
                }));
            });

        return true;
    });

    void ready.catch(function (error) { return (console.error("Blackbox feed could not start:", error)); });
}
// endregion

