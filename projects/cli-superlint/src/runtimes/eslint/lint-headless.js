import { ESLint } from "eslint";
import parser from "@typescript-eslint/parser";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const rules = {};
const groups = JSON.parse(readFileSync(new URL("./groups.json", import.meta.url)));

for (const file of groups["project-lib-strata"]) {
    rules[file] = (await import("./" + file)).default;
}

// Share one type checker across all headless rules, independent of the app's tsconfig.
const config = ts.parseJsonConfigFileContent({
    compilerOptions: {
        noEmit: true,
        target: "ESNext",
        module: "ESNext",
        moduleResolution: "Bundler",
        strict: true,
        skipLibCheck: true,
        allowJs: true,
        checkJs: false,
    },
    include: ["headless/**/*.ts"],
}, ts.sys, process.cwd());
const program = ts.createProgram(config.fileNames, config.options);
const lint = new ESLint({
    overrideConfigFile: true,
    ignore: false,
    errorOnUnmatchedPattern: false,
    overrideConfig: {
        files: ["headless/**/*.ts"],
        languageOptions: {
            parser: parser,
            parserOptions: {
                programs: [program],
            },
        },
        settings: {
            workspace: {
                sharedCore: resolve("headless/core"),
            },
        },
        plugins: {
            'lib-strata': {
                rules: rules,
            },
        },
        rules: Object.fromEntries(Object
            .keys(rules)
            .map(function (id) { return (["lib-strata/" + id, "error"]); }),
        ),
        linterOptions: {
            noInlineConfig: true,
            reportUnusedDisableDirectives: "off",
        },
    },
});
const violations = [];
const errors = [];
const failed = new Set();

for (const { filePath, messages } of await lint.lintFiles(["headless/**/*.ts"])) {
    for (const { line, message, ruleId, severity } of messages) {
        if (severity !== 2) continue;

        const rule = ruleId?.slice("lib-strata/".length);

        if (rule) failed.add(rule);

        const entries = rule ? violations : errors;

        entries.push({
            path: relative(process.cwd(), filePath),
            line: line ?? null,
            message: message,
            rule: rule ?? "eslint.parse",
            fixed: false,
            suggestion: rule ? rules[rule].meta.description : "Correct the TypeScript syntax.",
        });
    }
}

const total = Object.keys(rules).length;
const passed = errors.length ? 0 : total - failed.size;

process.stdout.write(JSON.stringify({
    total: total,
    passed: passed,
    violations: violations,
    errors: errors,
}));
