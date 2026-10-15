import parser from '@typescript-eslint/parser';
import noBlankLinesBetweenImports from '../tooling/eslint/rules/general/no-blank-lines-between-imports.js';
import requireBlankLineBetweenExports from '../tooling/eslint/rules/general/require-blank-line-between-exports.js';
import requireCharacterLimitIfStatements from '../tooling/eslint/rules/general/require-character-limit-if-statements.js';
import requireBlankLineAfterIfStatements from '../tooling/eslint/rules/general/require-blank-line-after-if-statements.js';
import requireExplicitObjectProperties from '../tooling/eslint/rules/general/require-explicit-object-properties.js';
import requireErrorStructure from '../tooling/eslint/rules/ui-interactions/require-error-structure.js';
import {builtinRules} from 'eslint/use-at-your-own-risk';
import {createNoElseAfterReturnRule} from '../tooling/eslint/rules/ui-interactions/no-else-after-return.js';
import {fileURLToPath} from 'node:url';
import requireConfigDefaultAwareGuards from '../tooling/eslint/rules/ui-interactions/require-config-default-aware-guards.js';
import noArrowFunctions from '../tooling/eslint/rules/ui-interactions/no-arrow-functions.js';
import noClasses from '../tooling/eslint/rules/ui-interactions/no-classes.js';
import noFrameworkImports from '../tooling/eslint/rules/ui-interactions/no-framework-imports.js';
import noFunctionExpressionsInVariables from '../tooling/eslint/rules/ui-interactions/no-function-expressions-in-variables.js';
import noModuleLevelMutableState from '../tooling/eslint/rules/ui-interactions/no-module-level-mutable-state.js';
import noThis from '../tooling/eslint/rules/ui-interactions/no-this.js';
import requireCodeRegions from '../tooling/eslint/rules/ui-interactions/require-code-regions.js';
import requireConfigDestructuring from '../tooling/eslint/rules/ui-interactions/require-config-destructuring.js';
import requireValidateConfigGuards from '../tooling/eslint/rules/ui-interactions/require-validate-config-guards.js';
import requireValidateOptionsGuards from '../tooling/eslint/rules/ui-interactions/require-validate-options-guards.js';
import noDomInstanceofInValidation from '../tooling/eslint/rules/ui-interactions/no-dom-instanceof-in-validation.js';
import requireExplicitDestructuring from '../tooling/eslint/rules/ui-interactions/require-explicit-destructuring.js';
import requireInitBeforeReturn from '../tooling/eslint/rules/ui-interactions/require-init-before-return.js';
import requireInitFunction from '../tooling/eslint/rules/ui-interactions/require-init-function.js';
import requireEngineBeforeHelpers from '../tooling/eslint/rules/ui-interactions/require-engine-before-helpers.js';
import requireSingleInitCall from '../tooling/eslint/rules/ui-interactions/require-single-init-call.js';
import requirePublicHandleStructure from '../tooling/eslint/rules/ui-interactions/require-public-handle-structure.js';
import requireValidFunctionPrefixes from '../tooling/eslint/rules/ui-interactions/require-valid-function-prefixes.js';
import requireVariablesBeforeFunctions from '../tooling/eslint/rules/ui-interactions/require-variables-before-functions.js';
import requireConfigurationRegionStructure from '../tooling/eslint/rules/ui-interactions/require-configuration-region-structure.js';
import requireTrackedEventListeners from '../tooling/eslint/rules/ui-interactions/require-tracked-event-listeners.js';
import requireEventListenerCleanup from '../tooling/eslint/rules/ui-interactions/require-event-listener-cleanup.js';
import requireListenersInRegisterAll from '../tooling/eslint/rules/ui-interactions/require-listeners-in-register-all.js';
import requireListenerGroupComments from '../tooling/eslint/rules/ui-interactions/require-listener-group-comments.js';
import requireRegisterAllEventListenersInInit from '../tooling/eslint/rules/ui-interactions/require-register-all-event-listeners-in-init.js';
import requireIsolatedConsumerCallbacks from '../tooling/eslint/rules/ui-interactions/require-isolated-consumer-callbacks.js';
import requireSharedErrorReporter from '../tooling/eslint/rules/ui-interactions/require-shared-error-reporter.js';
import requireKebabCaseErrorIds from '../tooling/eslint/rules/ui-interactions/require-kebab-case-error-ids.js';
import requireHostDocument from '../tooling/eslint/rules/ui-interactions/require-host-document.js';

export default [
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
                    'no-framework-imports': noFrameworkImports,
                    'no-else-after-return': createNoElseAfterReturnRule(builtinRules.get('no-else-return')),
                    'no-arrow-functions': noArrowFunctions,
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
            'ui-interactions/require-error-structure': 'error',
            'ui-interactions/require-valid-function-prefixes': 'error',
            'ui-interactions/no-classes': 'error',
            'ui-interactions/no-framework-imports': 'error',
            'ui-interactions/no-else-after-return': ['error', {allowElseIf: false}],
            'ui-interactions/no-arrow-functions': 'error',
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
