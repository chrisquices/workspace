import { fileURLToPath } from "node:url";
import inertia from "@inertiajs/vite";
import { wayfinder } from "@laravel/vite-plugin-wayfinder";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import laravel from "laravel-vite-plugin";
import { local } from "laravel-vite-plugin/fonts";
import { defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig({
    resolve: {
        dedupe: ["vue", "@inertiajs/vue3", "@inertiajs/core", "reka-ui"],
    },
    ssr: {
        noExternal: ["workspace-packages"],
    },
    plugins: lazyPlugins(function () {
        return ([
            laravel({
                input: ["resources/css/app.css", "resources/js/app.ts"],
                refresh: true,
                fonts: [
                    local("Geist", {
                        variants: [
                            {
                                src: "../../shared/packages/js/ui/src/fonts/geist/Geist-Variable.woff2",
                                weight: "100 900",
                            },
                        ],
                    }),
                    local("Space Grotesk", {
                        src: "../../shared/packages/js/ui/src/fonts/space-grotesk/SpaceGrotesk-500.woff2",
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
        fs: {
            allow: [fileURLToPath(new URL(".", import.meta.url)), fileURLToPath(new URL("../../shared/packages/js", import.meta.url))],
        },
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
            "resources/js/components/ui/*",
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
        ignorePatterns: [".github/**", "composer.json", "resources/js/components/ui/*", "resources/views/mail/*"],
        sortTailwindcss: {
            functions: ["clsx", "cn", "cva"],
            stylesheet: "resources/css/app.css",
        },
    },
});
