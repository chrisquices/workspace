import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";

const js = fileURLToPath(new URL("./src/js", import.meta.url));
const strata = fileURLToPath(new URL("../../lib-strata", import.meta.url));

export default defineConfig({
    plugins: [vue(), tailwindcss()],
    resolve: {
        dedupe: ["vue", "reka-ui", "@vueuse/core", "@lucide/vue", "clsx", "class-variance-authority", "tailwind-merge"],
        alias: {
            'lib-strata': strata,
            '@/components/primitives': strata + "/ui/primitives",
            '@/lib/ui': strata + "/ui/utils.ts",
            '@': js,

            // The desktop tree navigates through Swift without Inertia links.
            './TreeNode.vue': js + "/components/blocks/paragon-sidebar/TreeNode.vue",
        },
    },
    define: {
        'process.env.NODE_ENV': JSON.stringify("production"),
    },
    build: {
        target: "safari17",
        lib: {
            entry: "src/js/app.ts",
            name: "Paragon",
            formats: ["iife"],

            fileName: () => "app.js",

            cssFileName: "app",
        },
    },
});
