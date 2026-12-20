import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import inertia from "@inertiajs/vite";
import { wayfinder } from "@laravel/vite-plugin-wayfinder";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import laravel from "laravel-vite-plugin";
import { local } from "laravel-vite-plugin/fonts";
import { defineConfig, lazyPlugins } from "vite-plus";

const source = statSync(new URL(".", import.meta.url), { bigint: true });

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("./resources/js", import.meta.url)) },
        dedupe: ["vue", "@inertiajs/vue3", "@inertiajs/core", "reka-ui"],
    },
    plugins: lazyPlugins(function () {
        return ([
            laravel({
                input: ["resources/css/app.css", "resources/js/app.ts"],
                hotFile: process.env.PARAGON_VITE_HOT_FILE,
                detectTls: process.env.PARAGON_VITE_HOT_FILE ? false : undefined,
                refresh: true,
                fonts: [
                    local("Geist", {
                        variants: [
                            {
                                src: "resources/fonts/geist/Geist-Variable.woff2",
                                weight: "100 900",
                            },
                        ],
                    }),
                    local("Space Grotesk", {
                        src: "resources/fonts/space-grotesk/SpaceGrotesk-500.woff2",
                        preload: false,
                    }),
                ],
            }),
            inertia(),
            tailwindcss(),
            vue({
                template: {
                    transformAssetUrls: {
                        base: null,
                        includeAbsolute: false,
                    },
                },
            }),
            wayfinder({
                formVariants: true,
            }),
        ]);
    }),
    server: {
        // A copied public/hot can point at a different running copy of Paragon.
        headers: { "X-Paragon-Source": String(source.dev) + ":" + String(source.ino) },
        watch: {
            ignored: ["**/.agents/**", "**/.claude/**", "**/.cursor/**", "**/.junie/**", "**/storage/**", "**/vendor/**"],
        },
    },
    lint: {
        ignorePatterns: [
            "vendor/**",
            "node_modules/**",
            "public/**",
            "bootstrap/ssr/**",
            "tailwind.config.js",
            "resources/js/actions/**",
            "resources/js/routes/**",
            "resources/js/wayfinder/**",
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
    },
    fmt: {
        printWidth: 200,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: "css",
        ignorePatterns: [".github/**", "composer.json", "resources/views/mail/*"],
        sortTailwindcss: {
            functions: ["clsx", "cn", "cva"],
            stylesheet: "resources/css/app.css",
        },
    },
});
