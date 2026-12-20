import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import ts from "typescript";
import { defineConfig } from "vite-plus";

export default defineConfig({
    // Keep type resolution inside the desktop project when loading linked primitives.
    plugins: [vue({ script: { fs: { fileExists: ts.sys.fileExists, readFile: ts.sys.readFile } } }), tailwindcss()],
    resolve: {
        preserveSymlinks: true,
        dedupe: ["vue", "reka-ui", "@vueuse/core", "clsx", "class-variance-authority", "tailwind-merge"],
        alias: {
            "workspace-packages/ui/utils": fileURLToPath(new URL("../../../shared/packages/js/ui/src/utils.ts", import.meta.url)),
            "workspace-packages/ui": fileURLToPath(new URL("./primitives", import.meta.url)),
            "#ui/components": fileURLToPath(new URL("./primitives", import.meta.url)),
        },
    },
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
        target: "safari17",
        lib: {
            entry: "src/main.ts",
            name: "Paragon",
            formats: ["iife"],
            fileName: () => "app.js",
            cssFileName: "app",
        },
    },
});
