const storageKey = "blackbox:development-reload";
const alarmName = "blackbox:development-reload";
const headers = {
    'X-Blackbox-Development': "reload",
    'Content-Type': "application/json",
};

export function startDevelopmentReload(settings, { api = chrome, request = fetch, timers = globalThis, now = Date.now } = {}) {
    let timer;
    let running = false;
    let stopped = false;

    async function call(path, data) {
        const response = await request(`${settings.server}${path}`, {
            headers: headers,
            cache: "no-store",
            method: data ? "POST" : "GET",
            body: data ? JSON.stringify(data) : undefined,
            signal: AbortSignal.timeout(3000),
        });

        if (!response.ok) {
            throw new Error(`Development reload: ${response.status}`);
        }

        return response.json();
    }

    async function refresh(target, saved) {
        const previous = saved.refreshed;

        if (previous?.buildId === settings.buildId && previous.id === target.id && previous.url === target.url) {
            await call("/refreshed", previous);

            return;
        }

        if (saved.refreshedAt && now() - saved.refreshedAt < 30000) {
            return;
        }

        const result = {
            id: target.id,
            url: target.url,
            buildId: settings.buildId,
            status: "skipped",
            reason: "",
        };

        try {
            const tab = await api.tabs.get(target.id);

            if (tab.url !== target.url || (tab.pendingUrl && tab.pendingUrl !== target.url)) {
                result.reason = "The selected tab navigated elsewhere; select its new URL to resume refreshing.";
            } else {
                result.status = "refreshed";
                saved.refreshedAt = now();
                saved.refreshed = result;

                // Record before refreshing so a worker restart or lost acknowledgement cannot refresh twice.
                await api.storage.local.set({
                    [storageKey]: saved,
                });
                await api.tabs.reload(target.id);
            }
        } catch (error) {
            result.status = "failed";
            result.reason = error.message;
        }

        saved.refreshed = result;

        await api.storage.local.set({
            [storageKey]: saved,
        });
        await call("/refreshed", result);
    }

    async function check() {
        if (running || stopped) return;

        running = true;

        timers.clearTimeout(timer);

        let connected = false;

        try {

            // This Chrome API also keeps the development worker awake between local polls.
            const saved = (await api.storage.local.get(storageKey))[storageKey] ?? {};
            const status = await call(`/poll?extension=${api.runtime.id}&build=${settings.buildId}`);

            connected = true;

            if (status.buildId && status.buildId !== settings.buildId) {
                if (saved.requestedBuild === status.buildId) {
                    return;
                }

                await api.storage.local.set({
                    [storageKey]: Object.assign({}, saved, {
                        requestedBuild: status.buildId,
                    }),
                });
                api.runtime.reload();

                connected = false;

                return;
            }

            if (status.buildId === settings.buildId && status.target) {
                await refresh(status.target, saved);
            }
        } catch {

            // No server is normal. The alarm reconnects after it is started again.
        } finally {
            running = false;

            if (connected && !stopped) {
                timer = timers.setTimeout(check, 2000);
            }
        }
    }

    function onAlarm(alarm) {
        if (alarm.name === alarmName) void check();
    }

    api.alarms.onAlarm.addListener(onAlarm);

    void api.alarms.create(alarmName, {
        periodInMinutes: 0.5,
    });
    const ready = check();

    return {
        ready: ready,
        check: check,

        stop() {
            stopped = true;

            timers.clearTimeout(timer);
            api.alarms.onAlarm.removeListener(onAlarm);

            void api.alarms.clear(alarmName);
        },
    };
}
