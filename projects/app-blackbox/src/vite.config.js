import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { build, defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import manifest from "#manifest.json" with { type: "json" };

const aliases = {
    '@': import.meta.dirname,
    '@css': resolve(import.meta.dirname, "css"),
    '@img': resolve(import.meta.dirname, "img"),
    '@js': resolve(import.meta.dirname, "js"),
    '@components': resolve(import.meta.dirname, "js/components"),
    '@composables': resolve(import.meta.dirname, "js/composables"),
    '@layouts': resolve(import.meta.dirname, "js/layouts"),
    '@pages': resolve(import.meta.dirname, "js/pages"),
    '@repositories': resolve(import.meta.dirname, "js/repositories"),
    '@services': resolve(import.meta.dirname, "js/services"),
};

const resolution = {
    alias: aliases,
    dedupe: ["vue", "reka-ui", "@lucide/vue"],
};
const outDir = resolve(import.meta.dirname, "../dist");
const contentScripts = new Set(manifest.content_scripts.flatMap(function (script) { return (script.js); }));

// The background worker injects this script on demand.
contentScripts.add("higgsfield-content.js");

export default defineConfig(function ({ mode }) {
    return (({
        define: {
            __BLACKBOX_DEVELOPMENT__: "false",
        },
        plugins: [
            vue(),
            tailwindcss(),
            {
                name: "blackbox-content-scripts",
                apply: "build",

                buildStart() {
                    for (const name of contentScripts) {
                        this.addWatchFile(resolve(import.meta.dirname, "js/content", name));
                    }
                },

                generateBundle() {
                    const output = structuredClone(manifest);

                    if (mode === "development") {
                        output.host_permissions.push("http://127.0.0.1/*");

                        output.minimum_chrome_version = "120";
                    }

                    this.emitFile({
                        type: "asset",
                        fileName: "manifest.json",
                        source: JSON.stringify(output, null, 2) + "\n",
                    });
                },

                async writeBundle() {

                    // Chrome content scripts need classic scripts with their shared service bundled inside.
                    for (const name of contentScripts) {
                        await build({
                            root: import.meta.dirname,
                            configFile: false,
                            logLevel: "warn",
                            plugins: [vue(), tailwindcss()],
                            resolve: resolution,
                            define: {
                                'process.env.NODE_ENV': JSON.stringify("production"),
                            },
                            build: {
                                outDir: outDir,
                                emptyOutDir: false,
                                lib: {
                                    entry: resolve(import.meta.dirname, "js/content", name),
                                    name: "BlackboxMedia",
                                    formats: ["iife"],

                                    fileName: function () { return (name); },
                                },
                            },
                        });
                    }
                },
            },
        ],
        resolve: resolution,
        build: {
            outDir: outDir,
            emptyOutDir: true,
            rollupOptions: {
                input: {
                    newtab: resolve(import.meta.dirname, "newtab.html"),
                    sidepanel: resolve(import.meta.dirname, "sidepanel.html"),
                    media: resolve(import.meta.dirname, "media.html"),
                    background: resolve(import.meta.dirname, "background.js"),
                },
                output: {
                    entryFileNames: function (chunk) { return (chunk.name === "background" ? "[name].js" : "assets/[name]-[hash].js"); },
                },
            },
        },
    }));
});
