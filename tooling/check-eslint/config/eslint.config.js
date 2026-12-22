import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import html from "@html-eslint/eslint-plugin";
import globals from "globals";
import ts from "typescript-eslint";
import vueParser from "vue-eslint-parser";

const workspaceDirectory = fileURLToPath(new URL("../../../", import.meta.url));
const rulesDirectory = fileURLToPath(new URL("../rules/", import.meta.url));
const strataDirectory = resolve(workspaceDirectory, "projects/lib-strata");
const headlessDirectory = resolve(strataDirectory, "headless");
const workspace = existsSync(strataDirectory)
    ? {
            componentTsconfig: resolve(strataDirectory, "tsconfig.json"),
            sharedCore: resolve(headlessDirectory, "core"),
        }
    : {};
const headlessTsconfig = fileURLToPath(new URL("./tsconfig.json", import.meta.url));
const sourceExtensions = "{js,mjs,cjs,ts,mts,cts,vue}";
const scripts = `**/*.${sourceExtensions}`;
const consumerProject = "projects/!(lib-*|cli-*)";
const ruleMetadata = {};
const plugins = {
    html: html,
};
const entries = [];

function filesFor(name, project) {
    if (project) {
        if (name.startsWith("consumer.ui.") || name.startsWith("consumer.vue.")) {
            return [`projects/${project}/**/*.vue`];
        }

        throw new Error(`No project file scope is configured for ESLint rule ${name}.`);
    }

    if (name.startsWith("rules.eslint.")) {
        return ["tooling/check-eslint/rules/*.js"];
    }

    if (name.startsWith("provider.headless.")) {
        return ["projects/lib-strata/headless/**/*.{js,mjs,cjs,ts,mts,cts}"];
    }

    if (name.startsWith("general.html.")) {
        return ["**/*.html"];
    }

    if (name.startsWith("general.vue.")) {
        return ["**/*.vue"];
    }

    if (/^general\.(js|regions|comments|files)\./u.test(name)) {
        return [scripts];
    }

    if (/^consumer\.(vue|ui)\./u.test(name) || /^consumer\.inertia\.(head|links)\./u.test(name)) {
        return [`${consumerProject}/**/*.vue`];
    }

    if (/^consumer\.(js|strata-headless|inertia-helper)\./u.test(name) || name.startsWith("consumer.inertia.requests.")) {
        return [`${consumerProject}/${scripts}`];
    }

    throw new Error(`No file scope is configured for ESLint rule ${name}.`);
}

async function loadRules(directory, namespace, project) {
    if (Object.hasOwn(plugins, namespace)) {
        throw new Error(`Duplicate ESLint plugin namespace: ${namespace}`);
    }

    const rules = {};

    plugins[namespace] = {
        rules: rules,
    };

    for (const filename of (await readdir(directory))
        .filter(function (name) { return (name.endsWith(".js")); })
        .sort()) {
        const match = /^(.*)\.p(\d+)\.js$/u.exec(filename);

        if (!match || !Number.isSafeInteger(Number(match[2]))) {
            throw new Error(`Invalid ESLint rule filename: ${filename}`);
        }

        const [, name, priorityText] = match;

        if (Object.hasOwn(rules, name)) {
            throw new Error(`Duplicate ESLint rule name: ${name}`);
        }

        const path = resolve(directory, filename);
        const module = await import(pathToFileURL(path).href);
        const rule = module.default;

        if (typeof rule?.create !== "function") {
            throw new TypeError(`${filename} must default-export a rule with a create function.`);
        }

        rules[name] = rule;
        ruleMetadata[path] = {
            description: rule.meta?.description,
            messageIds: Object.keys(rule.meta?.messages ?? {}),
            exports: Object.keys(module),
        };

        entries.push({
            id: `${namespace}/${name}`,
            priority: Number(priorityText),
            files: filesFor(name, project),
            settings: module.settings,
        });
    }
}

await loadRules(rulesDirectory, "workspace");

for (const entry of await readdir(rulesDirectory, {
    withFileTypes: true,
})) {
    if (entry.isDirectory()) {
        await loadRules(resolve(rulesDirectory, entry.name), entry.name, entry.name);
    }
}

export const priorities = [...new Set(entries.map(function (entry) { return (entry.priority); }))].sort(function (a, b) { return (a - b); });

export function createPassConfig(priority) {
    return [
        {
            ignores: ["**/node_modules/**", "**/vendor/**", "**/dist/**", "**/build/**", "**/public/build/**", "**/bootstrap/**", "**/storage/**", "**/resources/js/actions/**", "**/resources/js/routes/**", "**/resources/js/wayfinder/**"],
        },
        {
            plugins: plugins,
            settings: {
                workspace: workspace,
                workspaceRuleMetadata: ruleMetadata,
            },
        },
        {
            basePath: workspaceDirectory,
            files: ["**/*.{js,mjs,cjs}"],
            languageOptions: {
                globals: globals.node,
            },
        },
        {
            basePath: workspaceDirectory,
            files: ["**/*.{ts,mts,cts}"],
            languageOptions: {
                parser: ts.parser,
            },
        },
        {
            basePath: workspaceDirectory,
            files: ["**/*.vue"],
            languageOptions: {
                parser: vueParser,
                parserOptions: {
                    parser: ts.parser,
                },
            },
        },
        {
            basePath: workspaceDirectory,
            files: ["**/*.html"],
            language: "html/html",
        },
        {
            basePath: headlessDirectory,
            files: ["**/*.{js,mjs,cjs,ts,mts,cts}"],
            languageOptions: {
                parser: ts.parser,
                parserOptions: {
                    project: headlessTsconfig,
                },
            },
        },
        ...entries
            .filter(function (entry) { return (priority === undefined || entry.priority === priority); })
            .map(function (entry) {
                const config = {
                    basePath: workspaceDirectory,
                    files: entry.files,
                };

                if (entry.settings) {
                    config.settings = entry.settings;
                }

                config.rules = {
                    [entry.id]: "error",
                };

                return config;
            }),
    ];
}

export default createPassConfig();
