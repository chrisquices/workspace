import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";

export default defineConfig({
    plugins: [vue(), tailwindcss()],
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
