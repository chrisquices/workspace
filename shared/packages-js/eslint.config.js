import parser from '@typescript-eslint/parser';
import noBlankLinesBetweenImports from '../tooling/eslint/rules/js/no-blank-lines-between-imports.js';
import noRelativeModulePaths from '../tooling/eslint/rules/js/no-relative-module-paths.js';
import requireBlankLineBetweenExports from '../tooling/eslint/rules/js/require-blank-line-between-exports.js';
import requireCharacterLimitIfStatements from '../tooling/eslint/rules/js/require-character-limit-if-statements.js';
import requireBlankLineAfterIfStatements from '../tooling/eslint/rules/js/require-blank-line-after-if-statements.js';
import requireExplicitObjectProperties from '../tooling/eslint/rules/js/require-explicit-object-properties.js';
import requireErrorStructure from './ui-interactions/rules/provider/require-error-structure.js';
import {builtinRules} from 'eslint/use-at-your-own-risk';
import {createNoElseAfterReturnRule} from './ui-interactions/rules/provider/no-else-after-return.js';
import {fileURLToPath} from 'node:url';
import requireConfigDefaultAwareGuards from './ui-interactions/rules/provider/require-config-default-aware-guards.js';
import noArrowFunctions from '../tooling/eslint/rules/js/no-arrow-functions.js';
import noClasses from './ui-interactions/rules/provider/no-classes.js';
import noEngineBodyCalls from './ui-interactions/rules/provider/no-engine-body-calls.js';
import noFrameworkImports from './ui-interactions/rules/provider/no-framework-imports.js';
import noFunctionExpressionsInVariables from './ui-interactions/rules/provider/no-function-expressions-in-variables.js';
import noModuleLevelMutableState from './ui-interactions/rules/provider/no-module-level-mutable-state.js';
import noThis from './ui-interactions/rules/provider/no-this.js';
import requireCodeRegions from './ui-interactions/rules/provider/require-code-regions.js';
import requireConfigDestructuring from './ui-interactions/rules/provider/require-config-destructuring.js';
import requireValidateConfigGuards from './ui-interactions/rules/provider/require-validate-config-guards.js';
import requireValidateOptionsGuards from './ui-interactions/rules/provider/require-validate-options-guards.js';
import noDomInstanceofInValidation from './ui-interactions/rules/provider/no-dom-instanceof-in-validation.js';
import requireExplicitDestructuring from './ui-interactions/rules/provider/require-explicit-destructuring.js';
import requireInitBeforeReturn from './ui-interactions/rules/provider/require-init-before-return.js';
import requireInitFunction from './ui-interactions/rules/provider/require-init-function.js';
import requireEngineBeforeHelpers from './ui-interactions/rules/provider/require-engine-before-helpers.js';
import requireSingleInitCall from './ui-interactions/rules/provider/require-single-init-call.js';
import requirePublicHandleStructure from './ui-interactions/rules/provider/require-public-handle-structure.js';
import requireValidFunctionPrefixes from './ui-interactions/rules/provider/require-valid-function-prefixes.js';
import requireVariablesBeforeFunctions from './ui-interactions/rules/provider/require-variables-before-functions.js';
import requireConfigurationRegionStructure from './ui-interactions/rules/provider/require-configuration-region-structure.js';
import requireTrackedEventListeners from './ui-interactions/rules/provider/require-tracked-event-listeners.js';
import requireEventListenerCleanup from './ui-interactions/rules/provider/require-event-listener-cleanup.js';
import requireListenersInRegisterAll from './ui-interactions/rules/provider/require-listeners-in-register-all.js';
import requireListenerGroupComments from './ui-interactions/rules/provider/require-listener-group-comments.js';
import requireRegisterAllEventListenersInInit from './ui-interactions/rules/provider/require-register-all-event-listeners-in-init.js';
import requireIsolatedConsumerCallbacks from './ui-interactions/rules/provider/require-isolated-consumer-callbacks.js';
import requireSharedErrorReporter from './ui-interactions/rules/provider/require-shared-error-reporter.js';
import requireKebabCaseErrorIds from './ui-interactions/rules/provider/require-kebab-case-error-ids.js';
import requireHostDocument from './ui-interactions/rules/provider/require-host-document.js';

export default [
    {
        files: ['**/rules/**/*.js'],
        languageOptions: {ecmaVersion: 'latest', sourceType: 'module'},
    },
    {
        ignores: ['ui-interactions/src/shared/vendor/**', 'ui-interactions/src/**/tests/**'],
    },
    {
        files: ['ui-interactions/src/**/*.ts'],
        languageOptions: {
            parser,
            parserOptions: {
                project: './ui-interactions/tsconfig.json',
                tsconfigRootDir: fileURLToPath(new URL('.', import.meta.url)),
            },
        },
        plugins: {
            strata: {
                rules: {
                    'require-explicit-object-properties': requireExplicitObjectProperties,
                    'require-blank-line-after-if-statements': requireBlankLineAfterIfStatements,
                    'require-character-limit-if-statements': requireCharacterLimitIfStatements,
                    'require-blank-line-between-exports': requireBlankLineBetweenExports,
                    'no-blank-lines-between-imports': noBlankLinesBetweenImports,
                    'no-relative-module-paths': noRelativeModulePaths,
                    'no-arrow-functions': noArrowFunctions,
                },
            },
            'ui-interactions': {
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
            'strata/require-explicit-object-properties': 'error',
            'strata/require-blank-line-after-if-statements': 'error',
            'strata/require-character-limit-if-statements': 'error',
            'strata/require-blank-line-between-exports': 'error',
            'strata/no-blank-lines-between-imports': 'error',
            'strata/no-relative-module-paths': 'error',
            'ui-interactions/require-error-structure': 'error',
            'ui-interactions/require-valid-function-prefixes': 'error',
            'ui-interactions/no-classes': 'error',
            'ui-interactions/no-framework-imports': 'error',
            'ui-interactions/no-else-after-return': ['error', {allowElseIf: false}],
            'strata/no-arrow-functions': 'error',
            'ui-interactions/no-function-expressions-in-variables': 'error',
            'ui-interactions/no-this': 'error',
            'ui-interactions/no-module-level-mutable-state': 'error',
            'ui-interactions/require-variables-before-functions': 'error',
            'ui-interactions/require-explicit-destructuring': 'error',
        },
    },
    {
        files: ['ui-interactions/src/**/*.ts'],
        ignores: ['ui-interactions/src/shared/**'],
        rules: {
            'ui-interactions/require-code-regions': 'error',
            'ui-interactions/no-engine-body-calls': 'error',
            'ui-interactions/require-tracked-event-listeners': 'error',
            'ui-interactions/require-event-listener-cleanup': 'error',
            'ui-interactions/require-listeners-in-register-all': 'error',
            'ui-interactions/require-listener-group-comments': 'error',
            'ui-interactions/require-register-all-event-listeners-in-init': 'error',
            'ui-interactions/require-isolated-consumer-callbacks': 'error',
            'ui-interactions/require-shared-error-reporter': 'error',
            'ui-interactions/require-kebab-case-error-ids': 'error',
            'ui-interactions/require-host-document': 'error',
            'ui-interactions/require-config-destructuring': 'error',
            'ui-interactions/require-config-default-aware-guards': 'error',
            'ui-interactions/require-validate-config-guards': 'error',
            'ui-interactions/require-validate-options-guards': 'error',
            'ui-interactions/no-dom-instanceof-in-validation': 'error',
            'ui-interactions/require-configuration-region-structure': 'error',
            'ui-interactions/require-init-function': 'error',
            'ui-interactions/require-init-before-return': 'error',
            'ui-interactions/require-single-init-call': 'error',
            'ui-interactions/require-public-handle-structure': 'error',
            'ui-interactions/require-engine-before-helpers': 'error',
        },
    },
];
