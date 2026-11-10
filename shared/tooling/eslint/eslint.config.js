import { globSync, readFileSync } from 'node:fs';
import { basename, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Linter } from 'eslint';
import { defineConfig } from 'eslint/config';
import stylistic from '@stylistic/eslint-plugin';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import ts from 'typescript-eslint';
import vueParser from 'vue-eslint-parser';
import { ruleFilename } from '#eslint/rules/meta/shared/rule-filename.js';
import { ruleCategory } from '#eslint/rules/meta/eslint-rules-require-category-prefix-P1.js';

const selectedPass = process.env.ESLINT_PASS;
const workspaceDirectory = fileURLToPath(new URL('../../../', import.meta.url));

if (selectedPass !== undefined && selectedPass !== 'recommended'
    && (!/^\d+$/u.test(selectedPass) || !Number.isSafeInteger(Number(selectedPass)))) {
    throw new TypeError('ESLINT_PASS must be recommended or a nonnegative numeric priority from a rule filename, such as 0 or 10.');
}

async function validateRuleFiles(ruleFiles, rulesDirectory, ruleMetadata = {}) {
    const metaRules = {};

    // Bootstrap meta rules independently of their filenames so they can report
    // their own naming violations before normal priority parsing takes place.
    for (const file of ruleFiles) {
        if (file.split(sep)[0] !== 'meta') {
            continue;
        }

        const { default: rule } = await import(pathToFileURL(resolve(rulesDirectory, file)).href);
        metaRules[basename(file, '.js')] = rule;
    }

    const linter = new Linter({ cwd: rulesDirectory });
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
        const filename = resolve(rulesDirectory, file);
        const messages = linter.verify(readFileSync(filename, 'utf8'), config, { filename });

        for (const message of messages) {
            violations.push(`${file}:${message.line}:${message.column} ${message.ruleId ?? 'parser'} ${message.message}`);
        }
    }

    if (violations.length > 0) {
        throw new Error(`ESLint rule validation failed.\n${violations.join('\n')}`);
    }
}

async function loadCustomRules() {
    const rulesDirectory = fileURLToPath(new URL('./rules/', import.meta.url));
    const customRules = {};
    const customRuleConfigs = [];
    const ruleMetadata = {};
    const priorities = new Set();
    const ruleNames = new Set();
    // Discover rule modules recursively. Reusable helpers belong under shared/
    // and are excluded from discovery through the patterns here.
    const ruleFiles = [...globSync('**/*.js', {
        cwd: rulesDirectory,
        exclude: ['**/trash/**', '**/shared/**', '**/node_modules/**'],
    })].sort();

    // Check filenames and source constraints before importing source-rule
    // modules. Checks needing resolved metadata run again after module loading.
    await validateRuleFiles(ruleFiles, rulesDirectory);

    for (const file of ruleFiles) {
        const parts = file.split(sep);
        const filename = parts.pop();
        const { name, priority } = ruleFilename(filename);

        if (priority === null) {
            throw new TypeError(`ESLint rule ${file} must end with a numeric priority suffix, such as -P0.js or -P10.js.`);
        }

        const ruleModule = await import(pathToFileURL(resolve(rulesDirectory, file)).href);
        const rule = ruleModule.default;
        const ruleName = [...parts, name].join('/');

        if (!Number.isSafeInteger(priority) || priority < 0) {
            throw new TypeError(`ESLint rule ${file} must have a nonnegative safe integer priority.`);
        }

        if (ruleNames.has(ruleName)) {
            throw new TypeError(`ESLint rule ${ruleName} appears more than once. Each rule must have a unique name across priorities.`);
        }

        ruleNames.add(ruleName);
        priorities.add(priority);
        if (typeof rule?.create !== 'function') {
            throw new TypeError(`ESLint rule ${file} must default-export an object with a create function.`);
        }

        // Project serializable metadata for both loading-time validation and
        // ordinary ESLint runs, including rules returned by shared factories.
        ruleMetadata[resolve(rulesDirectory, file)] = {
            description: typeof rule.meta?.docs?.description === 'string' ? rule.meta.docs.description : null,
            messageIds: Object.keys(rule.meta?.messages ?? {}),
            exports: Object.keys(ruleModule),
        };

        if (selectedPass !== undefined && priority !== Number(selectedPass)) {
            continue;
        }

        customRules[ruleName] = rule;

        const segments = ruleName.split('/');
        const audience = segments[0];
        const category = ruleCategory(name);
        const isMetaRule = audience === 'meta';
        const isConsumerRule = audience === 'consumer';
        // Provider directories select the matching subtree under packages/js.
        const sourceDirectory = segments.slice(1, -1).join('/');
        const sourcePattern = sourceDirectory
            ? `**/packages/js/${sourceDirectory}/**/*.{js,ts,vue}`
            : '**/packages/js/**/*.{js,ts,vue}';
        const config = {
            rules: {
                [`workspace/${ruleName}`]: 'error',
            },
        };

        // Consumer rules target apps/. General rules cover all source audiences.
        // The filename category selects language scope. Configure the parser and
        // matching files here when introducing a new language category.
        // Meta rules target rule files through an absolute basePath so the same
        // scope works from workspace, shared, and application working directories.
        if (isMetaRule) {
            config.basePath = rulesDirectory;
            config.files = ['**/*.js'];
            config.settings = { workspaceRuleMetadata: ruleMetadata };
        } else {
            config.basePath = workspaceDirectory;
            const sourceRoot = isConsumerRule ? 'apps/**' : '**';

            if (audience === 'provider') {
                config.files = [sourcePattern];
            } else if (category === 'vue' || category === 'html' || category === 'ui') {
                // HTML rules use Vue's template visitor through the current parser
                // integration. Add adapters and file scopes here for other formats.
                config.files = [`${sourceRoot}/*.vue`];
            } else if (category === 'js' || isConsumerRule) {
                config.files = [`${sourceRoot}/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}`];
            }
        }

        // Keep metadata helpers out of rule-file checks. General policies also
        // apply to helper implementations through their source-language scopes.
        if (isMetaRule) {
            config.ignores = ['**/shared/**', '**/trash/**'];
        }

        customRuleConfigs.push(config);
    }

    await validateRuleFiles(ruleFiles, rulesDirectory, ruleMetadata);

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
    // Apply packaged defaults before custom fix passes. Ordinary ESLint runs
    // and the runner's final report include both presets and custom rules.
    ...(selectedPass === undefined || selectedPass === 'recommended' ? [
        {
            basePath: workspaceDirectory,
            files: ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}'],
            extends: [vue.configs['flat/recommended'], stylistic.configs.recommended],
        },
        // Include Vue scripts in every TypeScript preset entry, including its
        // core-rule replacements. The Vue parser is restored below.
        ...ts.configs.recommended.map(function (preset) {
            return {
                ...preset,
                basePath: workspaceDirectory,
                files: ['**/*.{ts,mts,cts,tsx,vue}'],
            };
        }),
    ] : []),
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
]);

export default config;
