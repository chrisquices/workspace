import parser from '@typescript-eslint/parser';
import requireValidFunctionPrefixes from '../tooling/eslint/rules/ui-interactions/require-valid-function-prefixes.js';

export default [
    {
        ignores: ['ui-interactions/src/internal/vendor/**'],
    },
    {
        files: ['ui-interactions/src/**/*.ts'],
        languageOptions: {parser},
        plugins: {
            'ui-interactions': {
                rules: {'require-valid-function-prefixes': requireValidFunctionPrefixes},
            },
        },
        rules: {
            'ui-interactions/require-valid-function-prefixes': 'error',
        },
    },
];
