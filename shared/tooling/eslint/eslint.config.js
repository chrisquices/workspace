import { globSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import vue from 'eslint-plugin-vue';
import ts from 'typescript-eslint';

const selectedPass = process.env.ESLINT_PASS;

if (selectedPass !== undefined && !['1', '2'].includes(selectedPass)) {
    throw new TypeError('ESLINT_PASS must be 1 or 2.');
}

async function loadCustomRules() {
    const rulesDirectory = fileURLToPath(new URL('./rules/', import.meta.url));
    const customRules = {};
    const customRuleConfigs = [];
    const ruleFiles = [...globSync('**/*.js', {
        cwd: rulesDirectory,
        exclude: ['**/trash/**', '**/shared/**', '**/node_modules/**'],
    })].sort();

    for (const file of ruleFiles) {
        const ruleName = file.split(sep).join('/').slice(0, -3);
        const { default: rule, pass = 2 } = await import(pathToFileURL(resolve(rulesDirectory, file)).href);

        if (typeof rule?.create !== 'function') {
            throw new TypeError(`ESLint rule ${file} must default-export an object with a create function.`);
        }

        if (pass !== 1 && pass !== 2) {
            throw new TypeError(`ESLint rule ${file} must export pass as 1 or 2, or omit it to use pass 2.`);
        }

        if (selectedPass !== undefined && pass !== Number(selectedPass)) {
            continue;
        }

        customRules[ruleName] = rule;

        const segments = ruleName.split('/');
        const audience = segments[0];
        const isConsumerVueRule = audience === 'consumer' && segments[1] === 'vue';
        const isConsumerGeneralRule = audience === 'consumer' && segments[1] === 'general';
        const isConsumerJsRule = audience === 'consumer' && segments[1] === 'js';
        const sourceDirectory = segments.slice(1, -1).join('/');
        const sourcePattern = sourceDirectory
            ? `**/packages/js/${sourceDirectory}/**/*.{js,ts,vue}`
            : '**/packages/js/**/*.{js,ts,vue}';
        const config = {
            rules: {
                [`workspace/${ruleName}`]: 'error',
            },
        };

        if (isConsumerJsRule) {
            config.files = ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}'];
        } else if (!isConsumerGeneralRule) {
            config.files = audience === 'provider' ? [sourcePattern] : [isConsumerVueRule ? '**/*.vue' : '**/*.{js,ts,vue}'];
        }

        if (isConsumerVueRule || isConsumerGeneralRule || isConsumerJsRule) {
            config.ignores = ['**/packages/js/**'];
        } else if (audience === 'consumer' && sourceDirectory) {
            config.ignores = [sourcePattern];
        }

        customRuleConfigs.push(config);
    }

    return { customRules, customRuleConfigs };
}

const { customRules, customRuleConfigs } = await loadCustomRules();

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
        extends: [js.configs.recommended],
        languageOptions: {
            globals: globals.node,
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
    },
    {
        files: ['**/*.{ts,mts,cts,tsx,vue}'],
        extends: [ts.configs.recommended, vue.configs['flat/essential']],
        rules: {
            'vue/multi-word-component-names': 'off',
        },
        languageOptions: {
            parserOptions: { parser: ts.parser },
        },
    },
    ...customRuleConfigs,
]);

export default process.env.ESLINT_CUSTOM_ONLY === '1'
    ? config.map(entry => {
        if (!entry.rules) {
            return entry;
        }

        return {
            ...entry,
            rules: Object.fromEntries(Object.entries(entry.rules).filter(([name]) => name.startsWith('workspace/'))),
        };
    })
    : config;
