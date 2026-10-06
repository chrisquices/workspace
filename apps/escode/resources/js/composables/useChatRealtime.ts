import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { http } from "@inertiajs/core";
import * as RealtimeController from "@/actions/App/Http/Controllers/RealtimeController";
import type { AgentQuestion } from "@/types/opencode";

export type OpenCodeUpdate = {
  type: string;
  connected?: boolean;
  created?: number;
  data?: {
    sessionID?: string;
    assistantMessageID?: string;
    ordinal?: number;
    id?: string;
    requestID?: string;
    name?: string;
    delta?: string;
    text?: string;
    input?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    content?: unknown[];
    error?: { message?: string };
    form?: AgentQuestion;
    action?: string;
    resources?: string[];
    message?: string | null;
  };
};
export type RealtimeBatch = { epoch: string; sequence: number; conversationId: string | null; updates: OpenCodeUpdate[] };
type Subscriber = { updates(updates: OpenCodeUpdate[]): void; recover(): void; health(online: boolean): void };
type Configuration = { native: boolean; key: string; host: string; port: number; scheme: string; csrfToken: string };
type NativeWindow = Window & {
  Native?: { on(event: string, callback: (batch: RealtimeBatch) => void): void };
  escodeRealtime?: { registered: boolean; dispatch?: (batch: RealtimeBatch) => void };
};

const subscribers = new Map<string, Set<Subscriber>>();
const subscribed = new Set<string>();
const sequences = new Map<string, number>();
let echo: Echo<"reverb"> | undefined;
let epoch = "";
let online = false;
let native = false;
let transport = false;
let lastHeartbeat = 0;
let generation = 0;
let retryDelay = 1000;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let watchdog: ReturnType<typeof setInterval> | undefined;
let nativeInitializer: (() => void) | undefined;

function health(value: boolean): void {
  if (online === value) return;

  online = value;

  for (const [key, listeners] of subscribers) {
    for (const listener of listeners) listener.health(value && (native || subscribed.has(key)));
  }
}

function recover(key?: string): void {
  for (const [channel, listeners] of subscribers) {
    if (key !== undefined && channel !== key) continue;

    for (const listener of listeners) listener.recover();
  }
}

function receive(batch: RealtimeBatch): void {
  const key = batch.conversationId ?? "control";

  if (epoch !== batch.epoch) {
    epoch = batch.epoch;
    sequences.clear();
    recover();
  }

  const previous = sequences.get(key);

  if (previous !== undefined && batch.sequence <= previous) return;
  if (previous !== undefined && batch.sequence !== previous + 1) recover(key);

  sequences.set(key, batch.sequence);

  for (const update of batch.updates) {
    if (update.type !== "connection") continue;

    lastHeartbeat = Date.now();
    const wasOnline = online;
    health(transport && update.connected === true);

    if (!wasOnline && online) recover();
  }

  for (const subscriber of subscribers.get(key) ?? []) subscriber.updates(batch.updates);
}

function join(key: string): void {
  if (!echo) return;

  const name = key === "control" ? "opencode.control" : `opencode.session.${key}`;
  echo.private(name)
    .listen(".opencode.updated", receive)
    .subscribed(function () {
      subscribed.add(key);

      for (const subscriber of subscribers.get(key) ?? []) {
        subscriber.health(online);
        subscriber.recover();
      }
    })
    .error(function () {
      if (!retryTimer) {
retryTimer = setTimeout(function () {
        retryTimer = undefined;
        disconnect();
        void connect();
      }, 5000);
}

      subscribed.delete(key);

      for (const subscriber of subscribers.get(key) ?? []) subscriber.health(false);
    });
}

async function connect(): Promise<void> {
  const current = ++generation;

  try {
    const response = await http.getClient().request({ method: "get", url: RealtimeController.configuration.url(), headers: { Accept: "application/json" } });

    if (current !== generation || subscribers.size === 0) return;

    const config = JSON.parse(response.data) as Configuration;
    native = config.native;

    if (native) {
      const target = window as NativeWindow;
      target.escodeRealtime ??= { registered: false };
      target.escodeRealtime.dispatch = receive;
      const attach = function () {
        if (current !== generation || !target.Native || !target.escodeRealtime) return;
        if (!target.escodeRealtime.registered) {
          target.Native.on("opencode.updated", function (batch) {
            target.escodeRealtime?.dispatch?.(batch);
          });
          target.escodeRealtime.registered = true;
        }

        transport = true;
      };

      // Native may initialize before or after the Vue app mounts.
      attach();

      if (!target.Native) {
        nativeInitializer = attach;
        window.addEventListener("native:init", attach, { once: true });
      }
    } else {
      echo = new Echo({
        broadcaster: "reverb",
        Pusher,
        key: config.key,
        wsHost: config.host,
        wsPort: config.port,
        wssPort: config.port,
        forceTLS: config.scheme === "https",
        enabledTransports: ["ws", "wss"],
        authorizer: function (channel: { name: string }) {
          return {
            authorize(socketId, callback) {
              void http.getClient().request({
                method: "post",
                url: RealtimeController.authorizeChannel.url(),
                headers: { Accept: "application/json", "X-CSRF-TOKEN": config.csrfToken },
                data: { socket_id: socketId, channel_name: channel.name },
              }).then(function (result) {
 callback(null, JSON.parse(result.data)); 
}).catch(function () {
 callback(new Error("Unable to authorize live updates."), null); 
});
            },
          };
        },
      });
      echo.connector.pusher.connection.bind("state_change", function (state: { current: string }) {
        transport = state.current === "connected";

        if (!transport) {
          subscribed.clear();
          health(false);
        }
      });
      join("control");

      for (const key of subscribers.keys()) if (key !== "control") join(key);
    }

    retryDelay = 1000;
    watchdog = setInterval(function () {
      if (Date.now() - lastHeartbeat > 35000) health(false);
    }, 5000);
  } catch {
    if (current !== generation) return;

    health(false);
    retryTimer = setTimeout(connect, retryDelay);
    retryDelay = Math.min(30000, retryDelay * 2);
  }
}

function disconnect(): void {
  generation++;
  clearTimeout(retryTimer);
  retryTimer = undefined;
  clearInterval(watchdog);

  if (nativeInitializer) window.removeEventListener("native:init", nativeInitializer);

  nativeInitializer = undefined;
  echo?.disconnect();
  echo = undefined;
  subscribed.clear();
  sequences.clear();
  epoch = "";
  transport = false;
  health(false);
  lastHeartbeat = 0;
  const bridge = (window as NativeWindow).escodeRealtime;

  if (bridge) bridge.dispatch = undefined;
}

export function subscribeChatRealtime(conversationId: string | null, subscriber: Subscriber): () => void {
  const key = conversationId ?? "control";
  const first = subscribers.size === 0;
  let listeners = subscribers.get(key);

  if (!listeners) {
    listeners = new Set();
    subscribers.set(key, listeners);

    if (!first && key !== "control") join(key);
  }

  listeners.add(subscriber);
  subscriber.health(online && (native || subscribed.has(key)));

  if (first) void connect();

  return function () {
    listeners.delete(subscriber);

    if (listeners.size === 0) {
      subscribers.delete(key);

      if (key !== "control") echo?.leave(`opencode.session.${key}`);

      subscribed.delete(key);
      sequences.delete(key);
    }
    if (subscribers.size === 0) disconnect();
  };
}

if (import.meta.hot) import.meta.hot.dispose(disconnect);
