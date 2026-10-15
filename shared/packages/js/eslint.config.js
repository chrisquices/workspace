import parser from '@typescript-eslint/parser';
import {readdir} from 'node:fs/promises';
import requireErrorStructure from './ui-engines/rules/provider/require-error-structure.js';
import {builtinRules} from 'eslint/use-at-your-own-risk';
import {createNoElseAfterReturnRule} from './ui-engines/rules/provider/no-else-after-return.js';
import {fileURLToPath} from 'node:url';
import requireConfigDefaultAwareGuards from './ui-engines/rules/provider/require-config-default-aware-guards.js';
import noClasses from './ui-engines/rules/provider/no-classes.js';
import noEngineBodyCalls from './ui-engines/rules/provider/no-engine-body-calls.js';
import noFrameworkImports from './ui-engines/rules/provider/no-framework-imports.js';
import noFunctionExpressionsInVariables from './ui-engines/rules/provider/no-function-expressions-in-variables.js';
import noModuleLevelMutableState from './ui-engines/rules/provider/no-module-level-mutable-state.js';
import noThis from './ui-engines/rules/provider/no-this.js';
import requireCodeRegions from './ui-engines/rules/provider/require-code-regions.js';
import requireConfigDestructuring from './ui-engines/rules/provider/require-config-destructuring.js';
import requireValidateConfigGuards from './ui-engines/rules/provider/require-validate-config-guards.js';
import requireValidateOptionsGuards from './ui-engines/rules/provider/require-validate-options-guards.js';
import noDomInstanceofInValidation from './ui-engines/rules/provider/no-dom-instanceof-in-validation.js';
import requireExplicitDestructuring from './ui-engines/rules/provider/require-explicit-destructuring.js';
import requireInitBeforeReturn from './ui-engines/rules/provider/require-init-before-return.js';
import requireInitFunction from './ui-engines/rules/provider/require-init-function.js';
import requireEngineBeforeHelpers from './ui-engines/rules/provider/require-engine-before-helpers.js';
import requireSingleInitCall from './ui-engines/rules/provider/require-single-init-call.js';
import requirePublicHandleStructure from './ui-engines/rules/provider/require-public-handle-structure.js';
import requireValidFunctionPrefixes from './ui-engines/rules/provider/require-valid-function-prefixes.js';
import requireVariablesBeforeFunctions from './ui-engines/rules/provider/require-variables-before-functions.js';
import requireConfigurationRegionStructure from './ui-engines/rules/provider/require-configuration-region-structure.js';
import requireTrackedEventListeners from './ui-engines/rules/provider/require-tracked-event-listeners.js';
import requireEventListenerCleanup from './ui-engines/rules/provider/require-event-listener-cleanup.js';
import requireListenersInRegisterAll from './ui-engines/rules/provider/require-listeners-in-register-all.js';
import requireListenerGroupComments from './ui-engines/rules/provider/require-listener-group-comments.js';
import requireRegisterAllEventListenersInInit from './ui-engines/rules/provider/require-register-all-event-listeners-in-init.js';
import requireIsolatedConsumerCallbacks from './ui-engines/rules/provider/require-isolated-consumer-callbacks.js';
import requireSharedErrorReporter from './ui-engines/rules/provider/require-shared-error-reporter.js';
import requireKebabCaseErrorIds from './ui-engines/rules/provider/require-kebab-case-error-ids.js';
import requireHostDocument from './ui-engines/rules/provider/require-host-document.js';

const generalRules = {};
const generalDirectory = new URL('../../tooling/eslint/rules/js/', import.meta.url);
const generalFiles = (await readdir(generalDirectory, {withFileTypes: true}))
    .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
    .map(entry => entry.name)
    .sort();

for (const file of generalFiles) {
    const {default: rule} = await import(new URL(file, generalDirectory).href);
    generalRules[file.slice(0, -3)] = rule;
}

export default [
    {
        files: ['**/rules/**/*.js'],
        languageOptions: {ecmaVersion: 'latest', sourceType: 'module'},
    },
    {
        ignores: ['ui-engines/src/shared/vendor/**', 'ui-engines/src/**/tests/**'],
    },
    {
        files: ['ui-engines/src/**/*.ts'],
        languageOptions: {
            parser,
            parserOptions: {
                project: './ui-engines/tsconfig.json',
                tsconfigRootDir: fileURLToPath(new URL('.', import.meta.url)),
            },
        },
        plugins: {
            strata: {
                rules: generalRules,
            },
            'ui-engines': {
                rules: {
                    'require-error-structure': requireErrorStructure,
                    'require-config-default-aware-guards': requireConfigDefaultAwareGuards,
                    'require-tracked-event-listeners': requireTrackedEventListeners,
                    'require-event-listener-cleanup': requireEventListenerCleanup,
                    'require-listeners-in-register-all': requireListenersInRegisterAll,
                    'require-listener-group-comments': requireListenerGroupComments,
                    'require-register-all-event-listeners-in-init': requireRegisterAllEventListenersInInit,
                    'require-isolated-consumer-callbacks': requireIsolatedConsumerCallbacks,
                    'require-shared-error-reporter': requireSharedErrorReporter,
                    'require-kebab-case-error-ids': requireKebabCaseErrorIds,
                    'require-host-document': requireHostDocument,
                    'require-valid-function-prefixes': requireValidFunctionPrefixes,
                    'no-classes': noClasses,
                    'no-engine-body-calls': noEngineBodyCalls,
                    'no-framework-imports': noFrameworkImports,
                    'no-else-after-return': createNoElseAfterReturnRule(builtinRules.get('no-else-return')),
                    'no-function-expressions-in-variables': noFunctionExpressionsInVariables,
                    'no-this': noThis,
                    'no-module-level-mutable-state': noModuleLevelMutableState,
                    'require-code-regions': requireCodeRegions,
                    'require-config-destructuring': requireConfigDestructuring,
                    'require-validate-config-guards': requireValidateConfigGuards,
                    'require-validate-options-guards': requireValidateOptionsGuards,
                    'no-dom-instanceof-in-validation': noDomInstanceofInValidation,
                    'require-configuration-region-structure': requireConfigurationRegionStructure,
                    'require-explicit-destructuring': requireExplicitDestructuring,
                    'require-init-function': requireInitFunction,
                    'require-init-before-return': requireInitBeforeReturn,
                    'require-single-init-call': requireSingleInitCall,
                    'require-public-handle-structure': requirePublicHandleStructure,
                    'require-engine-before-helpers': requireEngineBeforeHelpers,
                    'require-variables-before-functions': requireVariablesBeforeFunctions,
                },
            },
        },
        rules: {
            ...Object.fromEntries(Object.keys(generalRules).map(name => [`strata/${name}`, 'error'])),
            'ui-engines/require-error-structure': 'error',
            'ui-engines/require-valid-function-prefixes': 'error',
            'ui-engines/no-classes': 'error',
            'ui-engines/no-framework-imports': 'error',
            'ui-engines/no-else-after-return': ['error', {allowElseIf: false}],
            'ui-engines/no-function-expressions-in-variables': 'error',
            'ui-engines/no-this': 'error',
            'ui-engines/no-module-level-mutable-state': 'error',
            'ui-engines/require-variables-before-functions': 'error',
            'ui-engines/require-explicit-destructuring': 'error',
        },
    },
    {
        files: ['ui-engines/src/**/*.ts'],
        ignores: ['ui-engines/src/shared/**'],
        rules: {
            'ui-engines/require-code-regions': 'error',
            'ui-engines/no-engine-body-calls': 'error',
            'ui-engines/require-tracked-event-listeners': 'error',
            'ui-engines/require-event-listener-cleanup': 'error',
            'ui-engines/require-listeners-in-register-all': 'error',
            'ui-engines/require-listener-group-comments': 'error',
            'ui-engines/require-register-all-event-listeners-in-init': 'error',
            'ui-engines/require-isolated-consumer-callbacks': 'error',
            'ui-engines/require-shared-error-reporter': 'error',
            'ui-engines/require-kebab-case-error-ids': 'error',
            'ui-engines/require-host-document': 'error',
            'ui-engines/require-config-destructuring': 'error',
            'ui-engines/require-config-default-aware-guards': 'error',
            'ui-engines/require-validate-config-guards': 'error',
            'ui-engines/require-validate-options-guards': 'error',
            'ui-engines/no-dom-instanceof-in-validation': 'error',
            'ui-engines/require-configuration-region-structure': 'error',
            'ui-engines/require-init-function': 'error',
            'ui-engines/require-init-before-return': 'error',
            'ui-engines/require-single-init-call': 'error',
            'ui-engines/require-public-handle-structure': 'error',
            'ui-engines/require-engine-before-helpers': 'error',
        },
    },
];
