import { globSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import vue from 'eslint-plugin-vue';
import ts from 'typescript-eslint';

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
        const { default: rule } = await import(pathToFileURL(resolve(rulesDirectory, file)).href);

        if (typeof rule?.create !== 'function') {
            throw new TypeError(`ESLint rule ${file} must default-export an object with a create function.`);
        }

        customRules[ruleName] = rule;

        const segments = ruleName.split('/');
        const audience = segments[0];
        const sourceDirectory = segments.slice(1, -1).join('/');
        const sourcePattern = sourceDirectory
            ? `**/packages/js/${sourceDirectory}/**/*.{js,ts,vue}`
            : '**/packages/js/**/*.{js,ts,vue}';
        const config = {
            files: audience === 'provider' ? [sourcePattern] : ['**/*.{js,ts,vue}'],
            rules: {
                [`workspace/${ruleName}`]: 'error',
            },
        };

        if (audience === 'consumer' && sourceDirectory) {
            config.ignores = [sourcePattern];
        }

        customRuleConfigs.push(config);
    }

    return { customRules, customRuleConfigs };
}

const { customRules, customRuleConfigs } = await loadCustomRules();

export default defineConfig([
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
        files: ['**/*.js'],
        extends: [js.configs.recommended],
        languageOptions: {
            globals: globals.node,
        },
    },
    {
        files: ['**/*.{ts,vue}'],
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
