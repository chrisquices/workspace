import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { http } from "@inertiajs/core";
import * as RealtimeController from "@/actions/App/Http/Controllers/RealtimeController";
import type { AgentQuestion } from "@/types/opencode";

export type OpenCodeUpdate = {
  type: string;
  connected?: boolean;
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
type Subscriber = { updates(updates: OpenCodeUpdate[]): void; recover(): void; health(online: boolean | null): void };
type RelayHealth = { connected: boolean; timestamp: number };
type Configuration = { native: boolean; key: string; host: string; port: number; scheme: string; csrfToken: string; health: RelayHealth | null };
type NativeWindow = Window & {
  Native?: { on(event: string, callback: (batch: RealtimeBatch) => void): void };
  escodeRealtime?: { dispatch?: (batch: RealtimeBatch) => void };
};

const subscribers = new Map<string, Set<Subscriber>>();
const subscribed = new Set<string>();
const sequences = new Map<string, number>();
let echo: Echo<"reverb"> | undefined;
let epoch = "";
let online: boolean | null = null;
let subscriptionHealth: RelayHealth | null = null;
let native = false;
let lastHeartbeat = 0;
let generation = 0;
let retryDelay = 1000;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let watchdog: ReturnType<typeof setInterval> | undefined;
let nativeInitializer: (() => void) | undefined;

function health(value: boolean | null): void {
  if (online === value) return;

  online = value;

  for (const [key, listeners] of subscribers) {
    for (const listener of listeners) listener.health(value === null ? null : value && (native || subscribed.has(key)));
  }
}

function seedHealth(report: RelayHealth | null): void {
  if (!report || report.timestamp < lastHeartbeat || Date.now() - report.timestamp >= 35000) return;

  lastHeartbeat = report.timestamp;
  health(report.connected);
}

function recover(key?: string): void {
  for (const [channel, listeners] of subscribers) {
    if (key !== undefined && channel !== key) continue;

    for (const listener of listeners) listener.recover();
  }
}

function receive(batch: RealtimeBatch): void {
  const key = batch.conversationId ?? "control";
  const newEpoch = epoch !== batch.epoch;

  if (newEpoch) {
    epoch = batch.epoch;
    sequences.clear();
  }

  const previous = sequences.get(key);

  if (previous !== undefined && batch.sequence <= previous) return;

  sequences.set(key, batch.sequence);

  const connection = batch.updates.find(function (update) {
    return update.type === "connection";
  });
  const reconnected = connection?.connected === true && !online;

  if (connection) {
    subscriptionHealth = null;
    lastHeartbeat = Date.now();

    if (connection.connected) retryDelay = 1000;

    health(connection.connected === true);
  }

  if (newEpoch || reconnected) recover();
  else if (previous !== undefined && batch.sequence !== previous + 1) recover(key);

  for (const subscriber of subscribers.get(key) ?? []) subscriber.updates(batch.updates);
}

function retry(): void {
  disconnect();
  retryTimer = setTimeout(connect, retryDelay);
  retryDelay = Math.min(30000, retryDelay * 2);
}

function join(key: string): void {
  if (!echo) return;

  const name = key === "control" ? "opencode.control" : `opencode.session.${key}`;
  const current = generation;
  echo.private(name)
    .listen(".opencode.updated", function (batch: RealtimeBatch) {
      if (current === generation) receive(batch);
    })
    .subscribed(function () {
      if (current !== generation) return;

      subscribed.add(key);

      if (key === "control") {
        seedHealth(subscriptionHealth);
        subscriptionHealth = null;
      }

      for (const subscriber of subscribers.get(key) ?? []) {
        subscriber.health(online);
        subscriber.recover();
      }
    })
    .error(function () {
      if (current === generation) retry();
    });
}

async function connect(): Promise<void> {
  const current = ++generation;
  const startedAt = Date.now();
  watchdog = setInterval(function () {
    const deadline = lastHeartbeat ? lastHeartbeat + 35000 : startedAt + 15000;

    if (Date.now() >= deadline) health(false);
  }, 5000);

  try {
    const response = await http.getClient().request({ method: "get", url: RealtimeController.configuration.url(), headers: { Accept: "application/json" } });

    if (current !== generation || subscribers.size === 0) return;

    const config = JSON.parse(response.data) as Configuration;
    native = config.native;

    if (native) {
      const target = window as NativeWindow;
      const attach = function () {
        if (current !== generation || !target.Native) return;
        if (!target.escodeRealtime) {
          target.escodeRealtime = {};
          target.Native.on("opencode.updated", function (batch) {
            target.escodeRealtime?.dispatch?.(batch);
          });
        }

        target.escodeRealtime.dispatch = receive;
        seedHealth(config.health);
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
                const authorization = JSON.parse(result.data);

                if (current === generation && echo?.socketId() === socketId && channel.name === "private-opencode.control") {
                  subscriptionHealth = authorization.health ?? null;
                }

                callback(null, authorization);
              }).catch(function () {
                callback(new Error("Unable to authorize live updates."), null);
              });
            },
          };
        },
      });
      echo.connector.pusher.connection.bind("state_change", function (state: { current: string }) {
        if (current === generation && state.current !== "connected") {
          subscribed.clear();
          subscriptionHealth = null;
          lastHeartbeat = 0;

          if (online !== null || state.current !== "connecting") health(false);

          if (state.current === "disconnected" || state.current === "failed") retry();
        }
      });
      join("control");

      for (const key of subscribers.keys()) if (key !== "control") join(key);
    }

  } catch {
    if (current !== generation) return;

    retry();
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
  subscriptionHealth = null;
  epoch = "";
  health(false);
  lastHeartbeat = 0;
  const bridge = (window as NativeWindow).escodeRealtime;

  if (bridge) bridge.dispatch = undefined;
}

export function subscribeChatRealtime(conversationId: string | null, subscriber: Subscriber): () => void {

  // Inertia renders this page inside Vite too; connections belong to the browser.
  if (typeof window === "undefined") return function () {};

  const key = conversationId ?? "control";
  const first = subscribers.size === 0;

  if (first) online = null;

  let listeners = subscribers.get(key);

  if (!listeners) {
    listeners = new Set();
    subscribers.set(key, listeners);

    if (!first && key !== "control") join(key);
  }

  listeners.add(subscriber);
  subscriber.health(online === null ? null : online && (native || subscribed.has(key)));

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

if (typeof window !== "undefined" && import.meta.hot) import.meta.hot.dispose(disconnect);
