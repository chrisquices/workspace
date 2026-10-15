import {readdir} from 'node:fs/promises';
import requireSingleCallClickHandler from './rules/vue/require-single-call-click-handler.js';
import requireConsistentElementLayout from './rules/html/require-consistent-element-layout.js';
import requireInterpolationLayout from './rules/vue/require-interpolation-layout.js';
import requireInterpolationTernaryLayout from './rules/vue/require-interpolation-ternary-layout.js';
import requireSingleLineAttributeExpressions from './rules/vue/require-single-line-attribute-expressions.js';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import requireBlankLineAboveComments from './rules/js/require-blank-line-above-comments.js';
import noHardcodedUrls from './rules/js/no-hardcoded-urls.js';
import noAriaAttributes from './rules/html/no-aria-attributes.js';
import noTitleAttributes from './rules/html/no-title-attributes.js';
import requireArrayClassBindings from './rules/vue/require-array-class-bindings.js';
import noStandaloneTagClosings from './rules/html/no-standalone-tag-closings.js';

import noConsecutiveBlankLines from './rules/js/no-consecutive-blank-lines.js';
import noBlankLinesBetweenImports from './rules/js/no-blank-lines-between-imports.js';
import noRelativeModulePaths from './rules/js/no-relative-module-paths.js';
import requireBlankLineBetweenExports from './rules/js/require-blank-line-between-exports.js';
import requireCharacterLimitIfStatements from './rules/js/require-character-limit-if-statements.js';
import requireBlankLineAfterIfStatements from './rules/js/require-blank-line-after-if-statements.js';
import requireExplicitObjectProperties from './rules/js/require-explicit-object-properties.js';
import requireSingleLineImports from './rules/js/require-single-line-imports.js';
import noArrowFunctions from './rules/js/no-arrow-functions.js';
import requireBlankLineAboveInertiaRequest from './rules/vue/require-blank-line-above-inertia-request.js';
// import requireCodeFoldingRegions from './rules/vue/require-code-folding-regions.js';
import requireConstProps from './rules/vue/require-const-props.js';
import requireMultiLineInertiaRequestOptions from './rules/vue/require-multi-line-inertia-request-options.js';
import requireScriptOrder from './rules/vue/require-script-order.js';

const generalRules = {
    'no-arrow-functions': noArrowFunctions,
    'no-relative-module-paths': noRelativeModulePaths,
    'require-explicit-object-properties': requireExplicitObjectProperties,
    'require-blank-line-after-if-statements': requireBlankLineAfterIfStatements,
    'require-character-limit-if-statements': requireCharacterLimitIfStatements,
    'require-blank-line-between-exports': requireBlankLineBetweenExports,
    'no-blank-lines-between-imports': noBlankLinesBetweenImports,
    'no-consecutive-blank-lines': noConsecutiveBlankLines,
    'require-single-line-imports': requireSingleLineImports,
    'no-hardcoded-urls': noHardcodedUrls,
    'require-blank-line-above-comments': requireBlankLineAboveComments,
    'no-aria-attributes': noAriaAttributes,
    'no-title-attributes': noTitleAttributes,
    'require-array-class-bindings': requireArrayClassBindings,
    'no-standalone-tag-closings': noStandaloneTagClosings,
};

const scriptRules = {
    'require-blank-line-above-inertia-request': requireBlankLineAboveInertiaRequest,
    // 'require-code-folding-regions': requireCodeFoldingRegions,
    'require-const-props': requireConstProps,
    'require-multi-line-inertia-request-options': requireMultiLineInertiaRequestOptions,
    'require-script-order': requireScriptOrder,
};

const inertiaHelperDirectory = new URL('../../packages-js/inertia-helper/rules/consumer/', import.meta.url);
const inertiaHelperFiles = (await readdir(inertiaHelperDirectory, {withFileTypes: true}))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => entry.name)
    .sort();
const inertiaHelperRules = {};

for (const file of inertiaHelperFiles) {
    // The <Form> component already owns require-form-structure.
    const name = file === 'require-form-structure.js' ? 'require-inertia-helper-form-structure' : file.slice(0, -3);
    if (Object.hasOwn(generalRules, name) || Object.hasOwn(scriptRules, name)) {
        throw new Error(`Duplicate Inertia Helper rule: ${name} (${file}).`);
    }
    const {default: rule} = await import(new URL(file, inertiaHelperDirectory).href);
    inertiaHelperRules[name] = rule;
}

// UI files export standalone rules or generated rule maps; native-element files export rule maps.
const structureRules = {};

for (const [folder, selectedFiles] of [
    ['../../packages-js/ui/rules/consumer/', null],
    ['./rules/html/', ['require-element-p-structure.js', 'require-element-pre-structure.js']],
]) {
    const directory = new URL(folder, import.meta.url);
    const files = (await readdir(directory, {withFileTypes: true}))
        .filter((entry) => entry.isFile() && entry.name.endsWith('.js') && (!selectedFiles || selectedFiles.includes(entry.name)))
        .map((entry) => entry.name)
        .sort();

    for (const file of files) {
        const {default: rules} = await import(new URL(file, directory).href);
        const entries = typeof rules.create === 'function' ? [[file.slice(0, -3), rules]] : Object.entries(rules);
        for (const [name, rule] of entries) {
            if (Object.hasOwn(structureRules, name) || Object.hasOwn(generalRules, name) || Object.hasOwn(scriptRules, name) || Object.hasOwn(inertiaHelperRules, name)) {
                throw new Error(`Duplicate structure rule: ${name} (${folder}/${file}).`);
            }
            structureRules[name] = rule;
        }
    }
}

const templateRules = {
    'require-single-call-click-handler': requireSingleCallClickHandler,
    'require-consistent-element-layout': requireConsistentElementLayout,
    'require-interpolation-layout': requireInterpolationLayout,
    'require-interpolation-ternary-layout': requireInterpolationTernaryLayout,
    'require-single-line-attribute-expressions': requireSingleLineAttributeExpressions,
};
const strata = {rules: {...generalRules, ...scriptRules, ...inertiaHelperRules, ...structureRules, ...templateRules}};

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
    'if',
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
            ...Object.fromEntries(Object.keys({...generalRules, ...inertiaHelperRules}).map((name) => [`strata/${name}`, 'error'])),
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
        rules: Object.fromEntries(Object.keys({...scriptRules, ...structureRules, ...templateRules}).map((name) => [`strata/${name}`, 'error']))
    },
    {
        plugins: {
            '@stylistic': stylistic
        },
        rules: {
            '@stylistic/brace-style': ['error', '1tbs', {allowSingleLine: false}],
            '@stylistic/padding-line-between-statements': [
                'error',
                ...paddingAroundControl,
                {blankLine: 'any', prev: 'if', next: 'if'}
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
