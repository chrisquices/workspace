import parser from '@typescript-eslint/parser';
import noArrowFunctions from '../tooling/eslint/rules/ui-interactions/no-arrow-functions.js';
import noClasses from '../tooling/eslint/rules/ui-interactions/no-classes.js';
import noFunctionExpressionsInVariables from '../tooling/eslint/rules/ui-interactions/no-function-expressions-in-variables.js';
import noModuleLevelMutableState from '../tooling/eslint/rules/ui-interactions/no-module-level-mutable-state.js';
import noThis from '../tooling/eslint/rules/ui-interactions/no-this.js';
import requireCodeRegions from '../tooling/eslint/rules/ui-interactions/require-code-regions.js';
import requireConfigDestructuring from '../tooling/eslint/rules/ui-interactions/require-config-destructuring.js';
import requireValidateConfigGuards from '../tooling/eslint/rules/ui-interactions/require-validate-config-guards.js';
import requireValidateOptionsGuards from '../tooling/eslint/rules/ui-interactions/require-validate-options-guards.js';
import requireExplicitDestructuring from '../tooling/eslint/rules/ui-interactions/require-explicit-destructuring.js';
import requireExplicitGetStateProperties from '../tooling/eslint/rules/ui-interactions/require-explicit-get-state-properties.js';
import requireInitBeforeReturn from '../tooling/eslint/rules/ui-interactions/require-init-before-return.js';
import requireInitFunction from '../tooling/eslint/rules/ui-interactions/require-init-function.js';
import requireEngineBeforeHelpers from '../tooling/eslint/rules/ui-interactions/require-engine-before-helpers.js';
import requireSingleInitCall from '../tooling/eslint/rules/ui-interactions/require-single-init-call.js';
import requireShorthandPublicHandle from '../tooling/eslint/rules/ui-interactions/require-shorthand-public-handle.js';
import requireValidFunctionPrefixes from '../tooling/eslint/rules/ui-interactions/require-valid-function-prefixes.js';
import requireVariablesBeforeFunctions from '../tooling/eslint/rules/ui-interactions/require-variables-before-functions.js';
import requireConfigurationRegionStructure from '../tooling/eslint/rules/ui-interactions/require-configuration-region-structure.js';

export default [
    {
        ignores: ['ui-interactions/src/shared/vendor/**', 'ui-interactions/src/**/tests/**'],
    },
    {
        files: ['ui-interactions/src/**/*.ts'],
        languageOptions: {parser},
        plugins: {
            'ui-interactions': {
                rules: {
                    'require-valid-function-prefixes': requireValidFunctionPrefixes,
                    'no-classes': noClasses,
                    'no-arrow-functions': noArrowFunctions,
                    'no-function-expressions-in-variables': noFunctionExpressionsInVariables,
                    'no-this': noThis,
                    'no-module-level-mutable-state': noModuleLevelMutableState,
                    'require-code-regions': requireCodeRegions,
                    'require-config-destructuring': requireConfigDestructuring,
                    'require-validate-config-guards': requireValidateConfigGuards,
                    'require-validate-options-guards': requireValidateOptionsGuards,
                    'require-configuration-region-structure': requireConfigurationRegionStructure,
                    'require-explicit-destructuring': requireExplicitDestructuring,
                    'require-explicit-get-state-properties': requireExplicitGetStateProperties,
                    'require-init-function': requireInitFunction,
                    'require-init-before-return': requireInitBeforeReturn,
                    'require-single-init-call': requireSingleInitCall,
                    'require-shorthand-public-handle': requireShorthandPublicHandle,
                    'require-engine-before-helpers': requireEngineBeforeHelpers,
                    'require-variables-before-functions': requireVariablesBeforeFunctions,
                },
            },
        },
        rules: {
            'ui-interactions/require-valid-function-prefixes': 'error',
            'ui-interactions/no-classes': 'error',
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
            'ui-interactions/require-config-destructuring': 'error',
            'ui-interactions/require-validate-config-guards': 'error',
            'ui-interactions/require-validate-options-guards': 'error',
            'ui-interactions/require-configuration-region-structure': 'error',
            'ui-interactions/require-explicit-get-state-properties': 'error',
            'ui-interactions/require-init-function': 'error',
            'ui-interactions/require-init-before-return': 'error',
            'ui-interactions/require-single-init-call': 'error',
            'ui-interactions/require-shorthand-public-handle': 'error',
            'ui-interactions/require-engine-before-helpers': 'error',
        },
    },
];
