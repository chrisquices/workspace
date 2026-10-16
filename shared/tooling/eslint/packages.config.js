import {readdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createNoElseAfterReturnRule} from '../../packages/js/ui-engines/rules/provider/no-else-after-return.js';
import {fileURLToPath} from 'node:url';

const packageRequire = createRequire(new URL('../../packages/js/package.json', import.meta.url));
const parser = packageRequire('@typescript-eslint/parser');
const vueParser = packageRequire('vue-eslint-parser');
const {builtinRules} = packageRequire('eslint/use-at-your-own-risk');

const generalRules = {};
const providerRules = {
    'no-else-after-return': createNoElseAfterReturnRule(builtinRules.get('no-else-return')),
};

for (const [folder, target] of [
    ['./rules/js/', generalRules],
    ['../../packages/js/ui-engines/rules/provider/', providerRules],
]) {
    const directory = new URL(folder, import.meta.url);
    const files = (await readdir(directory, {withFileTypes: true}))
        .filter(entry => entry.isFile() && entry.name.endsWith('.js') && !entry.name.startsWith('llm-'))
        .map(entry => entry.name)
        .sort();

    for (const file of files) {
        const name = file.slice(0, -3);
        const {default: rule} = await import(new URL(file, directory).href);
        target[name] ??= rule;
        if (typeof target[name]?.create !== 'function') {
            throw new Error(`Invalid shared ESLint rule: ${name} (${folder}${file}).`);
        }
    }
}

const providerSettings = {
    ...Object.fromEntries(Object.keys(providerRules).map(name => [`ui-engines/${name}`, 'error'])),
    'ui-engines/no-else-after-return': ['error', {allowElseIf: false}],
};

export default [
    {
        files: ['**/rules/**/*.js'],
        languageOptions: {ecmaVersion: 'latest', sourceType: 'module'},
    },
    {
        ignores: ['ui-engines/src/shared/vendor/**', 'ui-engines/src/**/tests/**'],
    },
    {
        files: ['*/src/**/*.{ts,vue}'],
        languageOptions: {
            parser,
            parserOptions: {
                project: true,
                extraFileExtensions: ['.vue'],
                tsconfigRootDir: fileURLToPath(new URL('../../packages/js/', import.meta.url)),
            },
        },
        plugins: {
            strata: {rules: generalRules},
            'ui-engines': {rules: providerRules},
        },
        rules: {
            ...Object.fromEntries(Object.keys(generalRules).map(name => [`strata/${name}`, 'error'])),
        },
    },
    {
        files: ['*/src/**/*.vue'],
        languageOptions: {
            parser: vueParser,
            parserOptions: {
                parser,
            },
        },
    },
    {
        files: ['ui-engines/src/**/*.ts'],
        ignores: ['ui-engines/src/shared/**'],
        rules: providerSettings,
    },
];
