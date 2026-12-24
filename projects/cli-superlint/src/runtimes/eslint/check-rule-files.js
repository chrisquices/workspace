
// Build only. Inspect the resolved rule objects so factory-generated metadata is checked too.
import { readFileSync, readdirSync } from "node:fs";
import { Linter } from "eslint";

const checks = {};
const files = new Map();

for (const file of readdirSync(".").sort()) {
    if (!file.endsWith(".js") || file === "check-rule-files.js" || file === "lint-scripts.js" || file === "lint-headless.js") {
        continue;
    }

    const rule = (await import("./" + file)).default;

    if (typeof rule?.create !== "function") {
        if (file.split(".").length > 2 && !file.endsWith(".vue.attributes.js")) {
            throw new Error(file + " must default-export an ESLint rule.");
        }

        continue;
    }

    files.set(file, rule);

    if (file.startsWith("eslint.eslint.")) {
        checks[file] = rule;
    }
}

const linter = new Linter();
const plugins = {
    checks: {
        rules: checks,
    },
};
const rules = Object.fromEntries(Object
    .keys(checks)
    .map(function (file) { return (["checks/" + file, "error"]); }),
);

for (const [file, rule] of files) {
    const ruleMetadata = {
        description: rule.meta?.description,
        messageIds: Object.keys(rule.meta?.messages ?? {}),
    };
    const messages = linter.verify(readFileSync(file, "utf8"), {
        plugins: plugins,
        rules: rules,
        settings: {
            ruleMetadata: ruleMetadata,
        },
        linterOptions: {
            noInlineConfig: true,
        },
    }, file);

    for (const { line, message, ruleId } of messages) {
        console.error(file + ":" + line + " " + (ruleId ?? "parse") + " " + message);

        process.exitCode = 1;
    }
}

if (!process.exitCode) {
    console.log(Object.keys(checks).length + " checks passed on " + files.size + " ESLint rules.");
}
