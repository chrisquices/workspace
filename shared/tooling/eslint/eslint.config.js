import {readdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const generalRules = {};
const inertiaHelperRules = {};
const engineConsumerRules = {};
const templateRules = {};
const strata = {rules: {}};

for (const [folder, target] of [
    ['./rules/js/', generalRules],
    ['./rules/vue/', templateRules],
    ['./rules/html/', templateRules],
    ['../../packages/js/inertia-helper/rules/consumer/', inertiaHelperRules],
    ['../../packages/js/ui-engines/rules/consumer/', engineConsumerRules],
    ['../../packages/js/ui/rules/consumer/', templateRules],
]) {
    const directory = new URL(folder, import.meta.url);
    const files = (await readdir(directory, {withFileTypes: true}))
        .filter(entry => entry.isFile() && entry.name.endsWith('.js') && !entry.name.startsWith('llm-'))
        .map(entry => entry.name)
        .sort();

    for (const file of files) {
        const {default: rules} = await import(new URL(file, directory).href);
        // The UI <Form> component already owns require-form-structure.
        const name = target === inertiaHelperRules && file === 'require-form-structure.js'
            ? 'require-inertia-helper-form-structure'
            : file.slice(0, -3);
        const entries = typeof rules.create === 'function' ? [[name, rules]] : Object.entries(rules);

        for (const [ruleName, rule] of entries) {
            if (Object.hasOwn(strata.rules, ruleName)) {
                throw new Error(`Duplicate shared ESLint rule: ${ruleName} (${folder}${file}).`);
            }
            if (typeof rule?.create !== 'function') {
                throw new Error(`Invalid shared ESLint rule: ${ruleName} (${folder}${file}).`);
            }
            target[ruleName] = rule;
            strata.rules[ruleName] = rule;
        }
    }
}

const projectDirectory = process.cwd();

const projectRequire = createRequire(join(projectDirectory, 'package.json'));

async function importProjectPackage(packageName) {
    let resolvedPath;

    try {
        resolvedPath = projectRequire.resolve(packageName);
    } catch (cause) {
        throw new Error(
            `Shared ESLint config could not resolve ${packageName} from target project ${projectDirectory}.`,
            {cause}
        );
    }

    try {
        return await import(pathToFileURL(resolvedPath).href);
    } catch (cause) {
        throw new Error(
            `Shared ESLint config could not load ${packageName} from target project ${projectDirectory}.`,
            {cause}
        );
    }
}

function unwrapDefault(module) {
    return module.default ?? module;
}

const stylistic = unwrapDefault(
    await importProjectPackage('@stylistic/eslint-plugin')
);
const vueTsModule = await importProjectPackage('@vue/eslint-config-typescript');
const vueTs = unwrapDefault(vueTsModule);
const defineConfigWithVueTs = vueTsModule.defineConfigWithVueTs ?? vueTs.defineConfigWithVueTs;
const vueTsConfigs = vueTsModule.vueTsConfigs ?? vueTs.vueTsConfigs;
const importModule = await importProjectPackage('eslint-plugin-import-x');
const importPlugin = unwrapDefault(importModule);
const {createTypeScriptImportResolver} = await importProjectPackage('eslint-import-resolver-typescript');
const vue = unwrapDefault(await importProjectPackage('eslint-plugin-vue'));

const controlStatements = [
    'return',
    'for',
    'while',
    'do',
    'switch',
    'try',
    'throw'
];
const paddingAroundControl = [
    ...controlStatements.flatMap((stmt) => [
        {blankLine: 'always', prev: '*', next: stmt},
        {blankLine: 'always', prev: stmt, next: '*'}
    ])
];

export default defineConfigWithVueTs(
    vue.configs['flat/essential'],
    vueTsConfigs.recommended,
    {
        plugins: {
            'import-x': importPlugin,
            strata
        },
        settings: {
            'import-x/resolver-next': [
                createTypeScriptImportResolver({
                    alwaysTryTypes: true,
                    project: join(projectDirectory, 'tsconfig.json')
                }),
                importModule.createNodeResolver()
            ]
        },
        rules: {
            ...Object.fromEntries(Object.keys({...generalRules, ...inertiaHelperRules, ...engineConsumerRules}).map((name) => [`strata/${name}`, 'error'])),
            'vue/multi-word-component-names': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unused-expressions': ['error', {allowTernary: true}],
            '@typescript-eslint/consistent-type-imports': [
                'error',
                {
                    prefer: 'type-imports',
                    fixStyle: 'separate-type-imports'
                }
            ],
            'import-x/order': [
                'error',
                {
                    groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index']
                    // alphabetize: { order: 'asc', caseInsensitive: true },
                }
            ],
            'import-x/consistent-type-specifier-style': [
                'error',
                'prefer-top-level'
            ]
        }
    },
    {
        files: ['**/*.vue'],
        plugins: {
            strata
        },
        rules: {
            ...Object.fromEntries(Object.keys(templateRules).map(name => [`strata/${name}`, 'error'])),
            'strata/require-code-folding-regions': 'off',
        }
    },
    {
        plugins: {
            '@stylistic': stylistic
        },
        rules: {
            '@stylistic/brace-style': ['error', '1tbs', {allowSingleLine: false}],
            '@stylistic/padding-line-between-statements': [
                'error',
                ...paddingAroundControl
            ]
        }
    },
    {
        ignores: [
            'vendor',
            'node_modules',
            'public',
            'bootstrap/ssr',
            'tailwind.config.js',
            'vite.config.ts',
            'resources/js/actions/**',
            'resources/js/components/ui/*',
            'resources/js/routes/**',
            'resources/js/wayfinder/**',
            'nativephp/**',
        ]
    },
    {
        plugins: {
            '@stylistic': stylistic
        },
        rules: {
            curly: ['error', 'multi-line'],
            '@stylistic/brace-style': ['error', '1tbs', {allowSingleLine: false}]
        }
    }
);
