import { defineConfig } from "vite-plus";

export default defineConfig({
    pack: {
        entry: ["src/index.ts"],
        platform: "browser",
        target: "es2022",
        dts: true,

        // Share the application's toast queue with its mounted host.
        deps: {
            neverBundle: ["lib-strata/ui/primitives/toast"],
        },
    },
});
