import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import vue from 'eslint-plugin-vue';
import ts from 'typescript-eslint';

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
]);
