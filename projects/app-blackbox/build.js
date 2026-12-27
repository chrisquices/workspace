import { randomUUID } from "node:crypto";
import { writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { developmentHeader, developmentServer } from "#reload.js";

const root = import.meta.dirname;

export async function buildExtension({ development = false, run = build, directory = root } = {}) {
    const settings = development ? { buildId: randomUUID(), server: developmentServer } : false;

    await run({
        root: resolve(directory, "src"),
        configFile: resolve(directory, "src/vite.config.js"),
        mode: development ? "development" : "production",
        define: {
            __BLACKBOX_DEVELOPMENT__: JSON.stringify(settings),
        },
    });

    if (!development) return;

    // Publish only after Vite and every nested content-script build have succeeded.
    const stamp = resolve(directory, "dist/development.json");

    await writeFile(`${stamp}.tmp`, JSON.stringify({
        id: settings.buildId,
        completedAt: new Date().toISOString(),
    }));
    await rename(`${stamp}.tmp`, stamp);
    console.info(`Blackbox development build ready: ${settings.buildId}`);
}

async function command() {
    const args = process.argv.slice(2);

    if (args.some(function (argument) { return (!["--development", "--production"].includes(argument)); })) {
        throw new Error("Use build, build --development, or build --production.");
    }

    let development = args.includes("--development");

    if (!development && !args.includes("--production")) {
        try {
            const response = await fetch(`${developmentServer}/status`, {
                headers: developmentHeader,
                signal: AbortSignal.timeout(1000),
            });

            development = response.ok;
        } catch {

            // A normal build stays production-only when the development server is stopped.
        }
    }

    await buildExtension({
        development: development,
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    command().catch(function (error) {
        console.error(error);

        process.exitCode = 1;
    });
}
