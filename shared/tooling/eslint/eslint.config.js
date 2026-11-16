import { globSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Linter } from 'eslint';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';
import vueParser from 'vue-eslint-parser';
import { ruleFilename } from '#eslint/helpers/rule-filename.js';
import { ruleCategory } from '#eslint/rules-for-rules/eslint-rules-require-category-prefix-P1.js';

const selectedPass = process.env.ESLINT_PASS;
const workspaceDirectory = fileURLToPath(new URL('../../../', import.meta.url));
const toolingDirectory = fileURLToPath(new URL('./', import.meta.url));
const ruleFolders = [
    { directory: 'rules-for-rules', audience: 'meta' },
    { directory: 'rules-for-consumers', audience: 'consumer' },
];

if (selectedPass !== undefined
    && (!/^\d+$/u.test(selectedPass) || !Number.isSafeInteger(Number(selectedPass)))) {
    throw new TypeError('ESLINT_PASS must be a nonnegative numeric priority from a rule filename, such as 0 or 10.');
}

async function validateRuleFiles(ruleFiles, ruleMetadata = {}) {
    const metaRules = {};

    // Bootstrap meta rules independently of their filenames so they can report
    // their own naming violations before normal priority parsing takes place.
    for (const file of ruleFiles) {
        if (file.audience !== 'meta') {
            continue;
        }

        const { default: rule } = await import(pathToFileURL(file.path).href);
        metaRules[basename(file.path, '.js')] = rule;
    }

    const linter = new Linter({ cwd: toolingDirectory });
    const config = {
        plugins: { meta: { rules: metaRules } },
        settings: { workspaceRuleMetadata: ruleMetadata },
        rules: Object.fromEntries(Object.keys(metaRules).map(function (name) {
            return [`meta/${name}`, 'error'];
        })),
        linterOptions: { reportUnusedDisableDirectives: 'off' },
    };
    const violations = [];

    for (const file of ruleFiles) {
        const filename = file.path;
        const messages = linter.verify(readFileSync(filename, 'utf8'), config, { filename });

        for (const message of messages) {
            violations.push(`${file.display}:${message.line}:${message.column} ${message.ruleId ?? 'parser'} ${message.message}`);
        }
    }

    if (violations.length > 0) {
        throw new Error(`ESLint rule validation failed.\n${violations.join('\n')}`);
    }
}

async function loadCustomRules() {
    const customRules = {};
    const customRuleConfigs = [];
    const ruleMetadata = {};
    const priorities = new Set();
    const ruleNames = new Set();
    // Each audience owns its top-level rule files; helpers are not rules.
    const ruleFiles = ruleFolders.flatMap(function ({ directory, audience }) {
        return [...globSync('*.js', { cwd: resolve(toolingDirectory, directory) })].sort().map(function (filename) {
            return { path: resolve(toolingDirectory, directory, filename), display: `${directory}/${filename}`, audience };
        });
    });

    // Check filenames and source constraints before importing source-rule
    // modules. Checks needing resolved metadata run again after module loading.
    await validateRuleFiles(ruleFiles);

    for (const file of ruleFiles) {
        const filename = basename(file.path);
        const { name, priority } = ruleFilename(filename);

        if (priority === null) {
            throw new TypeError(`ESLint rule ${file.display} must end with a numeric priority suffix, such as -P0.js or -P10.js.`);
        }

        const ruleModule = await import(pathToFileURL(file.path).href);
        const rule = ruleModule.default;
        const ruleName = `${file.audience}/${name}`;

        if (!Number.isSafeInteger(priority) || priority < 0) {
            throw new TypeError(`ESLint rule ${file.display} must have a nonnegative safe integer priority.`);
        }

        if (ruleNames.has(ruleName)) {
            throw new TypeError(`ESLint rule ${ruleName} appears more than once. Each rule must have a unique name across priorities.`);
        }

        ruleNames.add(ruleName);
        priorities.add(priority);
        if (typeof rule?.create !== 'function') {
            throw new TypeError(`ESLint rule ${file.display} must default-export an object with a create function.`);
        }

        // Project serializable metadata for both loading-time validation and
        // ordinary ESLint runs, including rules returned by shared factories.
        ruleMetadata[file.path] = {
            description: typeof rule.meta?.docs?.description === 'string' ? rule.meta.docs.description : null,
            messageIds: Object.keys(rule.meta?.messages ?? {}),
            exports: Object.keys(ruleModule),
        };

        if (selectedPass !== undefined && priority !== Number(selectedPass)) {
            continue;
        }

        customRules[ruleName] = rule;

        const audience = file.audience;
        const category = ruleCategory(name);
        const isMetaRule = audience === 'meta';
        const isConsumerRule = audience === 'consumer';
        const config = {
            rules: {
                [`workspace/${ruleName}`]: 'error',
            },
        };

        // Consumer rules target apps/. General rules cover all source audiences.
        // The filename category selects language scope. Configure the parser and
        // matching files here when introducing a new language category.
        // Meta rules target both rule folders through an absolute basePath.
        if (isMetaRule) {
            config.basePath = toolingDirectory;
            config.files = ruleFolders.map(function ({ directory }) { return `${directory}/*.js`; });
            config.settings = { workspaceRuleMetadata: ruleMetadata };
        } else {
            config.basePath = workspaceDirectory;
            const sourceRoot = isConsumerRule ? 'apps/**' : '**';

            if (category === 'vue' || category === 'html' || category === 'ui') {
                // HTML rules use Vue's template visitor through the current parser
                // integration. Add adapters and file scopes here for other formats.
                config.files = [`${sourceRoot}/*.vue`];
            } else if (category === 'js' || category === 'package-inertia-helper' || isConsumerRule) {
                config.files = [`${sourceRoot}/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}`];
            }
        }

        customRuleConfigs.push(config);
    }

    await validateRuleFiles(ruleFiles, ruleMetadata);

    return {
        customRules,
        customRuleConfigs,
        // Numeric sorting determines execution order for the sequential runner.
        priorities: [...priorities].sort(function (left, right) { return left - right; }),
    };
}

const { customRules, customRuleConfigs, priorities } = await loadCustomRules();

export { priorities };

const config = defineConfig([
    {
        ignores: [
            '**/vendor/**',
            '**/public/build/**',
            '**/bootstrap/**',
            '**/storage/**',
            '**/resources/js/actions/**',
            '**/resources/js/routes/**',
            '**/resources/js/wayfinder/**',
        ],
    },
    {
        plugins: {
            workspace: { rules: customRules },
        },
    },
    {
        files: ['**/*.{js,mjs,cjs,jsx}'],
        languageOptions: {
            globals: globals.node,
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
    },
    {
        files: ['**/*.{ts,mts,cts,tsx}'],
        languageOptions: {
            parser: ts.parser,
        },
    },
    {
        files: ['**/*.vue'],
        languageOptions: {
            parser: vueParser,
            parserOptions: { parser: ts.parser },
        },
    },
    ...customRuleConfigs,
    {
        rules: {
            'workspace/general/vue-scripts-require-domain-code-regions': 'off',
        },
    },
]);

export default config;
