import { cpSync, globSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";
import { dependencies, peerDependencies } from "#package.json";

const entries = globSync([
    "headless/*/index.ts",
    "headless/*/vue-adapter.ts",
    "headless/partigen/pixi.ts",
    "headless/partigen/story.ts",
    "headless/selection/page-shortcuts.ts",
    "ui/primitives/*/index.ts",
    "ui/blocks/*/index.ts",
    "ui/utils.ts",
]);
const external = Object
    .keys(dependencies)
    .concat(Object.keys(peerDependencies));

export default defineConfig({
    base: "./",
    resolve: {
        tsconfigPaths: true,
    },
    plugins: [
        vue(),
        tailwindcss(),
        {
            name: "strata-assets",

            resolveId(id) {
                if (id === "virtual:pdf-assets") {
                    return "\0virtual:pdf-assets";
                }
            },

            load(id) {
                if (id !== "\0virtual:pdf-assets") return;

                const assets: Record<string, string> = {};
                const resources = {
                    cMapUrl: "cmaps/*.bcmap",
                    standardFontDataUrl: "standard_fonts/*.{pfb,ttf}",
                    wasmUrl: "wasm/{jbig2*,openjpeg*,qcms*}",
                };

                for (const [kind, pattern] of Object.entries(resources)) {
                    for (const file of globSync("node_modules/pdfjs-dist/" + pattern)) {
                        assets[kind + "/" + basename(file)] = readFileSync(file, "base64");
                    }
                }

                return "export const pdfAssets = " + JSON.stringify(assets);
            },

            generateBundle() {
                const licenses = {
                    'lucide': readFileSync("node_modules/@lucide/vue/LICENSE", "utf8"),
                    'signalsmith-stretch': readFileSync("headless/audio/signalsmith-stretch.d.ts", "utf8")
                        .split("*/")[0]
                        .slice(2)
                        .trim(),
                    'pdfjs': globSync("node_modules/pdfjs-dist/{LICENSE,cmaps/LICENSE*,standard_fonts/LICENSE*,wasm/LICENSE*}")
                        .map(function (file) { return (readFileSync(file, "utf8")); })
                        .join("\n\n"),
                };

                for (const [name, source] of Object.entries(licenses)) {
                    this.emitFile({
                        type: "asset",
                        fileName: `vendor/${name}/license.txt`,
                        source: source,
                    });
                }
            },

            writeBundle() {
                cpSync("ui/fonts", "dist/ui/fonts", {
                    recursive: true,
                });
            },
        },
    ],
    build: {
        target: "es2022",
        lib: {
            entry: Object.fromEntries(entries.map(function (file) { return ([file.replace(/\.ts$/, ""), file]); })),
            formats: ["es"],
            cssFileName: "ui/css/base",
        },
        rolldownOptions: {
            external: function (id) { return (external.some(function (name) { return (id === name || id.startsWith(name + "/")); })); },
        },
    },
});
