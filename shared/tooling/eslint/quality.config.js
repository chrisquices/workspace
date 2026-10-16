import js from '@eslint/js';
import globals from 'globals';

// Tooling implements consumer rules; those consumer conventions do not apply to the tooling itself.
export default [
    {
        files: ['**/*.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: globals.node,
        },
        rules: js.configs.recommended.rules,
    },
];
