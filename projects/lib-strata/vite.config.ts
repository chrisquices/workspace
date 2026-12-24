import { cpSync, globSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";
import { dependencies, peerDependencies } from "./package.json";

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
const external = Object.keys({
    ...dependencies,
    ...peerDependencies,
});

export default defineConfig({
    base: "./",
    plugins: [
        vue(),
        tailwindcss(),
        {
            name: "strata-assets",

            writeBundle() {
                cpSync("ui/fonts", "dist/ui/fonts", {
                    recursive: true,
                });

                for (const file of globSync("vendor/*/license.txt")) {
                    cpSync(file, `dist/${file}`);
                }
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
