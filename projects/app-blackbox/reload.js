import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

export const developmentServer = "http://127.0.0.1:5188";

export const developmentHeader = {
    'X-Blackbox-Development': "reload",
};
const root = import.meta.dirname;
const buildPattern = /^[a-f0-9-]{36}$/;

// region --- Server ---------------------------------------------------------------------------------------------------

export function createReloadServer({ directory = root, now = Date.now, log = console.info } = {}) {
    const state = {
        build: null,
        ready: false,
        client: null,
        target: null,
        lastRefreshAt: 0,
    };

    async function readBuild() {
        state.ready = false;

        try {
            const build = JSON.parse(await readFile(resolve(directory, "dist/development.json"), "utf8"));

            if (!buildPattern.test(build.id)) return;

            state.ready = true;

            if (state.build?.id !== build.id) {
                state.build = build;

                log(`Blackbox build ready: ${build.id}`);
            }
        } catch {

            // Vite clears dist while building. Keep the previous completed build until the next is ready.
        }
    }

    async function handle(request, response) {
        const address = new URL(request.url, developmentServer);
        const origin = request.headers.origin;
        const allowedOrigin = !origin || /^chrome-extension:\/\/[a-p]{32}$/.test(origin);

        if (!/^127\.0\.0\.1:\d+$/.test(request.headers.host ?? "") || !allowedOrigin) {
            response
                .writeHead(403)
                .end();

            return;
        }

        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-store");

        if (request.method === "GET" && address.pathname === "/") {
            response.setHeader("Content-Type", "text/html; charset=utf-8");
            response.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Blackbox reload check</title><body><h1>Blackbox reload check</h1><p>This local page verifies test-tab refreshes without contacting a social site.</p><p>Page loaded at <time>${new Date().toISOString()}</time></p><p>Load ID: <code id="load-id">${randomUUID()}</code></p></body></html>`);

            return;
        }

        if (request.headers["x-blackbox-development"] !== "reload") {
            response
                .writeHead(403)
                .end("{}");

            return;
        }

        await readBuild();

        if (request.method === "GET" && address.pathname === "/status") {
            response.end(JSON.stringify({
                build: state.build,
                ready: state.ready,
                client: state.client,
                target: state.target,
                lastRefreshAt: state.lastRefreshAt,
                connected: Boolean(state.client && now() - state.client.seenAt < 10000),
            }));

            return;
        }

        if (request.method === "GET" && address.pathname === "/poll") {
            const extensionId = address.searchParams.get("extension");
            const buildId = address.searchParams.get("build");

            if (!/^[a-p]{32}$/.test(extensionId ?? "") || !buildPattern.test(buildId ?? "") || (origin && origin !== `chrome-extension://${extensionId}`)) {
                response
                    .writeHead(400)
                    .end("{}");

                return;
            }

            if (state.client && state.client.extensionId !== extensionId) {
                response
                    .writeHead(409)
                    .end("{}");

                return;
            }

            if (state.client?.buildId !== buildId) {
                log(`Blackbox connected with build: ${buildId}`);
            }

            state.client = {
                extensionId: extensionId,
                buildId: buildId,
                seenAt: now(),
            };
            const current = state.ready && state.build?.id === buildId;
            const pending = state.target && state.target.buildId !== buildId;
            const ready = now() - state.lastRefreshAt >= 30000;

            response.end(JSON.stringify({
                buildId: state.ready ? state.build?.id : null,
                target: current && pending && ready ? state.target : null,
            }));

            return;
        }

        let body = "";

        for await (const chunk of request) {
            body += chunk;

            if (body.length > 4096) {
                response
                    .writeHead(413)
                    .end("{}");

                return;
            }
        }

        const data = JSON.parse(body || "{}");

        if (request.method === "POST" && address.pathname === "/target") {
            const url = data.id === null ? null : new URL(data.url);

            if (data.id !== null && (!Number.isSafeInteger(data.id) || data.id < 0 || !["http:", "https:"].includes(url.protocol) || url.username || url.password)) {
                response
                    .writeHead(400)
                    .end("{}");

                return;
            }

            state.target = url
                ? {
                        id: data.id,
                        url: url.href,
                        buildId: null,
                        status: "Waiting for Blackbox",
                    }
                : null;

            response.end(JSON.stringify({
                target: state.target,
            }));

            return;
        }

        if (request.method === "POST" && address.pathname === "/refreshed") {
            if (data.id !== state.target?.id || data.url !== state.target.url || data.buildId !== state.build?.id || !["refreshed", "skipped", "failed"].includes(data.status)) {
                response
                    .writeHead(409)
                    .end("{}");

                return;
            }

            Object.assign(state.target, {
                buildId: data.buildId,
                status: data.status,
                reason: String(data.reason ?? "").slice(0, 200),
            });

            if (data.status === "refreshed") {
                state.lastRefreshAt = now();
            }

            log(`Blackbox test tab ${data.id}: ${data.status}`);
            response.end("{}");

            return;
        }

        response
            .writeHead(404)
            .end("{}");
    }

    return createServer(function (request, response) {
        handle(request, response).catch(function (error) {
            log(`Blackbox reload request failed: ${error.message}`);

            if (!response.headersSent) {
                response.writeHead(400);
            }

            response.end("{}");
        });
    });
}

// endregion

// region --- Commands -------------------------------------------------------------------------------------------------

async function command() {
    const [action = "serve", id, url] = process.argv.slice(2);

    if (action === "status" || action === "tab") {
        const tabId = id === "off" ? null : Number(id);
        const response = await fetch(`${developmentServer}/${action === "tab" ? "target" : "status"}`, {
            headers: {
                'X-Blackbox-Development': developmentHeader["X-Blackbox-Development"],
                'Content-Type': "application/json",
            },
            method: action === "tab" ? "POST" : "GET",
            body: action === "tab" ? JSON.stringify({ id: tabId, url: url }) : undefined,
            signal: AbortSignal.timeout(3000),
        });

        if (!response.ok) {
            throw new Error(`Reload server returned ${response.status}`);
        }

        console.info(JSON.stringify(await response.json(), null, 2));

        return;
    }

    if (action !== "serve") {
        throw new Error("Use serve, status, tab <tab-id> <exact-url>, or tab off.");
    }

    const server = createReloadServer();

    server.on(
        "error",
        function (error) {
            console.error(`Blackbox reload server: ${error.message}`);

            process.exitCode = 1;
        },
    );
    server.listen(
        5188,
        "127.0.0.1",
        function () {
            console.info(`Blackbox development reload is listening at ${developmentServer}`);
            console.info("The first activation needs one extension reload. Later development builds reload automatically.");

            const build = spawn(process.execPath, ["build.js", "--development"], {
                cwd: root,
                stdio: "inherit",
            });

            function stop() {
                build.kill("SIGTERM");
                server.close();
                server.closeAllConnections();
            }

            process.once("SIGINT", stop);
            process.once("SIGTERM", stop);
        },
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    command().catch(function (error) {
        console.error(error.message);

        process.exitCode = 1;
    });
}
// endregion

