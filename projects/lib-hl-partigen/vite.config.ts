import { defineConfig } from "vite-plus";

export default defineConfig({
    pack: {
        entry: ["src/index.ts", "src/types.ts", "src/pixi.ts", "src/story.ts", "src/compile.worker.ts"],
        platform: "browser",
        target: "es2022",
        dts: true,
    },
});
