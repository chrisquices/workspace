import { defineConfig } from "vite-plus";

export default defineConfig({
    pack: {
        entry: ["src/index.ts", "src/types.ts"],
        platform: "browser",
        target: "es2022",
        dts: true,
        copy: ["src/vendor/pdfjs/license.txt", { from: "src/vendor/pdfjs/pdf.worker.mjs", to: "dist/vendor/pdfjs" }],
    },
});
