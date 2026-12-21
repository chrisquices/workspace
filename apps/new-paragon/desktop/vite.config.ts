import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import ts from "typescript";
import { defineConfig } from "vite-plus";

const workspace = (path: string) => fileURLToPath(new URL(`../../../shared/packages/js/${path}`, import.meta.url));
const primitives = workspace("ui/src/primitives");
const components = fileURLToPath(new URL("./src/js/components", import.meta.url));

export default defineConfig({
    // Vue reads the nearest tsconfig for imported prop types. Use the desktop
    // dependency paths for shared sources without modifying the shared package.
    plugins: [vue({ script: { fs: {
        fileExists: ts.sys.fileExists,
        readFile: file => file === workspace("ui/tsconfig.json")
            ? JSON.stringify({ extends: fileURLToPath(new URL("./tsconfig.json", import.meta.url)) })
            : ts.sys.readFile(file),
    } } }), tailwindcss()],
    resolve: {
        dedupe: ["vue", "reka-ui", "@vueuse/core", "@lucide/vue", "clsx", "class-variance-authority", "tailwind-merge"],
        alias: {
            "workspace-packages/ui/utils": workspace("ui/src/utils.ts"),
            "workspace-packages/ui/blocks": workspace("ui/src/blocks"),
            "workspace-packages/ui": primitives,
            "workspace-packages/ui-engines/shared/vendor/signalsmith-stretch/signalsmith-stretch": fileURLToPath(new URL("./third-party/signalsmith-stretch/signalsmith-stretch.ts", import.meta.url)),
            "workspace-packages/ui-engines/audio": workspace("lib-ui-audio"),
            "workspace-packages/ui-engines/shared": workspace("lib-ui-core"),
            "workspace-packages/ui-engines": workspace("ui-engines"),
            "#ui-engines": workspace("ui-engines"),
            // The desktop tree navigates through Swift without Inertia links.
            "#ui/components/tree/TreeNode.vue": components + "/paragon-sidebar/TreeNode.vue",
            "#ui/components": primitives,
            "@/components/primitives": primitives,
            "@/components/blocks": components,
            "@/lib/ui": workspace("ui/src/utils.ts"),
            "@/lib/sort": workspace("utilities/src/sort.ts"),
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
