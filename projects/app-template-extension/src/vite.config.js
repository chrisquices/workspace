import manifest from "#manifest.json" with { type: "json" };
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const aliases = {
    '@': import.meta.dirname,
    '@css': resolve(import.meta.dirname, "css"),
    '@img': resolve(import.meta.dirname, "img"),
    '@js': resolve(import.meta.dirname, "js"),
    '@components': resolve(import.meta.dirname, "js/components"),
    '@layouts': resolve(import.meta.dirname, "js/layouts"),
    '@pages': resolve(import.meta.dirname, "js/pages"),
    '@services': resolve(import.meta.dirname, "js/services"),
};

export default defineConfig({
    plugins: [
        vue(),
        tailwindcss(),
        {
            name: "extension-manifest",
            apply: "build",

            generateBundle() {
                this.emitFile({
                    type: "asset",
                    fileName: "manifest.json",
                    source: JSON.stringify(manifest, null, 2) + "\n",
                });
            },
        },
    ],
    resolve: {
        alias: aliases,
        dedupe: ["vue"],
    },
    server: {
        fs: {
            allow: [import.meta.dirname, resolve(import.meta.dirname, "../../lib-strata")],
        },
    },
    build: {
        outDir: resolve(import.meta.dirname, "../dist"),
        emptyOutDir: true,
        rollupOptions: {
            input: {
                newtab: resolve(import.meta.dirname, "newtab.html"),
                sidepanel: resolve(import.meta.dirname, "sidepanel.html"),
                background: resolve(import.meta.dirname, "background.js"),
            },
            output: {
                entryFileNames: "[name].js",
            },
        },
    },
});
