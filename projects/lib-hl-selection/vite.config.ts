import { defineConfig } from "vite-plus";

export default defineConfig({
    pack: {
        entry: ["src/index.ts", "src/types.ts", "src/vue.ts", "src/page-shortcuts.ts"],
        platform: "browser",
        target: "es2022",
        dts: true,
    },
});
