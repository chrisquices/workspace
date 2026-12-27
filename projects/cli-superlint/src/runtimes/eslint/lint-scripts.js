import { existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { ESLint } from "eslint";
import parser from "@typescript-eslint/parser";
import html from "@html-eslint/eslint-plugin";
import vue from "vue-eslint-parser";
import { clearComponentProjects } from "#eslint/check-component-props.js";
import { cssParser } from "#eslint/for-each-stylesheet.js";
import { lintEmbeddedScripts } from "#eslint/lint-embedded-scripts.js";

const project = basename(process.cwd());
const groupName = process.argv[2];
const groups = JSON.parse(readFileSync(new URL("./groups.json", import.meta.url)));
const runtimeFiles = readdirSync(import.meta.dirname).sort();
const settings = {};

if (project.startsWith("app-")) {
    const componentTsconfig = [resolve("../lib-strata/tsconfig.json"), resolve("tsconfig.json")].find(function (path) { return (existsSync(path)); });

    settings.workspace = {
        componentTsconfig: componentTsconfig,
    };
    const attributes = project + ".vue.attributes.js";

    if (runtimeFiles.includes(attributes)) {
        settings.projectAttributes = (await import("./" + attributes)).default;
    }
}

const rules = {};
const passes = new Map();
const appPasses = new Map();
const all = {
    js: {},
    vue: {},
    html: {},
    css: {},
};

// Format app files in one write. Run their cleanup before shared formatting,
// then their remaining fixes. Each group still checks its own rules.
const appFixes = groupName === "project" && project.startsWith("app-")
    ? new Set(groups["project-app"])
    : new Set();

for (const file of [...(groups[groupName] ?? []), ...appFixes]) {
    const appFix = appFixes.has(file);
    const [, category, subject, action, suffix] = file.split(".");
    const key = subject + "." + action;
    const priority = Number(suffix.slice(1));
    const vueOnly = category === "vue" || category === "ui"
        || (category === "inertia" && /^(head|links)\./.test(key));
    const scriptGroup = category === "html" ? "html" : "js";
    const group = vueOnly ? "vue" : scriptGroup;

    // Only the shared CSS rules apply across formats. App rules govern Vue tags.
    const formats = !appFix && groupName === "project" && category === "vue" && subject === "styles"
        ? ["css", "html", "vue"]
        : [group];
    const name = file;

    if (Object.hasOwn(rules, name)) {
        throw new Error("Duplicate rule: " + name);
    }

    const module = await import("./" + file);
    const fixable = groupName !== "project-app" && module.default.meta.fixable;

    if (appFix && !fixable) continue;

    rules[name] = module.default;

    Object.assign(settings, module.settings);

    const stages = appFix && priority !== 0 ? appPasses : passes;

    if (fixable && !stages.has(priority)) {
        stages.set(priority, {
            js: {},
            vue: {},
            html: {},
            css: {},
        });
    }

    for (const format of formats) {
        if (!appFix && priority !== 0) {
            all[format]["workspace/" + name] = "error";
        }

        if (fixable) {
            stages.get(priority)[format]["workspace/" + name] = "error";
        }
    }
}

const ignored = new Set([
    "node_modules",
    "vendor",
    ".git",
    "dist",
    "build",
    "storage",
    "bootstrap/cache",
    "resources/js/actions",
    "resources/js/routes",
    "resources/js/wayfinder",
]);

function* scripts(directory) {
    for (const entry of readdirSync(directory, {
        withFileTypes: true,
    })) {
        const path = join(directory, entry.name);

        if (entry.isDirectory() && !ignored.has(entry.name) && !ignored.has(path)) {
            yield* scripts(path);
        } else if (entry.isFile() && (/\.(?:[cm]?[jt]s|[jt]sx|vue|html|blade\.php)$/.test(entry.name)
            || (groupName === "project" && entry.name.endsWith(".css")))) {
            yield path;
        }
    }
}

function createLinter(enabled, fix, alpineReferences = []) {
    return new ESLint({
        overrideConfigFile: true,
        fix: fix,
        overrideConfig: [
            {
                settings: settings,
                plugins: {
                    workspace: {
                        rules: rules,
                    },
                    html: html,
                },
                linterOptions: {
                    noInlineConfig: true,
                    reportUnusedDisableDirectives: "off",
                },
            },
            {
                files: ["**/*.html"],
                language: "html/html",
                rules: enabled.html,
            },
            {
                files: ["**/*.css"],
                languageOptions: {
                    parser: cssParser,
                },
                rules: enabled.css,
            },
            {
                files: ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx,vue}"],
                rules: enabled.js,
                languageOptions: {
                    parser: parser,
                    parserOptions: {
                        ecmaFeatures: {
                            jsx: true,
                        },
                    },
                },
            },
            {
                files: ["**/*.{html,blade.php}.inline.{js,mjs}"],
                rules: groupName === "project"
                    ? {
                            'workspace/eslint.files.layout.require-final-newline.p3.js': "off",
                        }
                    : {},
            },
            {
                files: ["**/*.{html,blade.php}.inline.js"],
                settings: {
                    alpineReferences: alpineReferences,
                },
                languageOptions: {
                    sourceType: "script",
                },
            },
            {
                files: ["**/*.vue"],
                rules: enabled.vue,
                languageOptions: {
                    parser: vue,
                    parserOptions: {
                        parser: parser,
                    },
                },
            },
        ],
    });
}

const fixers = [passes, appPasses].flatMap(function (stages) {
    return [...stages.keys()]
        .sort(function (a, b) { return (a - b); })
        .map(function (priority) { return (createLinter(stages.get(priority), true)); });
});
const check = createLinter(all, false);

// The portfolio checks inspect the built page without running source fixers on it.
const portfolio = groupName === "project-site-christopherqc";
const files = portfolio
    ? ["src", "dist"]
            .filter(function (dir) {
                return lstatSync(dir, {
                    throwIfNoEntry: false,
                })?.isDirectory()
                && lstatSync(join(dir, "index.html"), {
                    throwIfNoEntry: false,
                })?.isFile();
            })
            .map(function (dir) { return join(dir, "index.html"); })
    : [...scripts(".")];
const report = {
    count: files.length,
    fixed: [],
    findings: [],
};

async function lint(path, source, fix, checker = check) {
    const options = {
        filePath: path,
    };

    if (fix) {
        for (const fixer of fixers) {
            const [result] = await fixer.lintText(source, options);

            if (result.fatalErrorCount) {
                return {
                    source: source,
                    messages: result.messages,
                    fatalErrorCount: result.fatalErrorCount,
                };
            }

            source = result.output ?? source;
        }

        return {
            source: source,
            messages: [],
        };
    }

    const [result] = await checker.lintText(source, options);

    return {
        source: source,
        messages: result.messages,
        fatalErrorCount: result.fatalErrorCount,
    };
}

async function lintFile(path, original, fix) {
    const blade = path.endsWith(".blade.php");
    const initial = blade ? { source: original, messages: [] } : await lint(path, original, fix);
    let source = initial.source;
    const messages = initial.messages;

    if (!portfolio && (blade || path.endsWith(".html")) && !messages.some(function (message) { return (message.fatal); })) {
        let pageCheck;
        const embedded = await lintEmbeddedScripts(
            path,
            source,
            function (name, code, safeToFix, references) {
                if (!fix && references.size) {
                    pageCheck ??= createLinter(all, false, [...references]);

                    return lint(name, code, false, pageCheck);
                }

                return lint(name, code, fix && safeToFix);
            },
        );

        source = embedded.source;

        messages.push(...embedded.messages);
    }

    return {
        source: source,
        messages: messages,
    };
}

const failures = new Map();

if (!portfolio && fixers.length) {
    for (const path of files) {
        const original = readFileSync(path, "utf8");
        const { source, messages } = await lintFile(path, original, true);

        if (messages.some(function (message) { return (message.fatal); })) {
            failures.set(path, messages);
        } else if (source !== original) {
            writeFileSync(path, source);
            report.fixed.push(path);
        }
    }
}

// Final checks share one fresh view of the component types after all fixes are on disk.
clearComponentProjects();

for (const path of files) {
    const messages = failures.get(path) ?? (await lintFile(path, readFileSync(path, "utf8"), false)).messages;

    for (const { fatal, line, message, messageId, ruleId } of messages) {
        report.findings.push({
            path: path,
            fatal: !!fatal || messageId === "propCheckIncomplete",
            line: line ?? null,
            message: message,
            rule: ruleId?.replace(/^workspace\//, "") ?? "ESLint",
        });
    }
}

console.log(JSON.stringify(report));
