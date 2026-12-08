import { pusher } from "@inertiajs/core/pusher";
import type { LiveOptions } from "@inertiajs/core";
import Pusher from "pusher-js";

export function createSpaceLiveUpdates(): LiveOptions | undefined {
    if (typeof document === "undefined") return;

    const settings = document.querySelector<HTMLMetaElement>("meta[name='reverb']");

    if (!settings?.content) return;

    const port = Number(settings.dataset.port);
    const client = new Pusher(settings.content, {
        cluster: "mt1",
        wsHost: settings.dataset.host,
        wsPort: port,
        wssPort: port,
        forceTLS: settings.dataset.scheme === "https",
        enabledTransports: ["ws", "wss"],
        disableStats: true,
        channelAuthorization: {
            endpoint: "/broadcasting/auth",
            transport: "ajax",

            headersProvider: function () {
                const token = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/)?.[1];

                return {
                    "Accept": "application/json",
                    "X-XSRF-TOKEN": token ? decodeURIComponent(token) : "",
                };
            },
        },
    });

    const live = pusher({
        client: client,
        throttle: 200,
    });
    const transport = live.transport;

    if (!("subscribe" in transport)) return live;

    return {
        transport: {
            socketId: transport.socketId,

            subscribe: function (channel, event, handler) {
                const unsubscribe = transport.subscribe(channel, event, handler);
                const subscription = client.channel(`private-${channel.name}`);

                // Catch up with changes committed before the private subscription was ready.
                function refresh() {
                    handler({});
                }

                subscription?.bind("pusher:subscription_succeeded", refresh);

                return function () {
                    subscription?.unbind("pusher:subscription_succeeded", refresh);
                    unsubscribe();
                };
            },
        },
        throttle: live.throttle,
    };
}
