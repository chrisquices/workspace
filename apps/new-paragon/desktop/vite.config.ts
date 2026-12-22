import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const strata = path("../../../projects/lib-strata");
const components = path("./src/js/components");

export default defineConfig({
    plugins: [vue(), tailwindcss()],
    resolve: {
        dedupe: ["vue", "reka-ui", "@vueuse/core", "@lucide/vue", "clsx", "class-variance-authority", "tailwind-merge"],
        alias: {
            "lib-strata": strata,
            "@/components/primitives": strata + "/ui/primitives",
            "@/components/blocks": components,
            "@/lib/ui": strata + "/ui/utils.ts",
            "./TreeNode.vue": components + "/paragon-sidebar/TreeNode.vue",
            "@": fileURLToPath(new URL("./src/js", import.meta.url)),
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
