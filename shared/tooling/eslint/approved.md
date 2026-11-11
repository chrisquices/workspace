# Approved custom rules — independent implementation specifications

## Implementation contract

- Workspace: `/Users/christopher/Projects/workspace`.
- Reviewed sources: `eslint-plugin-vue` **10.12.0** `flat/recommended` (118 source items), `@stylistic/eslint-plugin` **5.10.0** recommended (65 source items), and `@typescript-eslint/eslint-plugin` **8.72.1** recommended (24 source items). Only approved behavior is implemented; native presets remain disabled.
- This document contains only rules explicitly approved during the new review started on 2026-11-10. Historical approvals and existing custom files do not constitute approval here.
- **Phase: implementation authorized and written.** The user instructed implementation of all approved specifications, using ordinary existing custom-rule files. Of the original 176 approved specifications, 169 have individual implementations, 1 is covered by an existing broader rule, and 6 were moved in full to [pending.md](pending.md). Pending items are skipped until their conflicts or requirements are resolved. No tests, lint, syntax checks, builds, or configuration execution were performed.
- Custom rule directory: `shared/tooling/eslint/rules/general/`. Vue scope includes both apps and shared packages; apply each rule only to its relevant syntax. Infrastructure rules may need parser/processor support, recorded explicitly per approval.
- Filenames follow `category-subject-require/ban-description-P<number>.js`. P1: code/token rules. P2: ordering/placement. P3: whitespace. Reuse the existing custom-rule discovery and architecture.
- Do not run tests, lint, syntax checks, builds, or quality commands. Do not use Git or browser control. Discuss any shared-helper extraction before implementing it.
- Keep overlapping rules coordinated so that fixes do not fight or reports duplicate unnecessarily. Do not silently drop approved behavior or revive rejected behavior. Keep intentional scope changes explicit.

Deprecated-API rules were approved under the user’s blanket instruction. Standalone rule files contain their own detection/reporting code and reuse installed utilities where appropriate. Source notices are retained in [UPSTREAM-LICENSES.md](UPSTREAM-LICENSES.md). The approved JS subjects `arrays`, `classes`, `numbers`, `strings`, `types`, and general subject `files` are registered in the existing subject authority.

## Naming convention

Preserve `deprecated` in custom filenames whenever the native rule is a deprecated-API rule. This user instruction applies to approved entries and all remaining proposals.

## Required content for each approval

Copy the full agreed specification into this document; never use “same as the other file,” “as discussed,” or a source-only reference as the specification. Each approved entry must stand on its own and include:

1. Review item number and native rule ID, installed source version, and native implementation path: `shared/node_modules/eslint-plugin-vue/dist/rules/<native-name>.js`.
2. Final proposed custom filename, destination folder, priority, and precise file/syntax scope.
3. Full required behavior, preset defaults being adopted, exceptions, and boundaries.
4. Before/after examples, plus any examples needed for user-added exceptions or extensions.
5. Every user modification or extension, integrated into the final requirement; identify differences from native behavior explicitly.
6. Native source/helpers useful for implementation, existing coverage or conflicts, and whether to extend/consolidate an existing rule. Record decisions without writing code during review.
7. Autofix versus manual handling, including semantic constraints and cases that must remain manual.
8. Explicit approval and any unresolved implementation questions. Approval must not be inferred merely from a proposed filename.

## Implementation index

| Item | Status | File |
| --- | --- | --- |
| 004 | Existing coverage | [js-functions-ban-arrow-syntax-P1.js](rules/general/js-functions-ban-arrow-syntax-P1.js) |
| 005 | Written | [vue-scripts-ban-async-computed-getters-P1.js](rules/general/vue-scripts-ban-async-computed-getters-P1.js) |
| 006 | Written | [vue-templates-ban-child-content-with-v-text-or-v-html-P1.js](rules/general/vue-templates-ban-child-content-with-v-text-or-v-html-P1.js) |
| 007 | Written | [vue-scripts-ban-computed-access-in-data-initializers-P1.js](rules/general/vue-scripts-ban-computed-access-in-data-initializers-P1.js) |
| 008 | Written | [vue-scripts-ban-deprecated-data-option-object-literals-P1.js](rules/general/vue-scripts-ban-deprecated-data-option-object-literals-P1.js) |
| 009 | Written | [vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js](rules/general/vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js) |
| 010 | Written | [vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js](rules/general/vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js) |
| 011 | Written | [vue-scripts-ban-deprecated-dollar-listeners-P1.js](rules/general/vue-scripts-ban-deprecated-dollar-listeners-P1.js) |
| 012 | Written | [vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js](rules/general/vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js) |
| 013 | Written | [vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js](rules/general/vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js) |
| 014 | Written | [vue-templates-ban-deprecated-filter-syntax-P1.js](rules/general/vue-templates-ban-deprecated-filter-syntax-P1.js) |
| 015 | Written | [vue-files-ban-deprecated-functional-template-attribute-P1.js](rules/general/vue-files-ban-deprecated-functional-template-attribute-P1.js) |
| 016 | Written | [vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js](rules/general/vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js) |
| 017 | Written | [vue-templates-ban-deprecated-inline-template-attributes-P1.js](rules/general/vue-templates-ban-deprecated-inline-template-attributes-P1.js) |
| 018 | Written | [vue-scripts-ban-deprecated-model-options-P1.js](rules/general/vue-scripts-ban-deprecated-model-options-P1.js) |
| 019 | Written | [vue-props-ban-deprecated-this-in-default-factories-P1.js](rules/general/vue-props-ban-deprecated-this-in-default-factories-P1.js) |
| 020 | Written | [vue-templates-ban-deprecated-router-link-tag-props-P1.js](rules/general/vue-templates-ban-deprecated-router-link-tag-props-P1.js) |
| 021 | Written | [vue-templates-ban-deprecated-scope-attributes-P1.js](rules/general/vue-templates-ban-deprecated-scope-attributes-P1.js) |
| 022 | Deferred | [vue-templates-ban-deprecated-slot-attributes-P1.js](pending.md) |
| 023 | Written | [vue-templates-ban-deprecated-slot-scope-attributes-P1.js](rules/general/vue-templates-ban-deprecated-slot-scope-attributes-P1.js) |
| 024 | Written | [vue-templates-ban-deprecated-sync-binding-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-sync-binding-modifiers-P1.js) |
| 025 | Written | [vue-templates-ban-deprecated-v-is-P1.js](rules/general/vue-templates-ban-deprecated-v-is-P1.js) |
| 026 | Written | [vue-templates-ban-deprecated-native-event-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-native-event-modifiers-P1.js) |
| 027 | Written | [vue-templates-ban-deprecated-numeric-key-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-numeric-key-modifiers-P1.js) |
| 028 | Written | [vue-scripts-ban-deprecated-key-code-configuration-P1.js](rules/general/vue-scripts-ban-deprecated-key-code-configuration-P1.js) |
| 029 | Written | [vue-scripts-ban-duplicate-component-member-names-P1.js](rules/general/vue-scripts-ban-duplicate-component-member-names-P1.js) |
| 030 | Written | [vue-templates-ban-duplicate-branch-conditions-P1.js](rules/general/vue-templates-ban-duplicate-branch-conditions-P1.js) |
| 031 | Written | [vue-templates-ban-duplicate-attributes-P1.js](rules/general/vue-templates-ban-duplicate-attributes-P1.js) |
| 032 | Written | [vue-scripts-ban-runtime-exports-in-setup-P1.js](rules/general/vue-scripts-ban-runtime-exports-in-setup-P1.js) |
| 033 | Written | [vue-scripts-require-expose-before-await-P2.js](rules/general/vue-scripts-require-expose-before-await-P2.js) |
| 034 | Written | [vue-scripts-require-lifecycle-registration-before-await-P2.js](rules/general/vue-scripts-require-lifecycle-registration-before-await-P2.js) |
| 035 | Written | [vue-props-ban-mutations-P1.js](rules/general/vue-props-ban-mutations-P1.js) |
| 036 | Written | [vue-templates-ban-parsing-errors-P1.js](rules/general/vue-templates-ban-parsing-errors-P1.js) |
| 037 | Written | [vue-scripts-require-ref-value-access-P1.js](rules/general/vue-scripts-require-ref-value-access-P1.js) |
| 039 | Written | [vue-scripts-ban-reserved-instance-member-names-P1.js](rules/general/vue-scripts-ban-reserved-instance-member-names-P1.js) |
| 040 | Written | [vue-props-ban-reserved-vnode-names-P1.js](rules/general/vue-props-ban-reserved-vnode-names-P1.js) |
| 042 | Written | [vue-scripts-ban-side-effects-in-computed-getters-P1.js](rules/general/vue-scripts-ban-side-effects-in-computed-getters-P1.js) |
| 043 | Written | [vue-templates-ban-keys-on-nonloop-templates-P1.js](rules/general/vue-templates-ban-keys-on-nonloop-templates-P1.js) |
| 044 | Written | [vue-templates-ban-textarea-interpolations-P1.js](rules/general/vue-templates-ban-textarea-interpolations-P1.js) |
| 045 | Written | [vue-scripts-ban-unused-component-registrations-P1.js](rules/general/vue-scripts-ban-unused-component-registrations-P1.js) |
| 046 | Written | [vue-templates-ban-unused-local-bindings-P1.js](rules/general/vue-templates-ban-unused-local-bindings-P1.js) |
| 047 | Written | [vue-scripts-ban-calling-nonfunction-computed-properties-P1.js](rules/general/vue-scripts-ban-calling-nonfunction-computed-properties-P1.js) |
| 048 | Written | [vue-templates-ban-v-if-with-v-for-P1.js](rules/general/vue-templates-ban-v-if-with-v-for-P1.js) |
| 049 | Written | [vue-templates-ban-useless-fragment-attributes-P1.js](rules/general/vue-templates-ban-useless-fragment-attributes-P1.js) |
| 050 | Written | [vue-templates-require-loop-template-keys-on-owner-P1.js](rules/general/vue-templates-require-loop-template-keys-on-owner-P1.js) |
| 051a | Written | [vue-templates-ban-v-text-on-components-P1.js](rules/general/vue-templates-ban-v-text-on-components-P1.js) |
| 051b | Written | [vue-templates-ban-v-html-on-components-P1.js](rules/general/vue-templates-ban-v-html-on-components-P1.js) |
| 052 | Written | [vue-scripts-require-watcher-registration-before-await-P2.js](rules/general/vue-scripts-require-watcher-registration-before-await-P2.js) |
| 053 | Written | [vue-scripts-require-public-vue-imports-P1.js](rules/general/vue-scripts-require-public-vue-imports-P1.js) |
| 054 | Written | [vue-templates-require-component-is-targets-P1.js](rules/general/vue-templates-require-component-is-targets-P1.js) |
| 055 | Written | [vue-props-require-runtime-type-constructors-P1.js](rules/general/vue-props-require-runtime-type-constructors-P1.js) |
| 056 | Written | [vue-scripts-require-render-function-returns-P1.js](rules/general/vue-scripts-require-render-function-returns-P1.js) |
| 057 | Written | [vue-scripts-require-slot-function-invocation-P1.js](rules/general/vue-scripts-require-slot-function-invocation-P1.js) |
| 058 | Written | [vue-templates-require-transition-triggers-P1.js](rules/general/vue-templates-require-transition-triggers-P1.js) |
| 059 | Written | [vue-templates-require-loop-keys-P1.js](rules/general/vue-templates-require-loop-keys-P1.js) |
| 060 | Written | [vue-props-require-type-compatible-defaults-P1.js](rules/general/vue-props-require-type-compatible-defaults-P1.js) |
| 061 | Written | [vue-scripts-require-computed-getter-return-values-P1.js](rules/general/vue-scripts-require-computed-getter-return-values-P1.js) |
| 062 | Written | [vue-scripts-require-emits-validator-return-values-P1.js](rules/general/vue-scripts-require-emits-validator-return-values-P1.js) |
| A001 | Written | [vue-click-handlers-require-modifiers-P1.js](rules/general/vue-click-handlers-require-modifiers-P1.js) |
| 063 | Written | [vue-templates-require-exact-for-overlapping-event-listeners-P1.js](rules/general/vue-templates-require-exact-for-overlapping-event-listeners-P1.js) |
| 064 | Written | [vue-templates-require-valid-attribute-names-P1.js](rules/general/vue-templates-require-valid-attribute-names-P1.js) |
| 065 | Written | [vue-scripts-require-valid-define-emits-P1.js](rules/general/vue-scripts-require-valid-define-emits-P1.js) |
| 066 | Written | [vue-scripts-require-valid-define-options-P1.js](rules/general/vue-scripts-require-valid-define-options-P1.js) |
| 067 | Written | [vue-props-require-valid-define-props-P1.js](rules/general/vue-props-require-valid-define-props-P1.js) |
| 068 | Written | [vue-scripts-require-valid-next-tick-usage-P1.js](rules/general/vue-scripts-require-valid-next-tick-usage-P1.js) |
| 069 | Written | [vue-files-require-valid-template-root-content-P1.js](rules/general/vue-files-require-valid-template-root-content-P1.js) |
| 070 | Written | [vue-templates-require-valid-v-bind-P1.js](rules/general/vue-templates-require-valid-v-bind-P1.js) |
| 071 | Written | [vue-templates-require-valid-v-cloak-P1.js](rules/general/vue-templates-require-valid-v-cloak-P1.js) |
| 073 | Written | [vue-templates-require-valid-v-else-P1.js](rules/general/vue-templates-require-valid-v-else-P1.js) |
| 074 | Written | [vue-templates-require-valid-v-for-P1.js](rules/general/vue-templates-require-valid-v-for-P1.js) |
| 075 | Written | [vue-templates-require-valid-v-html-P1.js](rules/general/vue-templates-require-valid-v-html-P1.js) |
| 076 | Written | [vue-templates-require-valid-v-if-P1.js](rules/general/vue-templates-require-valid-v-if-P1.js) |
| 078 | Written | [vue-templates-require-valid-v-memo-P1.js](rules/general/vue-templates-require-valid-v-memo-P1.js) |
| 079 | Written | [vue-templates-require-valid-v-model-P1.js](rules/general/vue-templates-require-valid-v-model-P1.js) |
| 080 | Written | [vue-templates-require-valid-v-on-P1.js](rules/general/vue-templates-require-valid-v-on-P1.js) |
| 081 | Written | [vue-templates-require-valid-v-once-P1.js](rules/general/vue-templates-require-valid-v-once-P1.js) |
| 082 | Written | [vue-templates-require-valid-v-pre-P1.js](rules/general/vue-templates-require-valid-v-pre-P1.js) |
| 083 | Written | [vue-templates-require-valid-v-show-P1.js](rules/general/vue-templates-require-valid-v-show-P1.js) |
| 084 | Written | [vue-templates-require-valid-v-slot-P1.js](rules/general/vue-templates-require-valid-v-slot-P1.js) |
| 085 | Written | [vue-templates-require-valid-v-text-P1.js](rules/general/vue-templates-require-valid-v-text-P1.js) |
| 086 | Written | [vue-templates-require-kebab-case-component-attributes-P1.js](rules/general/vue-templates-require-kebab-case-component-attributes-P1.js) |
| 087 | Written | [vue-scripts-require-pascal-case-component-names-P1.js](rules/general/vue-scripts-require-pascal-case-component-names-P1.js) |
| 089 | Deferred | [html-opening-tags-require-closing-marker-line-breaks-P3.js](pending.md) |
| 090 | Written | [html-elements-require-closing-marker-spacing-P3.js](rules/general/html-elements-require-closing-marker-spacing-P3.js) |
| 091 | Written | [html-elements-require-closing-tags-P1.js](rules/general/html-elements-require-closing-tags-P1.js) |
| 092 | Written | [vue-templates-require-four-space-indentation-P3.js](rules/general/vue-templates-require-four-space-indentation-P3.js) |
| 093 | Written | [html-elements-require-double-quoted-attribute-values-P1.js](rules/general/html-elements-require-double-quoted-attribute-values-P1.js) |
| 094 | Written | [html-elements-require-native-self-closing-style-P1.js](rules/general/html-elements-require-native-self-closing-style-P1.js) |
| 097 | Written | [vue-templates-require-mustache-spacing-P3.js](rules/general/vue-templates-require-mustache-spacing-P3.js) |
| 098 | Written | [vue-templates-ban-repeated-token-spacing-P3.js](rules/general/vue-templates-ban-repeated-token-spacing-P3.js) |
| 099 | Written | [html-elements-ban-spaces-around-attribute-equals-P3.js](rules/general/html-elements-ban-spaces-around-attribute-equals-P3.js) |
| 100 | Written | [vue-templates-ban-shadowed-bindings-P1.js](rules/general/vue-templates-ban-shadowed-bindings-P1.js) |
| 101 | Written | [vue-files-ban-multiple-component-definitions-P1.js](rules/general/vue-files-ban-multiple-component-definitions-P1.js) |
| 102 | Written | [vue-props-require-camel-case-names-P1.js](rules/general/vue-props-require-camel-case-names-P1.js) |
| 103 | Deferred | [vue-props-require-defaults-for-optional-nonboolean-props-P1.js](pending.md) |
| 104 | Written | [vue-scripts-require-declared-emitted-events-P1.js](rules/general/vue-scripts-require-declared-emitted-events-P1.js) |
| 105 | Written | [vue-props-require-declared-types-P1.js](rules/general/vue-props-require-declared-types-P1.js) |
| 107 | Written | [vue-templates-require-v-bind-shorthand-P1.js](rules/general/vue-templates-require-v-bind-shorthand-P1.js) |
| 108 | Written | [vue-templates-require-kebab-case-component-events-P1.js](rules/general/vue-templates-require-kebab-case-component-events-P1.js) |
| 109 | Written | [vue-templates-require-v-on-shorthand-P1.js](rules/general/vue-templates-require-v-on-shorthand-P1.js) |
| 110 | Written | [vue-templates-require-slot-directive-style-P1.js](rules/general/vue-templates-require-slot-directive-style-P1.js) |
| 113 | Written | [vue-templates-ban-lone-template-elements-P1.js](rules/general/vue-templates-ban-lone-template-elements-P1.js) |
| 114 | Written | [vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js](rules/general/vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js) |
| 115 | Written | [vue-props-require-optional-defaulted-props-P1.js](rules/general/vue-props-require-optional-defaulted-props-P1.js) |
| 118 | Written | [vue-templates-ban-redundant-this-P1.js](rules/general/vue-templates-ban-redundant-this-P1.js) |
| S001 | Written | [js-arrays-ban-inner-bracket-spacing-P3.js](rules/general/js-arrays-ban-inner-bracket-spacing-P3.js) |
| S002 | Written | [js-functions-require-as-needed-arrow-parentheses-P1.js](rules/general/js-functions-require-as-needed-arrow-parentheses-P1.js) |
| S003 | Written | [js-functions-require-arrow-spacing-P3.js](rules/general/js-functions-require-arrow-spacing-P3.js) |
| S004 | Written | [js-statements-require-inner-block-spacing-P3.js](rules/general/js-statements-require-inner-block-spacing-P3.js) |
| S005 | Written | [js-statements-require-same-line-block-continuations-P3.js](rules/general/js-statements-require-same-line-block-continuations-P3.js) |
| S006 | Written | [js-statements-require-multiline-trailing-commas-P3.js](rules/general/js-statements-require-multiline-trailing-commas-P3.js) |
| S007 | Written | [js-statements-require-comma-spacing-P3.js](rules/general/js-statements-require-comma-spacing-P3.js) |
| S008 | Written | [js-statements-require-line-ending-commas-P2.js](rules/general/js-statements-require-line-ending-commas-P2.js) |
| S009 | Written | [js-objects-ban-inner-computed-property-spacing-P3.js](rules/general/js-objects-ban-inner-computed-property-spacing-P3.js) |
| S010 | Written | [js-objects-require-dots-before-property-names-P2.js](rules/general/js-objects-require-dots-before-property-names-P2.js) |
| S011 | Written | [general-files-require-final-newline-P3.js](rules/general/general-files-require-final-newline-P3.js) |
| S012 | Written | [js-functions-require-generator-star-spacing-P3.js](rules/general/js-functions-require-generator-star-spacing-P3.js) |
| S013 | Written | [js-statements-require-four-space-indentation-P3.js](rules/general/js-statements-require-four-space-indentation-P3.js) |
| S014 | Written | [js-statements-require-four-space-operator-continuation-indentation-P3.js](rules/general/js-statements-require-four-space-operator-continuation-indentation-P3.js) |
| S015 | Written | [js-objects-require-property-colon-spacing-P3.js](rules/general/js-objects-require-property-colon-spacing-P3.js) |
| S016 | Written | [js-statements-require-keyword-spacing-P3.js](rules/general/js-statements-require-keyword-spacing-P3.js) |
| S017 | Written | [js-classes-require-blank-lines-after-multiline-members-P3.js](rules/general/js-classes-require-blank-lines-after-multiline-members-P3.js) |
| S019 | Written | [js-interfaces-require-layout-based-member-delimiters-P1.js](rules/general/js-interfaces-require-layout-based-member-delimiters-P1.js) |
| S020 | Written | [js-statements-require-consistent-ternary-line-breaks-P3.js](rules/general/js-statements-require-consistent-ternary-line-breaks-P3.js) |
| S021 | Written | [js-functions-require-empty-constructor-parentheses-P1.js](rules/general/js-functions-require-empty-constructor-parentheses-P1.js) |
| S022 | Written | [js-functions-ban-redundant-expression-parentheses-P1.js](rules/general/js-functions-ban-redundant-expression-parentheses-P1.js) |
| S023 | Written | [js-numbers-require-digits-around-decimal-points-P1.js](rules/general/js-numbers-require-digits-around-decimal-points-P1.js) |
| S024 | Written | [js-statements-require-explicit-mixed-operator-grouping-P1.js](rules/general/js-statements-require-explicit-mixed-operator-grouping-P1.js) |
| S026 | Written | [js-statements-ban-repeated-token-spacing-P3.js](rules/general/js-statements-ban-repeated-token-spacing-P3.js) |
| S027 | Deferred | [general-files-ban-excess-empty-lines-P3.js](pending.md) |
| S029 | Written | [general-files-ban-trailing-whitespace-P3.js](rules/general/general-files-ban-trailing-whitespace-P3.js) |
| S030 | Written | [js-objects-ban-property-access-spacing-P3.js](rules/general/js-objects-ban-property-access-spacing-P3.js) |
| S031 | Written | [js-objects-require-inner-brace-spacing-P3.js](rules/general/js-objects-require-inner-brace-spacing-P3.js) |
| S032 | Written | [js-statements-require-line-leading-operators-P2.js](rules/general/js-statements-require-line-leading-operators-P2.js) |
| S033 | Deferred | [js-statements-ban-inner-block-blank-lines-P3.js](pending.md) |
| S034 | Written | [js-objects-require-consistent-as-needed-property-quotes-P1.js](rules/general/js-objects-require-consistent-as-needed-property-quotes-P1.js) |
| S035 | Written | [js-strings-require-double-quotes-P1.js](rules/general/js-strings-require-double-quotes-P1.js) |
| S036 | Written | [js-statements-ban-spacing-after-rest-and-spread-P3.js](rules/general/js-statements-ban-spacing-after-rest-and-spread-P3.js) |
| S037 | Written | [js-statements-require-semicolons-P1.js](rules/general/js-statements-require-semicolons-P1.js) |
| S038 | Written | [js-statements-require-semicolon-spacing-P3.js](rules/general/js-statements-require-semicolon-spacing-P3.js) |
| S039 | Written | [js-statements-require-space-before-block-braces-P3.js](rules/general/js-statements-require-space-before-block-braces-P3.js) |
| S040 | Written | [js-functions-require-parameter-parenthesis-spacing-P3.js](rules/general/js-functions-require-parameter-parenthesis-spacing-P3.js) |
| S041 | Written | [js-statements-ban-inner-parenthesis-spacing-P3.js](rules/general/js-statements-ban-inner-parenthesis-spacing-P3.js) |
| S042 | Written | [js-statements-require-infix-operator-spacing-P3.js](rules/general/js-statements-require-infix-operator-spacing-P3.js) |
| S043 | Written | [js-statements-require-unary-operator-spacing-P3.js](rules/general/js-statements-require-unary-operator-spacing-P3.js) |
| S044 | Written | [general-comments-require-delimiter-spacing-P3.js](rules/general/general-comments-require-delimiter-spacing-P3.js) |
| S045 | Written | [js-strings-ban-inner-template-interpolation-spacing-P3.js](rules/general/js-strings-ban-inner-template-interpolation-spacing-P3.js) |
| S046 | Written | [js-strings-ban-spacing-before-tagged-template-literals-P3.js](rules/general/js-strings-ban-spacing-before-tagged-template-literals-P3.js) |
| S047 | Written | [js-types-require-annotation-spacing-P3.js](rules/general/js-types-require-annotation-spacing-P3.js) |
| S048 | Written | [js-types-require-generic-spacing-P3.js](rules/general/js-types-require-generic-spacing-P3.js) |
| S049 | Written | [js-types-require-named-tuple-spacing-P3.js](rules/general/js-types-require-named-tuple-spacing-P3.js) |
| S050 | Written | [js-functions-require-parentheses-around-immediate-invocations-P1.js](rules/general/js-functions-require-parentheses-around-immediate-invocations-P1.js) |
| S051 | Written | [js-functions-require-yield-star-spacing-P3.js](rules/general/js-functions-require-yield-star-spacing-P3.js) |
| T001 | Written | [general-comments-require-explained-typescript-error-suppressions-P1.js](rules/general/general-comments-require-explained-typescript-error-suppressions-P1.js) |
| T002 | Written | [js-arrays-ban-array-constructor-P1.js](rules/general/js-arrays-ban-array-constructor-P1.js) |
| T003 | Written | [js-types-ban-duplicate-enum-values-P1.js](rules/general/js-types-ban-duplicate-enum-values-P1.js) |
| T004 | Deferred | [js-types-ban-empty-object-types-P1.js](pending.md) |
| T006 | Written | [js-types-ban-redundant-non-null-assertions-P1.js](rules/general/js-types-ban-redundant-non-null-assertions-P1.js) |
| T007 | Written | [js-types-ban-misused-constructor-signatures-P1.js](rules/general/js-types-ban-misused-constructor-signatures-P1.js) |
| T009 | Written | [js-types-ban-non-null-asserted-optional-chains-P1.js](rules/general/js-types-ban-non-null-asserted-optional-chains-P1.js) |
| T010 | Written | [js-imports-ban-commonjs-imports-P1.js](rules/general/js-imports-ban-commonjs-imports-P1.js) |
| T011 | Written | [js-statements-ban-this-aliases-P1.js](rules/general/js-statements-ban-this-aliases-P1.js) |
| T012 | Written | [js-types-ban-unnecessary-generic-constraints-P1.js](rules/general/js-types-ban-unnecessary-generic-constraints-P1.js) |
| T013 | Written | [js-types-ban-unsafe-class-interface-merging-P1.js](rules/general/js-types-ban-unsafe-class-interface-merging-P1.js) |
| T014 | Written | [js-types-ban-unsafe-function-type-P1.js](rules/general/js-types-ban-unsafe-function-type-P1.js) |
| T017 | Written | [js-types-ban-wrapper-object-types-P1.js](rules/general/js-types-ban-wrapper-object-types-P1.js) |
| T018 | Written | [js-types-require-const-literal-assertions-P1.js](rules/general/js-types-require-const-literal-assertions-P1.js) |
| T021 | Written | [js-statements-ban-var-declarations-P1.js](rules/general/js-statements-ban-var-declarations-P1.js) |
| T022 | Written | [js-statements-require-const-for-unreassigned-bindings-P1.js](rules/general/js-statements-require-const-for-unreassigned-bindings-P1.js) |
| T023 | Written | [js-functions-require-rest-parameters-P1.js](rules/general/js-functions-require-rest-parameters-P1.js) |
| T024 | Written | [js-functions-require-spread-call-arguments-P1.js](rules/general/js-functions-require-spread-call-arguments-P1.js) |
| T005 | Written | [js-types-ban-explicit-any-P1.js](rules/general/js-types-ban-explicit-any-P1.js) |
| T008 | Written | [js-types-ban-namespaces-P1.js](rules/general/js-types-ban-namespaces-P1.js) |
| T015 | Written | [js-statements-ban-unused-expressions-P1.js](rules/general/js-statements-ban-unused-expressions-P1.js) |
| T016 | Written | [js-statements-ban-unused-bindings-P1.js](rules/general/js-statements-ban-unused-bindings-P1.js) |
| T020 | Written | [js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js](rules/general/js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js) |
| CSS001 | Written | [vue-styles-require-opening-tag-format-P1.js](rules/general/vue-styles-require-opening-tag-format-P1.js) |
| CSS002 | Written | [vue-styles-require-block-brace-layout-P3.js](rules/general/vue-styles-require-block-brace-layout-P3.js) |
| CSS003 | Written | [vue-styles-require-one-declaration-per-line-P3.js](rules/general/vue-styles-require-one-declaration-per-line-P3.js) |
| CSS004 | Written | [vue-styles-require-declaration-colon-spacing-P3.js](rules/general/vue-styles-require-declaration-colon-spacing-P3.js) |
| CSS005 | Written | [vue-styles-require-declaration-semicolons-P1.js](rules/general/vue-styles-require-declaration-semicolons-P1.js) |
| CSS006 | Written | [vue-styles-ban-blank-lines-at-tag-boundaries-P3.js](rules/general/vue-styles-ban-blank-lines-at-tag-boundaries-P3.js) |

## Approved rules

Numbered review complete: 116 of 118 items approved or rejected; 2 deferred (001–003, 038, 041, 072, 077, 088, 095, 106, 112, 116, and 117 rejected; 004–037, 039–040, 042–071, 073–076, 078–087, 089–094, and 097–105 and 107–110 and 113–115 and 118 approved; 096 and 111 deferred in /Users/christopher/Projects/workspace/TODO.md). Automatically reject JSX-related rules per user instruction; do not implement them. Implementation status is recorded on each retained specification; deferred implementation specifications are in pending.md.

### 004. Ban arrow functions in Options API watch handlers

- **Implementation status:** Covered by [js-functions-ban-arrow-syntax-P1.js](rules/general/js-functions-ban-arrow-syntax-P1.js); no duplicate file added.
- **Coverage decision:** js-functions-ban-arrow-syntax-P1.js already rejects Options API watcher arrows; only Composition API computed getters/setters are exempt. Avoid duplicate reports.

- **Approval:** Explicitly approved by the user with “go” following proposal 004. No user modifications or extensions.
- **Native source:** `vue/no-arrow-functions-in-watch`, eslint-plugin-vue 10.12.0. Implementation: `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-arrow-functions-in-watch.js`.
- **Custom filename:** `vue-scripts-ban-arrow-watch-option-handlers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue files in apps and shared packages. Applies to recognized Vue Options API component objects with an object-valued `watch` option.
- **Behavior:** Report arrow functions used as watch handlers, including direct handlers, handlers in arrays, and `handler` values inside watcher option objects. Arrow functions capture lexical `this` rather than the component instance. Report even when the arrow does not explicitly reference `this`.
- **Exceptions/boundaries:** Allow ordinary function handlers, method shorthand, and string method references. Do not ban arrow callbacks passed to Composition API `watch()` or `watchEffect()`. Do not inspect unrelated objects merely because they have a `watch` property. Native rule has no configuration options.
- **Source/helper guidance:** Native implementation uses `executeOnVue`, `findProperty`, and `iterateWatchHandlerValues` from the Vue plugin utilities. Use these as behavioral references and fit existing custom-rule architecture. Discuss any shared-helper extraction before implementation.
- **Existing coverage:** Filename search found no watch/computed-named custom rules. This is not proof against broader-rule overlap; inspect existing implementations before writing code and consolidate any duplicate behavior rather than adding duplicate reports.
- **Fix policy:** Report only. Changing lexical `this` and arrow semantics requires manual correction; no automatic rewrite.
- **Unresolved questions:** None about approved behavior. Implementation-time coverage reconciliation remains required.

**Before**
```javascript
export default {
  watch: {
    query: () => {
      this.search()
    },
  },
}
```

**After**
```javascript
export default {
  watch: {
    query() {
      this.search()
    },
  },
}
```

**Allowed Composition API callback**
```javascript
watch(query, () => search())
```

### 005. Ban asynchronous work in computed getters

- **Implementation status:** Written as [vue-scripts-ban-async-computed-getters-P1.js](rules/general/vue-scripts-ban-async-computed-getters-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved by the user with “go” following proposal 005. No requested behavior changes.
- **Native source:** `vue/no-async-in-computed-properties`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-async-in-computed-properties.js`.
- **Custom filename:** `vue-scripts-ban-async-computed-getters-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files in apps and shared packages. Recognized Options API computed getters and Vue Composition API `computed()` getters, including object-form `get` functions.
- **Behavior:** Report async getters, `await`, `new Promise`, calls to `.then()`, `.catch()`, `.finally()`, and `Promise.all/allSettled/any/race/reject/resolve/try/withResolvers`. Report timer calls with arguments (`setTimeout`, `setInterval`, `setImmediate`, `requestAnimationFrame`, directly or through `window`) and native-recognized `this.$nextTick()` / `Vue.nextTick()` calls within getters. Adopt native default `ignoredObjectNames: []`; Promise-like method names are detected syntactically, without proving their return types.
- **Boundaries:** Computed setters are excluded. Match native function-scope handling: operations inside nested function bodies are not attributed to the surrounding getter. Do not claim detection of arbitrary asynchronous helper calls or all possible nextTick import forms. Do not ban asynchronous work outside computed getters.
- **Source/helpers:** Native implementation uses `ReferenceTracker`, `iterateReferencesTraceMap`, `getGetterBodyFromComputedFunction`, `getComputedProperties`, and Vue/script-setup visitors. Use the native source as behavioral reference while fitting the custom architecture. Discuss shared-helper extractions before implementing.
- **Existing coverage:** Filename search found no watch/computed-named custom rules; broader-rule overlap remains to be inspected before implementation. Consolidate any duplicate coverage rather than issuing duplicate reports.
- **Fix policy:** Report only. Moving asynchronous work requires choosing a lifecycle/event boundary and preserving loading/error behavior; no autofix.
- **User extensions:** None. The approved example uses reactive object storage; this rule does not itself enforce state storage style.
- **Unresolved questions:** None about approved behavior; reconcile existing coverage at implementation time.

**Before**
```javascript
const label = computed(async () => await loadLabel())
```

**After**
```javascript
const state = reactive({ label: '' })

async function refreshLabel() {
  state.label = await loadLabel()
}

const label = computed(() => state.label)
```

Import `reactive` and `computed` from Vue where required. Call `refreshLabel()` from the appropriate lifecycle hook or event handler; preserve application-specific loading and error handling when moving existing work.

### 006. Ban child content with v-text or v-html

- **Implementation status:** Written as [vue-templates-ban-child-content-with-v-text-or-v-html-P1.js](rules/general/vue-templates-ban-child-content-with-v-text-or-v-html-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” after the user requested both directive names in the filename.
- **Native source:** `vue/no-child-content`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-child-content.js`.
- **Custom filename:** `vue-templates-ban-child-content-with-v-text-or-v-html-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template elements in all apps and shared packages, including component tags recognized by the template parser.
- **Behavior:** Report non-whitespace child content on an element carrying `v-text` or `v-html`, because the directive overwrites that content. Includes text, interpolation, child elements, and HTML comments. Both directives are covered independently.
- **Defaults/exceptions:** Whitespace-only text is allowed. Elements without an end tag have no child-content report. No additional custom overwrite directives are configured. This rule does not ban either directive itself or validate its expression.
- **Source/helpers:** Native source uses `defineTemplateBodyVisitor`, the directive attribute visitor, and template token-store comment retrieval. Comments must be included even when absent from the element's ordinary children list. Fit existing custom architecture; discuss new shared-helper extractions before implementation.
- **Overlap:** Reconcile existing template/directive rules before implementation. A separate ban on a directive does not replace this rule's child-content behavior. No existing implementation selected for extension during this review.
- **Fix policy:** Manual correction; do not automatically delete child content or the directive. Native source offers a removal suggestion, but the approved specification requires no automatic removal. The developer must choose which content to retain.
- **User modification:** Filename explicitly names `v-text` and `v-html`; behavior remains the proposed native-default behavior.
- **Unresolved questions:** None about behavior; existing-coverage reconciliation remains an implementation task.

**Before**
```vue
<div v-text="message">Fallback message</div>
<div v-html="markup"><span>Fallback content</span></div>
```

**After — retaining directive content**
```vue
<div v-text="message" />
<div v-html="markup" />
```

**Allowed whitespace-only content**
```vue
<div v-text="message"> </div>
```

### 007. Ban computed access in data initializers

- **Implementation status:** Written as [vue-scripts-ban-computed-access-in-data-initializers-P1.js](rules/general/vue-scripts-ban-computed-access-in-data-initializers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved by the user with “go” following proposal 007. No user changes.
- **Native source:** `vue/no-computed-properties-in-data`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-computed-properties-in-data.js`.
- **Custom filename:** `vue-scripts-ban-computed-access-in-data-initializers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue files in apps and shared packages; recognized Options API component objects with function-valued `data` options.
- **Behavior:** Report member access on the component instance within the direct `data()` function scope when the statically resolved property name matches a computed property declared on that component. Computed properties are not initialized when `data()` runs. Cover statically known bracket access as well as dot access, and instance aliases recognized by the native `isThis` helper.
- **Defaults/exceptions:** No options. Native source recognizes function expressions and arrow functions as data initializers. Nested function scopes are excluded. Do not infer unknown dynamic property names or computed properties unavailable from the component's declared options. Composition API `computed()` declarations are unaffected; unrelated object properties are not Vue component options.
- **Source/helpers:** Native uses `defineVueVisitor`, `findProperty`, `iterateProperties` for computed names, `isThis`, `getStaticPropertyName`, and a function-scope stack. Use as a behavioral reference within the custom architecture; discuss shared-helper extractions before implementation.
- **Overlap:** Inspect current custom rules for equivalent coverage before implementation; no existing rule selected for extension during review. Avoid duplicate reports.
- **Fix policy:** Report only. Choosing independent initial state or moving derived state requires developer intent; no autofix.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; reconcile existing coverage at implementation time.

**Before**
```javascript
export default {
  data() {
    return { initial: this.total }
  },
  computed: {
    total() { return 2 },
  },
}
```

**After**
```javascript
export default {
  data() {
    return { initial: 2 }
  },
  computed: {
    total() { return this.initial },
  },
}
```

The example illustrates initializing independent state first and deriving computed state from it; it is not a generic behavior-preserving rewrite.

### 008. Ban object-valued data options

- **Implementation status:** Written as [vue-scripts-ban-deprecated-data-option-object-literals-P1.js](rules/general/vue-scripts-ban-deprecated-data-option-object-literals-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Automatic conversion is limited to inert literal/object/array/function-expression initializer trees; uncertain evaluation or scope remains manual.

- **Approval:** Explicitly approved by the user with “go” following proposal 008; no user modifications.
- **Native source:** `vue/no-deprecated-data-object-declaration`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-data-object-declaration.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-data-option-object-literals-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue Options API component objects in all app and shared-package Vue files.
- **Behavior:** Require component data to use a function returning the state object instead of an object-valued data option. This creates independent state per component instance and follows Vue 3's supported API. Preserve native detection: report data values other than FunctionExpression, ArrowFunctionExpression, or Identifier (the native check covers more than literal objects).
- **Defaults/exceptions:** No configuration options. Function-valued data and identifier references are accepted without resolving the referenced value. Does not affect script-setup reactive declarations or unrelated objects with a data property.
- **Source/helpers:** Native source uses executeOnVue and findProperty. Its fixer wraps the original value and surrounding parentheses in a function returning that value. Preserve source comments and syntax; discuss any shared-helper extraction before implementation.
- **Fix policy:** Native offers an autofix. Provide a conservative object-literal-to-function fix when wrapping is safe; preserve the original initializer and comments. Keep cases involving scope-sensitive this/arguments/super, await/yield, or uncertain evaluation changes manual. Non-object expressions remain report-only unless their safety is established. Never silently drop state or bindings.
- **Overlap:** Inspect existing custom rules before implementation and consolidate equivalent coverage. No existing rule selected for extension in this review.
- **User extensions:** None. Do not add Vue 2 compatibility support.
- **Unresolved questions:** None about the approved requirement; coverage and safe-fix details remain implementation work.

**Before**
```javascript
export default {
  data: {
    count: 0,
  },
}
```

**After**
```javascript
export default {
  data() {
    return {
      count: 0,
    }
  },
}
```

### 009. Ban deprecated reactivity mutation helpers

- **Implementation status:** Written as [vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js](rules/general/vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 009. No user modifications.
- **Native source:** `vue/no-deprecated-delete-set`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-delete-set.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-reactivity-mutation-helpers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue scripts across apps and shared packages. Recognized component objects, script setup, and tracked imports/requires from Vue.
- **Behavior:** Report calls to component-instance `$set` and `$delete`, `Vue.set` and `Vue.delete`, and Vue-imported `set` and `del` functions, including aliases recognized by reference tracking. Vue 3 reactive proxies support ordinary property assignment and deletion.
- **Defaults/boundaries:** No options. Report calls, not merely references to API names. Use native instance recognition for this/aliases and reference tracking for imported APIs; unrelated objects' set/delete methods are not targets. Native member recognition uses an identifier named Vue and identifier member names; do not claim general dynamic-property resolution. The rule does not authorize mutation of props or readonly state, nor add Vue 2 compatibility.
- **Source/helpers:** Native implementation uses ReferenceTracker with ESM/CJS maps, defineVueVisitor, defineScriptSetupVisitor, and isThis. Reuse fitting existing architecture; discuss any new shared-helper extraction before implementation.
- **Fix policy:** Report only, as native does. Developer must preserve behavior, especially array deletion/splice semantics, key evaluation, and expression return values; ordinary property examples are not a universal mechanical rewrite.
- **Overlap:** Inspect current custom rules for equivalent coverage before implementation; consolidate duplicates. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
this.$set(this.items, 'selected', item)
this.$delete(this.items, 'old')
```

**After — object properties**
```javascript
this.items.selected = item
delete this.items.old
```

### 010. Ban deprecated destroy lifecycle hooks

- **Implementation status:** Written as [vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js](rules/general/vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Lifecycle renames remain manual when the target hook already exists or object spreads obscure the destination.

- **Approval:** Explicitly approved with “go” following proposal 010. No user modifications.
- **Native source:** `vue/no-deprecated-destroyed-lifecycle`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-destroyed-lifecycle.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-destroy-lifecycle-hooks-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue Options API component objects in Vue files across apps and shared packages.
- **Behavior:** Report `beforeDestroy` and `destroyed` component options; require Vue 3 names `beforeUnmount` and `unmounted`, respectively. Preserve hook bodies and bound values. No configuration options.
- **Boundaries:** Unrelated object methods are excluded. Do not require hooks to exist or convert components to Options API. Composition API hooks are unaffected. No Vue 2 compatibility support.
- **Source/helpers:** Native implementation uses executeOnVue and findProperty. Its rename handles ordinary keys, shorthand properties (preserving the original variable), and literal/template-literal computed keys. Dynamic computed expressions remain manual. Fit existing custom architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Autofix safe key renames while preserving contents, comments, and shorthand bindings. Do not autofix when the replacement hook already exists or renaming could create a duplicate/overwrite a hook; require manual merging. Do not rewrite an unresolved computed key expression.
- **Overlap:** Inspect current custom coverage before implementation and consolidate equivalent behavior. No existing rule selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; existing coverage and safe rename handling remain implementation work.

**Before**
```javascript
export default {
  beforeDestroy() { disconnect() },
  destroyed() { release() },
}
```

**After**
```javascript
export default {
  beforeUnmount() { disconnect() },
  unmounted() { release() },
}
```

### 011. Ban deprecated $listeners

- **Implementation status:** Written as [vue-scripts-ban-deprecated-dollar-listeners-P1.js](rules/general/vue-scripts-ban-deprecated-dollar-listeners-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” after proposal 011 and the user-requested naming convention retaining `deprecated`.
- **Native source:** `vue/no-deprecated-dollar-listeners-api`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-dollar-listeners-api.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-dollar-listeners-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; scripts and templates in Vue files across apps and shared packages.
- **Behavior:** Report removed component-instance `$listeners` access in recognized Vue script objects and unresolved `$listeners` references in template expressions. Vue 3 includes undeclared event listeners in `$attrs`; forwarding commonly uses `v-bind="$attrs"`.
- **Defaults/exceptions:** No options. Respect template-local bindings: native ignores references resolved to a template variable. Script detection uses the native isThis helper and identifier member names; do not claim arbitrary string-computed access coverage. Unrelated objects' properties are not component-instance API access.
- **Source/helpers:** Native source uses defineTemplateBodyVisitor, template expression references, defineVueVisitor, and isThis. Fit existing custom architecture and discuss new shared-helper extractions before implementing.
- **Fix policy:** Report only. Review declared emits, inheritAttrs, and existing forwarding to preserve behavior and avoid duplicate forwarding. `v-on="$attrs"` is not an equivalent replacement; do not blindly rename `$listeners` to `$attrs`.
- **Overlap:** Inspect existing custom coverage before implementation; consolidate equivalent checks. No existing implementation selected during review.
- **User modification:** Preserve `deprecated` immediately after `ban` as a descriptive filename keyword, not a category, group, or prefix.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<Child v-bind="$attrs" v-on="$listeners" />
```

**After**
```vue
<Child v-bind="$attrs" />
```

### 012. Ban deprecated $scopedSlots

- **Implementation status:** Written as [vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js](rules/general/vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** The $scopedSlots rename stays manual when a template binding would capture $slots.

- **Approval:** Explicitly approved with “go” following proposal 012. No behavior changes requested.
- **Native source:** `vue/no-deprecated-dollar-scopedslots-api`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-dollar-scopedslots-api.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-dollar-scoped-slots-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; scripts and templates in Vue files across apps and shared packages.
- **Behavior:** Report component-instance `$scopedSlots` accesses in recognized Vue script objects and unresolved `$scopedSlots` references in template expressions. Replace with Vue 3's unified `$slots`, retaining slot names and invocation arguments.
- **Defaults/exceptions:** No options. Exempt template references resolved to local bindings. Script detection follows native instance recognition with isThis and identifier member names; do not claim arbitrary dynamic/string-computed access coverage. Unrelated objects are excluded. Do not require a default slot or change optional-slot handling.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, template expression references, defineVueVisitor, and isThis. Fit existing custom architecture; discuss any new shared-helper extraction before implementation.
- **Fix policy:** Autofix direct API identifier replacements where `$slots` resolves to the component API. Preserve arguments, comments, and optional chaining. If a template-local `$slots` binding would capture the replacement, report for manual correction. Do not rewrite a computed variable key as though it were a literal API name.
- **Overlap:** Inspect existing custom coverage before implementation and consolidate duplicate checks. No existing implementation selected during review.
- **User naming instruction:** Keep `deprecated` after `ban` as a descriptive keyword.
- **Unresolved questions:** None about approved behavior; implementation-time overlap reconciliation remains required.

**Before**
```javascript
this.$scopedSlots.default({ item })
```

**After**
```javascript
this.$slots.default({ item })
```

### 013. vue/no-deprecated-events-api

- **Implementation status:** Written as [vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js](rules/general/vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-events-api.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-instance-event-bus-methods-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects removed instance $on, $off, and $once event-bus methods. Native detection targets calls on this (or recognized aliases) in Vue component objects, not arbitrary child refs; optional calls are exempt. $emit is still supported. Choose an explicit component event, shared state, or a separately designed event emitter; the rule does not mandate a new dependency. Example moves handling of a child's own emitted event into a parent listener; restructuring is manual.
- **Exact defaults, exceptions, source helpers, and fix policy:** Recognize $on/$off/$once calls on this or native-recognized instance aliases in component objects. Exclude optional calls and arbitrary child refs; retain $emit. Use defineVueVisitor, isThis, getStaticPropertyName, skipChainExpression. Manual redesign; no new event-emitter dependency is required.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<script>
export default {
  mounted() { this.$on('saved', this.onSaved) },
  methods: { onSaved() { refresh() } },
}
</script>
<!-- Child component subscribes to its own saved event. -->
```

**After**
```vue
<!-- Parent handles the Child's saved event. -->
<script>
export default { methods: { onSaved() { refresh() } } }
</script>
<template><Child @saved="onSaved" /></template>
```

### 014. vue/no-deprecated-filter

- **Implementation status:** Written as [vue-templates-ban-deprecated-filter-syntax-P1.js](rules/general/vue-templates-ban-deprecated-filter-syntax-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-filter.js`.
- **Custom filename:** `vue-templates-ban-deprecated-filter-syntax-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects Vue 2 template filter syntax removed in Vue 3. Replace filter pipelines with function calls or computed values; retain evaluation order and arguments.
- **Exact defaults, exceptions, source helpers, and fix policy:** Report parser VFilterSequenceExpression nodes through defineTemplateBodyVisitor. No options. Do not confuse ordinary JavaScript bitwise OR with parser-recognized filters. Ensure parser support exposes the deprecated syntax. Manual migration preserving pipeline order and arguments.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<span>{{ price | currency }}</span>
```

**After**
```vue
<span>{{ currency(price) }}</span>
```

### 015. vue/no-deprecated-functional-template

- **Implementation status:** Written as [vue-files-ban-deprecated-functional-template-attribute-P1.js](rules/general/vue-files-ban-deprecated-functional-template-attribute-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-functional-template.js`.
- **Custom filename:** `vue-files-ban-deprecated-functional-template-attribute-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the obsolete functional attribute on an SFC template. Removing it changes the component model; migrate functional-context references such as props/listeners explicitly. Example uses a component without context-dependent expressions.
- **Exact defaults, exceptions, source helpers, and fix policy:** Inspect program.templateBody for its static functional attribute using getAttribute; do not flag nested templates merely by name. No options. Manual migration because functional context references and component identity may change.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<template functional><span>Hello</span></template>
```

**After**
```vue
<template><span>Hello</span></template>
```

### 016. vue/no-deprecated-html-element-is

- **Implementation status:** Written as [vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js](rules/general/vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-html-element-is.js`.
- **Custom filename:** `vue-templates-ban-deprecated-legacy-native-is-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects static is and bound :is on known native HTML/SVG/MathML elements as legacy Vue component syntax. Static values beginning vue: are exempt; dynamic :is on native elements is still reported. Component/custom tag names outside the known native lists are exempt. The source does not inspect defineCustomElement registrations. Prefer a component tag or <component :is="..."> in SFC templates.
- **Exact defaults, exceptions, source helpers, and fix policy:** Inspect static is and v-bind:is only on known HTML, SVG, and MathML tags. Exempt static values starting vue: and names outside native lists; no defineCustomElement registration analysis. No options. Manual component/tag migration.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<div is="UserCard" />
```

**After**
```vue
<UserCard />
```

### 017. vue/no-deprecated-inline-template

- **Implementation status:** Written as [vue-templates-ban-deprecated-inline-template-attributes-P1.js](rules/general/vue-templates-ban-deprecated-inline-template-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-inline-template.js`.
- **Custom filename:** `vue-templates-ban-deprecated-inline-template-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the removed inline-template component attribute. Move the child-owned markup into the child component or intentionally redesign it as a slot. Removing the attribute alone does not preserve the old scope.
- **Exact defaults, exceptions, source helpers, and fix policy:** Report static inline-template attribute identifiers via defineTemplateBodyVisitor. No options. Manual migration preserving child-owned scope; deleting the attribute alone is insufficient.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<!-- Parent.vue -->
<Child inline-template><div>{{ childMessage }}</div></Child>
```

**After**
```vue
<!-- Parent.vue -->
<Child />
<!-- Child.vue template -->
<template><div>{{ childMessage }}</div></template>
```

### 018. vue/no-deprecated-model-definition

- **Implementation status:** Written as [vue-scripts-ban-deprecated-model-options-P1.js](rules/general/vue-scripts-ban-deprecated-model-options-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-model-definition.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-model-options-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the Vue 2 model component option. Vue 3 uses modelValue/update:modelValue by default or explicit named v-model contracts. The preset does not enable the allowVue3Compat exception. Migrate the parent binding and child event/prop together.
- **Exact defaults, exceptions, source helpers, and fix policy:** Report object-valued model options in recognized component objects using executeOnVue/findProperty. Adopt allowVue3Compat=false. Non-object expressions are outside native detection. Manual migration of parent and child prop/event contracts; no compatibility mode.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```javascript
export default {
  model: { prop: 'checked', event: 'change' },
  props: { checked: Boolean },
}
```

**After**
```javascript
export default {
  props: { modelValue: Boolean },
  emits: ['update:modelValue'],
}
// Update internal checked/change references to the new contract.
```

### 019. vue/no-deprecated-props-default-this

- **Implementation status:** Written as [vue-props-ban-deprecated-this-in-default-factories-P1.js](rules/general/vue-props-ban-deprecated-this-in-default-factories-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-props-default-this.js`.
- **Custom filename:** `vue-props-ban-deprecated-this-in-default-factories-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects component this access inside prop default factories, which no longer receive the component instance in Vue 3. Use the factory props parameter or an appropriate imported dependency; the example derives one default from another supplied prop.
- **Exact defaults, exceptions, source helpers, and fix policy:** Native coverage is Options API prop default FunctionExpressions, excluding Function-typed props (including type arrays containing Function). Report this in those factories and nested arrows inheriting it; nested ordinary functions have their own this and are excluded. Arrow factories and defineProps are not covered by native detection. Use getComponentPropsFromOptions and a function-scope stack. Manual rewrite using supplied props or dependencies; no options.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```javascript
export default {
  props: {
    fallback: String,
    label: { type: String, default() { return this.fallback } },
  },
}
```

**After**
```javascript
export default {
  props: {
    fallback: String,
    label: { type: String, default(props) { return props.fallback } },
  },
}
```

### 020. vue/no-deprecated-router-link-tag-prop

- **Implementation status:** Written as [vue-templates-ban-deprecated-router-link-tag-props-P1.js](rules/general/vue-templates-ban-deprecated-router-link-tag-props-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-router-link-tag-prop.js`.
- **Custom filename:** `vue-templates-ban-deprecated-router-link-tag-props-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the removed RouterLink tag prop. Use the standard anchor output or the custom scoped-slot API to choose an element. A custom button must call navigate and preserve required accessibility behavior.
- **Exact defaults, exceptions, source helpers, and fix policy:** Default components=[RouterLink], matching RouterLink/router-link. Report static tag and v-bind:tag with static argument; no added component names or spread inference. Use getAttribute/getDirective and casing helpers. Manual scoped-slot migration preserving navigation and accessibility.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<RouterLink to="/settings" tag="button">Settings</RouterLink>
```

**After**
```vue
<RouterLink to="/settings" custom v-slot="{ navigate }">
  <button type="button" @click="navigate">Settings</button>
</RouterLink>
```

### 021. vue/no-deprecated-scope-attribute

- **Implementation status:** Written as [vue-templates-ban-deprecated-scope-attributes-P1.js](rules/general/vue-templates-ban-deprecated-scope-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-scope-attribute.js`.
- **Custom filename:** `vue-templates-ban-deprecated-scope-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the deprecated scope attribute on slot templates. Replace it with v-slot/# slot bindings, preserving the binding pattern and ownership.
- **Exact defaults, exceptions, source helpers, and fix policy:** Detect parser directive-form scope attribute keys using syntaxes/scope-attribute.js. No options. Native fixer produces slot-scope, which is itself deprecated; do not introduce that intermediate legacy syntax. Report only unless a direct modern v-slot rewrite is proven safe, preserving slot binding and ownership.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<List><template scope="slotProps">{{ slotProps.item }}</template></List>
```

**After**
```vue
<List><template #default="slotProps">{{ slotProps.item }}</template></List>
```

### 023. vue/no-deprecated-slot-scope-attribute

- **Implementation status:** Written as [vue-templates-ban-deprecated-slot-scope-attributes-P1.js](rules/general/vue-templates-ban-deprecated-slot-scope-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-slot-scope-attribute.js`.
- **Custom filename:** `vue-templates-ban-deprecated-slot-scope-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects deprecated slot-scope bindings. Use v-slot/# syntax on the owning component or child template; retain destructuring and slot-local references.
- **Exact defaults, exceptions, source helpers, and fix policy:** Detect parser directive-form slot-scope attributes. No options. Use syntaxes/slot-scope-attribute.js and can-convert-to-v-slot.js. Safe fixes preserve binding text, replace a template attribute or wrap a child in a template, and defer when a slot/:slot attribute already exists or conversion guards fail. Coordinate with rule 022; uncertain scope or structural changes remain manual.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<List><template slot-scope="{ item }">{{ item }}</template></List>
```

**After**
```vue
<List><template #default="{ item }">{{ item }}</template></List>
```

### 024. vue/no-deprecated-v-bind-sync

- **Implementation status:** Written as [vue-templates-ban-deprecated-sync-binding-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-sync-binding-modifiers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-v-bind-sync.js`.
- **Custom filename:** `vue-templates-ban-deprecated-sync-binding-modifiers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects Vue 2 v-bind.sync. Use a named v-model in Vue 3 and ensure the child implements the corresponding prop/update event. This is not a blanket replacement for ordinary one-way bindings.
- **Exact defaults, exceptions, source helpers, and fix policy:** Report every sync modifier on v-bind. No options. Native autofix only when an argument exists and sync is the sole modifier, preserving static/dynamic argument text in v-model:argument. Retain these guards; preserve expression and verify the intended child prop/update contract. Argumentless binds or additional modifiers remain manual.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<Dialog :visible.sync="open" />
```

**After**
```vue
<Dialog v-model:visible="open" />
```

### 025. vue/no-deprecated-v-is

- **Implementation status:** Written as [vue-templates-ban-deprecated-v-is-P1.js](rules/general/vue-templates-ban-deprecated-v-is-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-v-is.js`.
- **Custom filename:** `vue-templates-ban-deprecated-v-is-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the removed v-is directive. Use an explicit component/dynamic component in SFCs, or the supported vue: prefixed is form when in-DOM parsing requires it.
- **Exact defaults, exceptions, source helpers, and fix policy:** Report parser v-is directive keys via syntaxes/v-is.js and defineTemplateBodyVisitor. No options. Manual replacement with explicit/dynamic components or supported vue: is form where appropriate; preserve native DOM parsing constraints.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<div v-is="currentView" />
```

**After**
```vue
<component :is="currentView" />
```

### 026. vue/no-deprecated-v-on-native-modifier

- **Implementation status:** Written as [vue-templates-ban-deprecated-native-event-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-native-event-modifiers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-v-on-native-modifier.js`.
- **Custom filename:** `vue-templates-ban-deprecated-native-event-modifiers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the removed .native event modifier. Vue 3 routes undeclared listeners through fallthrough attributes; removing .native requires reviewing the child emits declaration, root elements, and inheritAttrs to preserve DOM-listener behavior.
- **Exact defaults, exceptions, source helpers, and fix policy:** Report native in the modifiers array of v-on, not an event named native. No options. Manual correction after reviewing emits, fallthrough roots, and inheritAttrs; do not blindly remove the modifier.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<Child @click.native="select" />
```

**After**
```vue
<Child @click="select" />
```

### 027. vue/no-deprecated-v-on-number-modifiers

- **Implementation status:** Written as [vue-templates-ban-deprecated-numeric-key-modifiers-P1.js](rules/general/vue-templates-ban-deprecated-numeric-key-modifiers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-v-on-number-modifiers.js`.
- **Custom filename:** `vue-templates-ban-deprecated-numeric-key-modifiers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects numeric key-code modifiers on v-on. Use supported key names such as enter; custom aliases require an explicit modern key-handling design.
- **Exact defaults, exceptions, source helpers, and fix policy:** Native inspects the first numeric modifier recognized by Number.isSafeInteger(Number(name)) on each v-on key and reports it only outside 0–9; digit-key modifiers 0–9 remain allowed. No options. Use installed utils/keycode-to-key.js mappings for safe replacements; unknown codes stay manual. Preserve other modifiers and handlers.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<input @keyup.13="submit" />
```

**After**
```vue
<input @keyup.enter="submit" />
```

### 028. vue/no-deprecated-vue-config-keycodes

- **Implementation status:** Written as [vue-scripts-ban-deprecated-key-code-configuration-P1.js](rules/general/vue-scripts-ban-deprecated-key-code-configuration-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-vue-config-keycodes.js`.
- **Custom filename:** `vue-scripts-ban-deprecated-key-code-configuration-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects Vue.config.keyCodes customization removed in Vue 3. Remove the mapping and replace every dependent numeric/custom alias with a key name or an explicit event.key condition.
- **Exact defaults, exceptions, source helpers, and fix policy:** Detect identifier-shaped Vue.config.keyCodes member access, including native skipChainExpression handling. No import resolution or alias inference; do not claim detection of arbitrary computed strings. No options. Manual removal plus migration of all dependent handlers; not merely deleting configuration.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```javascript
import Vue from 'vue'
Vue.config.keyCodes.confirm = 13
// Template: <input @keyup.confirm="submit" />
```

**After**
```javascript
// No keyCodes configuration.
// Template: <input @keyup.enter="submit" />
```

### 029. Ban duplicate component member names

- **Implementation status:** Written as [vue-scripts-ban-duplicate-component-member-names-P1.js](rules/general/vue-scripts-ban-duplicate-component-member-names-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 029. No user modifications.
- **Native source:** `vue/no-dupe-keys`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-dupe-keys.js`.
- **Custom filename:** `vue-scripts-ban-duplicate-component-member-names-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue scripts across apps and shared packages, recognized Options API component members and script-setup props/model bindings.
- **Behavior/defaults:** Report duplicate exposed names across props, computed, data, methods, and setup; no additional groups configured. In script setup, detect recognized defineProps names colliding with local bindings and defineModel names colliding with props, other models, or independent local bindings. Account for withDefaults wrappers.
- **Exceptions/boundaries:** Do not globally ban repeated keys in unrelated objects. Preserve native exemptions for bindings initialized from the same props/model source, including matching prop destructuring or aliases. Aliasing a different known prop onto an existing prop name is a collision. Renamed props in supported direct destructuring receive native handling. Skip unresolved prop names and bindings without definitions; avoid duplicate reports on already-reported declarations. Match native reference tracking rather than guessing equivalence from variable spelling.
- **Source/helpers:** Native uses executeOnVue, iterateProperties, defineScriptSetupVisitor, findVariable, getScope, static-name resolution, and local initializer/reference/alias analysis. Inspect these before implementation and reuse suitable architecture. Discuss any shared-helper extraction first.
- **Fix policy:** Report only. Rename or consolidate the intended member and update consumers manually; no automatic removal or global rename.
- **Overlap:** Inspect current custom coverage before implementation; consolidate equivalent checks rather than emitting duplicates. No existing implementation selected in review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
export default {
  props: { label: String },
  data() {
    return { label: 'Local' }
  },
}
```

**After**
```javascript
export default {
  props: { label: String },
  data() {
    return { localLabel: 'Local' }
  },
}
```

Update uses intended to read the local value to localLabel; retain label for the prop.

### 030. Ban duplicate branch conditions

- **Implementation status:** Written as [vue-templates-ban-duplicate-branch-conditions-P1.js](rules/general/vue-templates-ban-duplicate-branch-conditions-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 030, which noted overlap with a blanket v-else-if ban.
- **Native source:** `vue/no-dupe-v-else-if`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-dupe-v-else-if.js`.
- **Custom filename:** `vue-templates-ban-duplicate-branch-conditions-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template v-if/v-else-if chains across apps and shared packages.
- **Behavior:** Report v-else-if conditions duplicated or covered by preceding conditions in the same chain. Compare expression types and tokens; recognize commutative &&/|| combinations, split OR alternatives and AND operands, and detect branches covered by earlier combinations. Follow native chain traversal and stop at its initial v-if or a sibling without a chain directive.
- **Defaults/exceptions:** No options. Skip missing or unparsed expressions. Do not compare independent v-if chains, ban v-else-if itself, or infer arbitrary logical equivalence. Native syntactic comparisons are not a proof about side-effectful or changing expressions.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, prevSibling, getDirective, equalTokens and the template token store, with local logical-expression splitting/subset helpers. Reuse suitable architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Removing a branch may discard unique content or change side effects; developer must preserve intended behavior manually.
- **Overlap:** A blanket v-else-if ban, if active, already disallows these branches. Approval does not revoke that ban or require redundant reports. Reconcile both checks at implementation time without silently dropping approved coverage; no existing implementation selected yet.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; reconcile existing coverage and overlap at implementation time.

**Before**
```vue
<p v-if="ready">Ready</p>
<p v-else-if="ready">Also ready</p>
<p v-else>Waiting</p>
```

**After**
```vue
<p v-if="ready">Ready</p>
<p v-else>Waiting</p>
```

### 031. Ban duplicate attributes

- **Implementation status:** Written as [vue-templates-ban-duplicate-attributes-P1.js](rules/general/vue-templates-ban-duplicate-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 031. No user modifications.
- **Native source:** `vue/no-duplicate-attributes`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-duplicate-attributes.js`.
- **Custom filename:** `vue-templates-ban-duplicate-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; template elements and component tags in all app and shared-package Vue files.
- **Behavior:** Track attribute names separately for each start tag. Report repeated static attributes, repeated v-bind attributes with static argument names, and collisions between static and bound forms of the same name. Use parser-provided names, as native does; do not invent camel/kebab equivalence.
- **Defaults/exceptions:** Adopt allowCoexistClass=true and allowCoexistStyle=true: one static and one bound class/style may coexist. Repeated static class/style or repeated bound class/style still report. Other directives, including v-on, are outside this check; dynamic v-bind arguments and argumentless spreads are not resolved.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, VStartTag to clear name sets, and VAttribute to collect static names/static v-bind arguments. Reuse existing custom architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Choose the intended value or explicitly combine bindings manually; do not automatically discard attributes.
- **Overlap:** Inspect existing custom coverage before implementation and consolidate duplicate behavior. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; reconcile existing coverage at implementation time.

**Before**
```vue
<input type="text" type="email" />
```

**After**
```vue
<input type="email" />
```

**Allowed coexistence**
```vue
<div class="base" :class="classes" style="display: block" :style="styles" />
```

### 032. Ban runtime exports in script setup

- **Implementation status:** Written as [vue-scripts-ban-runtime-exports-in-setup-P1.js](rules/general/vue-scripts-ban-runtime-exports-in-setup-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 032. No user modifications.
- **Native source:** `vue/no-export-in-script-setup`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-export-in-script-setup.js`.
- **Custom filename:** `vue-scripts-ban-runtime-exports-in-setup-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; script-setup blocks in Vue files across apps and shared packages.
- **Behavior:** Report ExportAllDeclaration, ExportDefaultDeclaration, and ExportNamedDeclaration in script setup unless they are type-only. Covers runtime declarations and re-exports. Mixed type/value named exports report.
- **Defaults/exceptions:** No configuration options. Allow declarations with exportKind=type and nonempty named-export specifier lists where every specifier has exportKind=type. Empty export statements are not exempt under native behavior. Ordinary script blocks and standalone modules are outside scope. Do not introduce broader TypeScript restrictions.
- **Source/helpers:** Native uses defineScriptSetupVisitor and export AST visitors. Fit existing custom architecture; discuss any new shared-helper extraction before implementing.
- **Fix policy:** Report only. Move reusable exports to a separate module or an appropriate ordinary script block manually. Preserve dependencies, side effects, and scope. defineExpose controls component instance exposure and is not an ES-module export substitute.
- **Overlap:** Inspect existing custom coverage before implementation and consolidate duplicate checks. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; reconcile existing coverage at implementation time.

**Before — Component.vue**
```vue
<script setup>
export const formatLabel = value => value.trim()
</script>
```

**After — Component.vue**
```vue
<script setup>
import { formatLabel } from './format-label.js'
</script>
```

**After — format-label.js**
```javascript
export const formatLabel = value => value.trim()
```

### 033. Require expose before await

- **Implementation status:** Written as [vue-scripts-require-expose-before-await-P2.js](rules/general/vue-scripts-require-expose-before-await-P2.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 033. No user modifications.
- **Native source:** `vue/no-expose-after-await`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-expose-after-await.js`.
- **Custom filename:** `vue-scripts-require-expose-before-await-P2.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P2; Vue scripts in apps and shared packages, including script setup and recognized component setup functions.
- **Behavior:** Report recognized exposure registration after an AwaitExpression encountered in the same setup execution scope. In script setup, native recognizes direct top-level expression-statement calls named defineExpose. In ordinary setup, track expose destructured from the second parameter (including renamed bindings) and context.expose calls through recognized references to that parameter.
- **Defaults/exceptions:** No options. Track nested function scopes independently; an await inside a nested function does not mark its enclosing setup as after-await, and exposure inside unrelated functions is not covered. Restrict script-setup inspection to its source range. Native tracks traversal order, not full control-flow reachability; do not claim path-sensitive async analysis. Unsupported context parameter patterns are outside native recognition. This does not require exposing anything or ban async components.
- **Source/helpers:** Native uses compositingVisitors, getScriptSetupElement, defineVueVisitor, findAssignmentProperty, findVariable/getScope, inRange, static member-name resolution, and function-scope tracking. Reuse appropriate custom architecture; discuss new shared-helper extractions before implementation.
- **Fix policy:** Report only. Moving registration may require moving dependent declarations and preserving initialization and side effects; no automatic reordering.
- **Overlap:** Inspect existing custom coverage before implementation and consolidate equivalent checks. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<script setup>
function focus() { /* focus the input */ }

await loadData()
defineExpose({ focus })
</script>
```

**After**
```vue
<script setup>
function focus() { /* focus the input */ }

defineExpose({ focus })
await loadData()
</script>
```

### 034. Require lifecycle registration before await

- **Implementation status:** Written as [vue-scripts-require-lifecycle-registration-before-await-P2.js](rules/general/vue-scripts-require-lifecycle-registration-before-await-P2.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 034. No user modifications.
- **Native source:** `vue/no-lifecycle-after-await`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-lifecycle-after-await.js`.
- **Custom filename:** `vue-scripts-require-lifecycle-registration-before-await-P2.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P2; recognized ordinary component setup() functions in Vue files across apps and shared packages. Not a top-level script-setup await restriction.
- **Behavior:** Track recognized Vue lifecycle calls and report registrations encountered after an AwaitExpression in the same setup function scope. Covered hooks: onBeforeMount, onBeforeUnmount, onBeforeUpdate, onErrorCaptured, onMounted, onRenderTracked, onRenderTriggered, onUnmounted, onUpdated, onActivated, and onDeactivated.
- **Defaults/exceptions:** No options. Calls with two or more arguments are exempt under native detection (explicit target-instance argument); native does not validate that argument's value. Nested function scopes are tracked separately, so their awaits do not mark enclosing setup as suspended. Only reference-tracked Vue calls are targeted, not arbitrary functions with matching names. Do not extend to unlisted hooks or claim full control-flow analysis; detection follows traversal order.
- **Source/helpers:** Native uses ReferenceTracker, iterateReferencesTraceMap, getScope, defineVueVisitor, inRange, and a function-scope stack. Reuse suitable architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Move registration and any required dependencies manually, preserving initialization and side effects.
- **Overlap:** Inspect existing custom coverage before implementation and consolidate equivalent checks. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
import { onMounted } from 'vue'
export default {
  async setup() {
    await loadData()
    onMounted(connect)
  },
}
```

**After**
```javascript
import { onMounted } from 'vue'
export default {
  async setup() {
    onMounted(connect)
    await loadData()
  },
}
```

### 035. Ban prop mutations

- **Implementation status:** Written as [vue-props-ban-mutations-P1.js](rules/general/vue-props-ban-mutations-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 035. No user modifications.
- **Native source:** `vue/no-mutating-props`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-mutating-props.js`.
- **Custom filename:** `vue-props-ban-mutations-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; scripts and templates in Vue files across apps and shared packages. Recognized Options API props, ordinary setup props parameters, and script-setup defineProps/withDefaults bindings.
- **Behavior/defaults:** Adopt shallowOnly=false. Report recognized assignments, increment/decrement, nested property changes, and mutating method calls rooted in props. Include template writes and v-model or legacy v-bind.sync targets that write back into props. Track supported destructured binding patterns and references using native scope analysis.
- **Exceptions/boundaries:** Respect template-local bindings and shadowed script names, and native global-name exclusions. Normal one-way v-bind is allowed. Do not treat reassignment of a locally destructured scalar variable as mutation of its source prop; nested object mutations and recognized mutator calls remain covered. Native detection is not arbitrary interprocedural alias or mutator analysis. Updating independently owned state or emitting a requested change is allowed.
- **Source/helpers:** Native uses defineScriptSetupVisitor, defineVueVisitor, defineTemplateBodyVisitor, findVariable/getScope, findMutating, isThis, static-name resolution, and pattern traversal. Inspect findMutating's supported operations before implementation; reuse fitting custom architecture. Discuss shared-helper extractions first.
- **Fix policy:** Report only. Do not automatically clone state, remove mutations, or invent events. Developer must choose ownership and update parent event/model handling explicitly.
- **Overlap:** Inspect existing custom coverage before implementation and consolidate duplicate checks. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
const props = defineProps({ count: Number })

function increment() {
  props.count++
}
```

**After**
```javascript
const props = defineProps({ count: Number })
const emit = defineEmits(['update:count'])

function increment() {
  emit('update:count', props.count + 1)
}
```

The parent handles update:count, typically through v-model:count. The example isolates mutation ownership; it does not override other approved prop-declaration conventions.


### 036. Ban template parsing errors

- **Implementation status:** Written as [vue-templates-ban-parsing-errors-P1.js](rules/general/vue-templates-ban-parsing-errors-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 036. No user modifications.
- **Native source:** `vue/no-parsing-error`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-parsing-error.js`.
- **Custom filename:** `vue-templates-ban-parsing-errors-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; template parser errors in Vue files across apps and shared packages.
- **Behavior:** Read program.templateBody.errors and report enabled recoverable parser errors at their supplied line/column. Report errors without a code (including expression parsing errors). Skip when no template or errors list exists. Use the existing Vue parser, not a custom parser; irrecoverable parsing failures already fail before rule execution.
- **Defaults:** Adopt the installed native defaults listed below. Coded errors absent from the enabled map are skipped, matching native behavior. Non-void self-closing Vue elements are allowed.
- **Source/helpers:** Native uses a Program visitor and the parser's templateBody.errors. Preserve parser locations and messages, trimming a trailing period before formatting the report to avoid doubled punctuation. No new shared helper required; discuss extraction if one becomes useful.
- **Fix policy:** Report only; malformed source may admit multiple intended repairs, so do not guess.
- **Overlap:** Native duplicate-attribute parser errors overlap approved rule 031. Reconcile duplicate reporting at implementation while preserving coverage; approval does not authorize silently removing the parser-error behavior. Inspect other existing custom coverage before implementation.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; reconcile duplicate reporting during implementation.

**Native error-code defaults**

- `abrupt-closing-of-empty-comment`: `true`.
- `absence-of-digits-in-numeric-character-reference`: `true`.
- `cdata-in-html-content`: `true`.
- `character-reference-outside-unicode-range`: `true`.
- `control-character-in-input-stream`: `true`.
- `control-character-reference`: `true`.
- `eof-before-tag-name`: `true`.
- `eof-in-cdata`: `true`.
- `eof-in-comment`: `true`.
- `eof-in-tag`: `true`.
- `incorrectly-closed-comment`: `true`.
- `incorrectly-opened-comment`: `true`.
- `invalid-first-character-of-tag-name`: `true`.
- `missing-attribute-value`: `true`.
- `missing-end-tag-name`: `true`.
- `missing-semicolon-after-character-reference`: `true`.
- `missing-whitespace-between-attributes`: `true`.
- `nested-comment`: `true`.
- `noncharacter-character-reference`: `true`.
- `noncharacter-in-input-stream`: `true`.
- `null-character-reference`: `true`.
- `surrogate-character-reference`: `true`.
- `surrogate-in-input-stream`: `true`.
- `unexpected-character-in-attribute-name`: `true`.
- `unexpected-character-in-unquoted-attribute-value`: `true`.
- `unexpected-equals-sign-before-attribute-name`: `true`.
- `unexpected-null-character`: `true`.
- `unexpected-question-mark-instead-of-tag-name`: `true`.
- `unexpected-solidus-in-tag`: `true`.
- `unknown-named-character-reference`: `true`.
- `end-tag-with-attributes`: `true`.
- `duplicate-attribute`: `true`.
- `end-tag-with-trailing-solidus`: `true`.
- `non-void-html-element-start-tag-with-trailing-solidus`: `false`.
- `x-invalid-end-tag`: `true`.
- `x-invalid-namespace`: `true`.

**Before**
```vue
<div id="first"class="card"></div>
```

**After**
```vue
<div id="first" class="card"></div>
```

### 037. Require ref value access

- **Implementation status:** Written as [vue-scripts-require-ref-value-access-P1.js](rules/general/vue-scripts-require-ref-value-access-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Emitted ref arguments remain manual. Writes are fixed only for recognized mutable ref/shallowRef initializers; readonly or uncertain ownership stays manual.

- **Approval:** Explicitly approved with “go” following proposal 037. No user modifications.
- **Native source:** `vue/no-ref-as-operand`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-ref-as-operand.js`.
- **Custom filename:** `vue-scripts-require-ref-value-access-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue scripts across apps and shared packages. Normal Vue template auto-unwrapping is unaffected.
- **Behavior:** Require .value for recognized ref identifiers directly used in if/switch tests, unary/update/binary expressions, compound assignments, ternary tests, ordinary template-literal interpolations, and statically named property accesses other than value/effect. For plain assignment, check only the left side and require initializer-based ref recognition, not type information alone. For logical expressions, check only the left identifier when initializer tracking identifies a const declaration. Also inspect identifier arguments of recognized defineEmits/setup-context emit calls when the first argument is a statically known string event name.
- **Defaults/exceptions:** No options. Use native ref initializer/definition-chain tracking, with available ref type information for supported contexts. Do not require type-aware infrastructure merely to run initializer-based checks. Exclude tagged templates, unknown computed member names, .value and .effect, and ordinary intentional ref forwarding outside checked contexts. No blanket ban on ref/shallowRef/computed or all identifier uses. Do not claim arbitrary interprocedural detection.
- **Source/helpers:** Native uses extractRefObjectReferences from utils/ref-object-references.js, optional isRefObjectType, findVariable/getScope, defineScriptSetupVisitor, defineVueVisitor, and tracked emit/context references. Reuse existing custom binding helpers where suitable; discuss any shared-helper extraction before implementation.
- **Fix policy:** Native inserts .value after the identifier. Autofix clearly recognized value reads and safe writable-ref operations; readonly ref writes and intentional ref forwarding in emitted payloads require manual review. Preserve existing syntax and reference semantics; do not silently change event contracts.
- **Overlap:** Earlier work discussed a custom scalar-expression ref rule. Inspect actual current files and consolidate its coverage if present rather than duplicating it. Approval covers the full specified native contexts, not just arithmetic.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; reconcile existing coverage and safe-fix handling during implementation.

**Before**
```javascript
const count = ref(0)
count += 2
```

**After**
```javascript
const count = ref(0)
count.value += 2
```


### 039. Ban reserved instance member names

- **Implementation status:** Written as [vue-scripts-ban-reserved-instance-member-names-P1.js](rules/general/vue-scripts-ban-reserved-instance-member-names-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 039. No user modifications.
- **Native source:** `vue/no-reserved-keys`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-reserved-keys.js`.
- **Custom filename:** `vue-scripts-ban-reserved-instance-member-names-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue scripts across apps and shared packages. Recognized Options API groups and script-setup defineProps declarations.
- **Behavior/defaults:** Ban the native reserved instance names in props, computed, data, asyncData, methods, and setup groups; no additional reserved names or groups configured. Also ban every underscore-prefixed data/asyncData field. In script setup, inspect recognized prop names for reserved-name collisions.
- **Exceptions/boundaries:** Do not broadly ban underscore-prefixed script-setup variables, props, methods, or arbitrary object keys. The underscore restriction applies only to data/asyncData groups. Skip unresolved prop names. This is separate from VNode key/ref prop restrictions and the rejected component-name rule.
- **Source/helpers:** Native uses utils/vue-reserved.js, executeOnVue, iterateProperties, and defineScriptSetupVisitor/onDefinePropsEnter. Reuse fitting custom architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Rename members and update intended references manually, preserving component contracts.
- **Overlap:** Inspect existing custom coverage and consolidate equivalent behavior before implementation. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Reserved names from the installed source**

`$data`, `$props`, `$el`, `$options`, `$parent`, `$root`, `$children`, `$slots`, `$scopedSlots`, `$refs`, `$isServer`, `$attrs`, `$listeners`, `$watch`, `$set`, `$delete`, `$on`, `$once`, `$off`, `$emit`, `$mount`, `$forceUpdate`, `$nextTick`, `$destroy`.

**Before**
```javascript
export default {
  data() {
    return { $el: null, _count: 0 }
  },
}
```

**After**
```javascript
export default {
  data() {
    return { element: null, count: 0 }
  },
}
```

### 040. Ban reserved VNode prop names

- **Implementation status:** Written as [vue-props-ban-reserved-vnode-names-P1.js](rules/general/vue-props-ban-reserved-vnode-names-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 040. No user modifications.
- **Native source:** `vue/no-reserved-props`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-reserved-props.js`.
- **Custom filename:** `vue-props-ban-reserved-vnode-names-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Options API and script-setup prop declarations in Vue files across apps and shared packages, including supported runtime/type declarations.
- **Behavior/defaults:** Adopt Vue 3 defaults: reject declared prop names exactly key and ref. Use native prop extraction and skip unresolved names. Vue uses these names for VNode identity and references rather than normal component props.
- **Exceptions/boundaries:** Normal key/ref template attributes remain valid. Do not add the Vue 2 list (is, slot, slot-scope, slotScope, class, style), all onVnode lifecycle names, or broad case normalization. This rule does not ban those other names or impose prop declaration syntax.
- **Source/helpers:** Native uses defineScriptSetupVisitor/onDefinePropsEnter, executeOnVue, getComponentPropsFromOptions, and casing for diagnostics. Reuse fitting custom architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Report only. Rename the prop contract and update callers manually, retaining any separately intended Vue key/ref attributes.
- **Overlap:** Distinct from reserved instance-member names and rejected component-name restrictions. Inspect existing custom prop coverage before implementation and consolidate duplicate checks.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
defineProps({ key: String, ref: String })
```

**After**
```javascript
defineProps({ itemKey: String, elementRef: String })
```

### 042. Ban side effects in computed getters

- **Implementation status:** Written as [vue-scripts-ban-side-effects-in-computed-getters-P1.js](rules/general/vue-scripts-ban-side-effects-in-computed-getters-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 042. No user modifications.
- **Native source:** `vue/no-side-effects-in-computed-properties`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-side-effects-in-computed-properties.js`.
- **Custom filename:** `vue-scripts-ban-side-effects-in-computed-getters-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Options API computed getters and Vue computed() getters in Vue files across apps and shared packages, including object-form getters.
- **Behavior:** Report native-recognized state mutations in getter bodies. For Options API getters, detect mutations rooted in this or its recognized aliases, and native special cases for this.$set/Vue.set. For Composition API getters, detect member-rooted mutations of bindings defined in the surrounding recognized setup scope, outside the getter, using findMutating. Includes supported assignments, updates, and mutating array methods.
- **Defaults/exceptions:** No options. Setters and nested function bodies are excluded from the direct getter-scope check. Local objects created inside a getter may be mutated. Native Composition API analysis skips unresolved variables, multiple definitions, imports, implicit globals, and definitions outside recognized setup ranges; do not claim arbitrary external-state or helper purity analysis. It is not a general ban on function calls or all possible side effects.
- **Source/helpers:** Native uses ReferenceTracker/iterateReferencesTraceMap, getGetterBodyFromComputedFunction, getComputedProperties, findVariable/getScope, findMutating, isThis, and Vue/script-setup visitors with function-scope tracking. Reuse fitting architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer chooses copying, moving mutations to actions, or another appropriate redesign. Do not automatically clone arbitrary state; preserve array ordering and ownership requirements.
- **Overlap:** Distinct from approved asynchronous-computed rule 005. Mutation checks can overlap prop-mutation or deprecated set API checks; reconcile existing coverage without duplicate reports or lost behavior.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; reconcile existing coverage during implementation.

**Before**
```javascript
const reversed = computed(() => items.value.reverse())
```

**After**
```javascript
const reversed = computed(() => [...items.value].reverse())
```

The copied array prevents reverse() from mutating the source array; this example assumes items is a recognized setup-scope ref.

### 043. Ban keys on nonloop templates

- **Implementation status:** Written as [vue-templates-ban-keys-on-nonloop-templates-P1.js](rules/general/vue-templates-ban-keys-on-nonloop-templates-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 043. No user modifications.
- **Native source:** `vue/no-template-key`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-template-key.js`.
- **Custom filename:** `vue-templates-ban-keys-on-nonloop-templates-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; template elements visited within Vue templates across apps and shared packages.
- **Behavior:** Report a static key attribute or v-bind:key with static argument on a template element unless that same template has v-for. Match the installed implementation, including reporting keys on v-if/v-else-if/v-else templates without v-for.
- **Defaults/exceptions:** No options. A v-for on the template exempts it; a loop only on a descendant does not. Do not require a key on v-if branches, ban keys on ordinary rendered elements/components, or infer key from unresolved dynamic arguments/spreads. This is not an SFC top-level block-formatting rule.
- **Source/helpers:** Native uses defineTemplateBodyVisitor with VElement[name='template'], getAttribute, getDirective, and hasDirective. Reuse existing custom architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Moving/removing keys may change branch, fragment, or component identity. Developer must choose an appropriate rendered element or remove the key after reviewing intended identity; never blindly relocate to the first child.
- **Overlap:** Reconcile existing key/loop/conditional rules before implementation; preserve the explicit v-for exception. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<template :key="item.id">
  <div>{{ item.name }}</div>
</template>
```

**After**
```vue
<template>
  <div :key="item.id">{{ item.name }}</div>
</template>
```

### 044. Ban textarea interpolations

- **Implementation status:** Written as [vue-templates-ban-textarea-interpolations-P1.js](rules/general/vue-templates-ban-textarea-interpolations-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 044. No user modifications.
- **Native source:** `vue/no-textarea-mustache`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-textarea-mustache.js`.
- **Custom filename:** `vue-templates-ban-textarea-interpolations-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue templates across apps and shared packages.
- **Behavior:** Report mustache interpolation content beneath a native textarea. Native selector matches VExpressionContainer descendants of VElement[rawName='textarea'] and reports only containers whose immediate parent is a VElement. Interpolation does not establish the intended textarea value binding.
- **Defaults/exceptions:** No options. Directive/attribute expression containers are not element-content interpolation and remain allowed. Native rawName matching targets lowercase textarea, not arbitrary similarly named components. Static text is not banned by this rule.
- **Source/helpers:** Native uses defineTemplateBodyVisitor and the expression-container parent check. Reuse existing custom architecture; discuss any new shared-helper extraction before implementation.
- **Fix policy:** Report only. Choose :value for one-way binding or v-model for two-way editing. Do not automatically introduce a write-back binding, discard surrounding content, or overwrite an existing value/model binding.
- **Overlap:** Inspect existing template/content checks before implementation and consolidate equivalent reports. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; reconcile coverage at implementation time.

**Before**
```vue
<textarea>{{ message }}</textarea>
```

**After — one-way binding**
```vue
<textarea :value="message" />
```

Use v-model="message" instead only when edits should update writable message state.

### 045. Ban unused component registrations

- **Implementation status:** Written as [vue-scripts-ban-unused-component-registrations-P1.js](rules/general/vue-scripts-ban-unused-component-registrations-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 045. No user modifications.
- **Native source:** `vue/no-unused-components`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-unused-components.js`.
- **Custom filename:** `vue-scripts-ban-unused-component-registrations-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized local component registrations and SFC templates in Vue files across apps and shared packages.
- **Behavior:** Compare locally registered component names with template component-tag usage and recognized static/literal is bindings. Respect native PascalCase/camelCase/kebab-case matching; do not normalize names containing underscores as though equivalent. Static is values with vue: prefix count without that prefix.
- **Defaults/exceptions:** Adopt ignoreWhenBindingPresent=true: a nonliteral expression in recognized :is/v-is suppresses unused-registration reporting for the template. Literal bindings contribute their value to usage. Templates using src are exempt; no template means no template-exit report. Native HTML/SVG/MathML element names are not counted as local component usage. This does not replace general unused-import analysis in script setup or infer arbitrary runtime registration usage.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, executeOnVue/getRegisteredComponents, platform-element checks, casing helpers, and top-level template exit tracking. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Remove unused registrations manually. Remove imports only after checking other uses and module side effects; do not automatically delete import evaluation.
- **Overlap:** Reconcile existing component-registration and unused-binding checks before implementation. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<script>
import UserCard from './UserCard.vue'

export default { components: { UserCard } }
</script>

<template><p>Hello</p></template>
```

**After — assuming the import has no required side effects or other uses**
```vue
<script>
export default {}
</script>

<template><p>Hello</p></template>
```

### 046. Ban unused template-local bindings

- **Implementation status:** Written as [vue-templates-ban-unused-local-bindings-P1.js](rules/general/vue-templates-ban-unused-local-bindings-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 046. No user modifications.
- **Native source:** `vue/no-unused-vars`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-unused-vars.js`.
- **Custom filename:** `vue-templates-ban-unused-local-bindings-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-for and slot-scope bindings in Vue templates across apps and shared packages.
- **Behavior:** Group parser-provided element variables by directive kind and inspect their references. Report unused bindings, including unused destructured members. Count exact-name descendant component-tag usage as usage, following native handling.
- **Defaults/exceptions:** No ignorePattern configured; underscore-prefixed names are not automatically exempt. When a later positional variable has references, allow earlier unused non-destructured arguments needed to reach it. Do not exempt unused destructured members on that basis. Native component-tag usage exempts that variable but does not itself update the positional-reference flag. Script declarations/imports are outside this rule.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, VElement.variables, variable references, directive-kind grouping, destructuring ancestry, and descendant tag traversal. Fit existing custom architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Remove unused bindings manually while preserving argument positions, destructuring semantics, and expressions. Native underscore suggestions apply only with ignorePattern='^_', which is not adopted here.
- **Overlap:** Earlier custom coverage may have exempted underscore placeholders. This fresh approval adopts native defaults without that exemption. Inspect actual files and consolidate equivalent checks before implementation.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; reconcile current coverage at implementation time.

**Before**
```vue
<li v-for="(item, index) in items" :key="item.id">
  {{ item.name }}
</li>
```

**After**
```vue
<li v-for="item in items" :key="item.id">
  {{ item.name }}
</li>
```

### 047. Ban calling nonfunction computed properties

- **Implementation status:** Written as [vue-scripts-ban-calling-nonfunction-computed-properties-P1.js](rules/general/vue-scripts-ban-calling-nonfunction-computed-properties-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 047. No user modifications.
- **Native source:** `vue/no-use-computed-property-like-method`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-use-computed-property-like-method.js`.
- **Custom filename:** `vue-scripts-ban-calling-nonfunction-computed-properties-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Options API computed properties in Vue scripts and templates across apps and shared packages.
- **Behavior:** Report calls of computed properties whose inferred value cannot be a function. Inspect this/recognized instance-alias member calls in component scripts and unresolved direct identifier calls in the associated template. Use the native conservative analysis of getter returns, relevant data/prop/method information, and supported expression resolution to distinguish values from function-valued computed results.
- **Defaults/exceptions:** No options. Allow computed getters that may return functions, and uncertain results rather than asserting they are non-callable. Respect template-local bindings. Do not generalize to script-setup computed() refs, all method calls, or arbitrary JavaScript non-callable values; this is Options API computed-member analysis.
- **Source/helpers:** Native uses defineVueVisitor, defineTemplateBodyVisitor, ComponentStack return/call tracking, expression resolution, isThis, static property names, variable references, and conservative function-return analysis. Read the complete implementation before coding; reuse fitting architecture and discuss new shared-helper extraction first.
- **Fix policy:** Report only. Access a value without invoking it where intended; do not automatically discard arguments or their side effects, or change intentionally function-valued contracts.
- **Overlap:** Distinct from ref .value access and computed-getter purity checks. Inspect existing coverage before implementation and consolidate equivalent checks.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Component declaration for both examples**
```javascript
export default {
  computed: {
    total() { return 2 },
  },
}
```

**Before**
```vue
<span>{{ total() }}</span>
```

**After**
```vue
<span>{{ total }}</span>
```

### 048. Ban v-if with v-for

- **Implementation status:** Written as [vue-templates-ban-v-if-with-v-for-P1.js](rules/general/vue-templates-ban-v-if-with-v-for-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 048. No user modifications.
- **Native source:** `vue/no-use-v-if-with-v-for`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-use-v-if-with-v-for.js`.
- **Custom filename:** `vue-templates-ban-v-if-with-v-for-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template elements, including components/templates, across apps and shared packages.
- **Behavior/defaults:** Report v-if when the same element also carries v-for. Adopt allowUsingIterationVar=false. When the condition references a loop variable, recommend iterating over a computed filtered collection; otherwise recommend moving the whole-list condition to a wrapper.
- **Exceptions/boundaries:** No iteration-variable exemption. A condition on a separate ancestor/descendant does not violate this rule. It does not independently ban v-else/v-else-if or require computed values for every loop. Preserve intended filtering, key identity, and loop alias semantics when restructuring.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, hasDirective, v-if expression references, element.variables and VForExpression traversal to distinguish item conditions from whole-list conditions. Fit existing custom architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Creating computed declarations or changing template structure requires developer intent; do not automatically move conditions or discard iteration bindings.
- **Overlap:** Reconcile existing directive/loop checks before implementation and consolidate equivalent coverage. No existing implementation selected during review.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<li v-for="item in items" v-if="item.active" :key="item.id">
  {{ item.name }}
</li>
```

**After — assuming items is a ref**
```javascript
const activeItems = computed(() => items.value.filter(item => item.active))
```
```vue
<li v-for="item in activeItems" :key="item.id">
  {{ item.name }}
</li>
```

Import computed from Vue where required; adapt the collection access to the actual owned state declaration.

### 049. Ban useless fragment attributes

- **Implementation status:** Written as [vue-templates-ban-useless-fragment-attributes-P1.js](rules/general/vue-templates-ban-useless-fragment-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 049. No user modifications.
- **Native source:** `vue/no-useless-template-attributes`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-useless-template-attributes.js`.
- **Custom filename:** `vue-templates-ban-useless-fragment-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; nested template elements whose parent is a VElement in Vue files across apps and shared packages. Top-level SFC blocks are excluded.
- **Behavior:** When a template has structural/slot syntax, report its other ineffective attributes/directives. Recognized fragment markers are v-if, v-else, v-else-if, v-for, v-slot, parser scope/slot-scope directives, and static slot or v-bind:slot. Report ordinary class/style/id attributes, event handlers, unrelated directives, dynamic binds, and spreads on those fragments unless covered by an explicit exemption.
- **Defaults/exceptions:** No options. Retain the structural/slot marker attributes and static key/v-bind:key. Plain templates without any recognized fragment marker are outside this rule. Keeping deprecated slot syntax exempt here does not undo its separately approved ban. The key exemption is specific to this check and does not override rule 043's restrictions.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, a nested-template start-tag selector, fragment-marker detection, and static attribute/bind name extraction. Fit existing custom architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Move meaningful attributes/directives to an appropriate rendered element or remove them manually. Do not blindly move to the first child, merge handlers/classes, or change scope and behavior.
- **Overlap:** Reconcile key, deprecated-slot, and other template checks before implementation, preserving all approved boundaries without duplicate equivalent reports.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<template v-if="visible" class="panel">
  <div>Content</div>
</template>
```

**After**
```vue
<template v-if="visible">
  <div class="panel">Content</div>
</template>
```

### 050. Require loop template keys on their owner

- **Implementation status:** Written as [vue-templates-require-loop-template-keys-on-owner-P1.js](rules/general/vue-templates-require-loop-template-keys-on-owner-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 050. No user modifications.
- **Native source:** `vue/no-v-for-template-key-on-child`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-v-for-template-key-on-child.js`.
- **Custom filename:** `vue-templates-require-loop-template-keys-on-owner-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; template v-for elements in Vue files across apps and shared packages.
- **Behavior:** If a template carrying v-for lacks a bound key referencing its loop variable, inspect direct child elements. Report each child's bound key that references the template's loop variable, recommending placement on the owning template.
- **Defaults/exceptions:** No options. If the template already has a bound loop-variable-based key, native skips child reporting entirely. Exempt children with v-if, v-else-if, v-else, or v-for. Ignore non-element children, deeper descendants, static key attributes, and keys without matching loop-variable references. Native matches key-expression reference names against parent template variables of kind v-for. This does not require a key on every loop or ban all child keys.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, getDirective, hasDirective, isVElement, template children, attribute references, and v-for variables. Reuse fitting architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Report only. Moving a key may change fragment identity; multiple child keys or an existing template key need judgment. Preserve expression scope and identity intent; do not blindly move/remove keys.
- **Overlap:** Coordinate with approved rule 043, whose v-for exception permits template keys, and other loop/key checks. Inspect current coverage and consolidate equivalent reports.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<template v-for="item in items">
  <div :key="item.id">{{ item.name }}</div>
</template>
```

**After**
```vue
<template v-for="item in items" :key="item.id">
  <div>{{ item.name }}</div>
</template>
```


### 051a. Ban v-text on components

- **Implementation status:** Written as [vue-templates-ban-v-text-on-components-P1.js](rules/general/vue-templates-ban-v-text-on-components-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Owns only v-text on components; native elements remain outside this ban.

- **Approval:** User approved 051a and explicitly clarified: “from components only. not blanket”. This correction supersedes the prior blanket interpretation. Item 051b subsequently approved separately.
- **Native source:** `vue/no-v-text-v-html-on-component`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-v-text-v-html-on-component.js`.
- **Custom filename:** `vue-templates-ban-v-text-on-components-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; custom components in Vue templates across apps and shared packages.
- **Behavior/defaults:** Report v-text on elements recognized as custom components by the native isCustomComponent helper. Adopt allow=[] and ignoreElementNamespaces=false. Use the component's supported slot or prop API instead of replacing its internal content.
- **Exceptions:** Native elements remain allowed to use v-text. This rule does not ban v-html, which is covered by separate approved rule 051b. Preserve native namespace/component classification.
- **User modifications:** Split the native rule into separate v-text and v-html rules. Explicitly retain component-only scope; no blanket ban.
- **Source/helpers:** Native defineTemplateBodyVisitor, v-text directive selector, and isCustomComponent. Reuse fitting architecture; discuss shared-helper extractions before implementation.
- **Fix policy:** Report only. Component slot/prop contracts and existing children require review; do not blindly add a slot or delete content.
- **Overlap:** Coordinate with approved rule 006 for overwritten child content and inspect existing component/directive checks before implementation. Consolidate equivalent reports.
- **Unresolved questions:** None about 051a. Rule 051b approved separately. No code until the entire review is complete.

**Before**
```vue
<Card v-text="message" />
```

**After — assuming a default slot**
```vue
<Card>{{ message }}</Card>
```

**Allowed native element**
```vue
<p v-text="message" />
```

### 051b. Ban v-html on components

- **Implementation status:** Written as [vue-templates-ban-v-html-on-components-P1.js](rules/general/vue-templates-ban-v-html-on-components-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Owns only v-html on components; native elements remain outside this ban.

- **Approval:** Explicitly approved by “ok, only ban on components. and move on”. Both split rules 051a/051b apply only to custom components; source item 051 is complete.
- **Native source:** `vue/no-v-text-v-html-on-component`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-v-text-v-html-on-component.js`.
- **Custom filename:** `vue-templates-ban-v-html-on-components-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; custom components in Vue templates across apps and shared packages.
- **Behavior/defaults:** Report v-html on elements recognized by the native isCustomComponent helper. Adopt allow=[] and ignoreElementNamespaces=false. Prevent directive-based replacement of component-owned content; use supported slots or props instead.
- **Exceptions/boundaries:** Native elements remain allowed to use v-html. This does not ban all HTML rendering or implement sanitization. Preserve native namespace/component classification. v-text is handled separately by approved rule 051a.
- **User modifications:** Split native rule into two files. User explicitly requires component-only scope for both; do not introduce a blanket directive ban.
- **Source/helpers:** Native defineTemplateBodyVisitor, v-html directive selector, and isCustomComponent. Reuse fitting architecture; discuss shared-helper extractions before implementing.
- **Fix policy:** Report only. Verify component slot/prop support and intended HTML handling; do not automatically add wrappers, change rendering, or discard children.
- **Overlap:** Coordinate with approved overwritten-child-content rule 006 and inspect existing directive checks before implementation. Consolidate equivalent reports without dropping approved behavior.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required. No rule code until all 118 source items have decisions.

**Before**
```vue
<Card v-html="markup" />
```

**After — assuming a default slot**
```vue
<Card>
  <div v-html="markup" />
</Card>
```

The example preserves HTML rendering within a slot. Native-element v-html remains allowed; HTML trust/sanitization is outside this rule.

### 052. Require watcher registration before await

- **Implementation status:** Written as [vue-scripts-require-watcher-registration-before-await-P2.js](rules/general/vue-scripts-require-watcher-registration-before-await-P2.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 052. No user modifications.
- **Native source:** `vue/no-watch-after-await`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-watch-after-await.js`.
- **Custom filename:** `vue-scripts-require-watcher-registration-before-await-P2.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P2; recognized ordinary component setup functions in Vue files across apps and shared packages. Not a blanket top-level script-setup await restriction.
- **Behavior:** Report recognized Vue watch/watchEffect calls after an AwaitExpression in the same setup function scope when their stop handle is discarded. Follow native reference tracking rather than matching arbitrary function names.
- **Defaults/exceptions:** No options. Exempt calls whose parent is a VariableDeclarator, AssignmentExpression, CallExpression, Property, or ArrayExpression; traverse ChainExpression wrappers for this test. This is a syntactic possible-handle-use exemption, not proof of cleanup. Native does not exempt ReturnStatement solely for returning the handle. Nested functions have separate scope tracking; their awaits do not mark enclosing setup as suspended. Do not broaden to other watch variants or claim path-sensitive async analysis.
- **Source/helpers:** Native uses ReferenceTracker, iterateReferencesTraceMap, getScope, defineVueVisitor, inRange, function-scope tracking, and isMaybeUsedStopHandle. Fit existing custom architecture; discuss new shared-helper extraction before implementing.
- **Fix policy:** Report only. Move registration and any dependencies manually, or deliberately retain and clean up a stop handle. Do not reorder initialization or invent cleanup automatically.
- **Overlap:** Coordinate with approved lifecycle/expose timing checks and inspect current custom coverage. Consolidate equivalent logic only after discussing shared-helper extraction; preserve each rule's different exemptions.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
import { watch } from 'vue'
export default {
  async setup() {
    await loadData()
    watch(source, handleChange)
  },
}
```

**After**
```javascript
import { watch } from 'vue'
export default {
  async setup() {
    watch(source, handleChange)
    await loadData()
  },
}
```

### 053. Require public Vue imports

- **Implementation status:** Written as [vue-scripts-require-public-vue-imports-P1.js](rules/general/vue-scripts-require-public-vue-imports-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Only named import/export declarations receive module-path fixes; namespace and side-effect-only declarations remain manual.

- **Approval:** Explicitly approved with “go” following proposal 053. No user modifications.
- **Native source:** `vue/prefer-import-from-vue`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/prefer-import-from-vue.js`.
- **Custom filename:** `vue-scripts-require-public-vue-imports-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; import and re-export declarations in Vue scripts across apps and shared packages.
- **Behavior/defaults:** Prefer vue for APIs publicly exported by Vue 3 when sourced from exactly @vue/runtime-dom, @vue/runtime-core, @vue/reactivity, or @vue/shared. Use installed utils/vue3-export-names.js as the native public-export knowledge source. No options. Inspect static imports, named re-exports, and export-all declarations; do not infer dynamic imports or require calls.
- **Exceptions/boundaries:** Named-only declarations whose names are all internal-only remain unreported. Mixed public/internal named declarations report but cannot be wholesale rewritten. Namespace/default/side-effect imports and export-all follow native reporting; namespace and export-all forms are not safely interchangeable wholesale. Native exempts side-effect imports in .d.ts, though the approved custom scope is Vue files. Preserve imported/local aliases and type modifiers.
- **Source/helpers:** Native TARGET_AT_VUE_MODULES and vue3-export-names list determine targeting and fixability. Reuse fitting architecture and the installed export knowledge; do not invent public equivalents for internal-only APIs. Discuss new shared-helper extraction first.
- **Fix policy:** Replace only the module-source string when every binding is known publicly available and changing source is safe. Preserve quotes and aliases. Mixed bindings require manual splitting; namespace/export-all cases require manual review. Native offers a side-effect import source replacement, but retain manual handling if evaluating a different module could change behavior.
- **Overlap:** Inspect current import-source checks before implementation and consolidate equivalent behavior. This approval does not enable native presets or change package dependencies.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; coverage and conservative fix handling remain implementation work.

**Before**
```javascript
import { ref, computed } from '@vue/reactivity'
```

**After**
```javascript
import { ref, computed } from 'vue'
```

### 054. Require component is targets

- **Implementation status:** Written as [vue-templates-require-component-is-targets-P1.js](rules/general/vue-templates-require-component-is-targets-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 054. No user modifications.
- **Native source:** `vue/require-component-is`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-component-is.js`.
- **Custom filename:** `vue-templates-require-component-is-targets-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; component placeholder elements in Vue templates across apps and shared packages.
- **Behavior/defaults:** Require a v-bind:is directive (including :is shorthand) on VElement nodes named component. No options. Adopt actual installed native behavior: plain static is="..." does not satisfy the rule.
- **Exceptions/boundaries:** This is a presence check, not proof of a valid expression, registered component, or non-null runtime value. Other elements are not required to have is. Argumentless v-bind spreads and unresolved dynamic arguments do not establish the explicit static is argument. Do not invent a component selection.
- **Source/helpers:** Native uses defineTemplateBodyVisitor and hasDirective(node, 'bind', 'is'). Reuse existing architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer must choose the intended component target or replace the placeholder with a direct component tag.
- **Overlap:** Coordinate with binding-validity and deprecated native-element is rules without changing their distinct scopes. Inspect current custom coverage before implementation.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<component />
```

**After**
```vue
<component :is="currentView" />
```

### 055. Require runtime prop type constructors

- **Implementation status:** Written as [vue-props-require-runtime-type-constructors-P1.js](rules/general/vue-props-require-runtime-type-constructors-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Constructor replacement requires a known unshadowed global constructor.

- **Approval:** Explicitly approved with “go” following proposal 055. No user modifications.
- **Native source:** `vue/require-prop-type-constructor`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-prop-type-constructor.js`.
- **Custom filename:** `vue-props-require-runtime-type-constructors-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized runtime props in script-setup defineProps and Options API component declarations across app/shared-package Vue files.
- **Behavior/defaults:** Reject native forbidden AST forms (Literal except null, TemplateLiteral, BinaryExpression, UpdateExpression) when used as a direct runtime prop type or as the type field of a prop options object. Inspect nonempty elements of constructor arrays with the same checks. No options.
- **Exceptions/boundaries:** Allow null, identifiers, and other expressions not rejected by native syntax checks; this is not proof that every accepted expression resolves to a constructor. Skip unresolved prop names and non-runtime/type-only declarations. Do not mandate runtime props instead of TypeScript declarations or require a type field on every prop.
- **Source/helpers:** Native uses defineScriptSetupVisitor/onDefinePropsEnter, executeOnVueComponent, getComponentPropsFromOptions, findProperty, and string-literal extraction. Fit existing custom architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Native strips quotes from nonempty string-valued literal/template forms. Custom autofix must be conservative: fix only known safe constructor references such as an unshadowed String, preserving valid syntax and binding intent. Unknown text, arbitrary expressions, shadowed constructors, binary/update expressions, or uncertain custom constructors remain manual. Never turn arbitrary string content into executable code blindly.
- **Overlap:** Reconcile runtime-prop restrictions and other prop-validity checks before implementation. Do not change approved type-based declaration conventions; inspect existing coverage and consolidate duplicates.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; coverage and safe-constructor fix handling remain implementation work.

**Before**
```javascript
defineProps({ label: { type: 'String' } })
```

**After**
```javascript
defineProps({ label: { type: String } })
```

### 056. Require render function returns

- **Implementation status:** Written as [vue-scripts-require-render-function-returns-P1.js](rules/general/vue-scripts-require-render-function-returns-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 056. This is JavaScript render-function behavior, not a JSX-specific rule.
- **Native source:** `vue/require-render-return`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-render-return.js`.
- **Custom filename:** `vue-scripts-require-render-function-returns-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; native-recognized component render functions in Vue files across apps and shared packages.
- **Behavior/defaults:** Require a return value on reachable normal completion paths, rejecting fallthrough and bare return as determined by the native executeOnFunctionsWithoutReturn helper with treatUndefinedAsUnspecified=true. No options. Track recognized render functions through onRenderFunctionEnter; report their property key.
- **Exceptions/boundaries:** Expression-bodied arrows return implicitly. This checks return presence, not VNode validity, and does not require a render function or SFC template. Do not apply to unrelated functions named render, arbitrary callbacks, or all setup functions. Preserve the native helper's control-flow treatment of throwing/non-completing paths and nested functions.
- **Source/helpers:** Native uses defineVueVisitor/onRenderFunctionEnter, compositingVisitors, and executeOnFunctionsWithoutReturn. Read helper behavior before implementation; reuse fitting architecture and discuss new shared-helper extraction first.
- **Fix policy:** Report only. Developer must choose the intended result; do not insert return before an arbitrary expression or alter reachable behavior automatically.
- **Overlap:** Inspect existing return-path checks and component rules before implementation and consolidate equivalent reports.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
import { h } from 'vue'
export default {
  render() {
    h('div', 'Hello')
  },
}
```

**After**
```javascript
import { h } from 'vue'
export default {
  render() {
    return h('div', 'Hello')
  },
}
```

### 057. Require slot function invocation

- **Implementation status:** Written as [vue-scripts-require-slot-function-invocation-P1.js](rules/general/vue-scripts-require-slot-function-invocation-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 057. No user modifications.
- **Native source:** `vue/require-slots-as-functions`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-slots-as-functions.js`.
- **Custom filename:** `vue-scripts-require-slot-function-invocation-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized component-instance $slots member accesses in Vue scripts across apps and shared packages.
- **Behavior:** Report slot entries used in native-detected value/array contexts rather than invoked to obtain VNodes. Native identifies this.$slots.<name> through isThis/static $slots resolution, unwraps chain expressions, and follows identifier aliases through variable declarations and assignments. Report uses under MemberExpression, SpreadElement, ArrayExpression, and applicable VariableDeclarator contexts.
- **Defaults/exceptions:** No options. Allow direct function calls, existence checks, and function references outside native-reported contexts. Identifier assignment alone is not a violation; inspect its subsequent reads. Native does not report a simple ReturnStatement reference or arbitrary call arguments merely because they contain a slot. Do not claim coverage of useSlots(), setup-context slots, all function forwarding, or arbitrary template expressions. Exclude private identifiers as native does.
- **Source/helpers:** Native uses defineVueVisitor, skipChainExpression, getStaticPropertyName, isThis, findVariable/getScope, and recursive alias-reference analysis. Fit existing custom architecture and avoid alias-cycle recursion; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Preserve slot props, optional-slot handling, and render timing. Do not blindly invoke every referenced slot or change intentional function forwarding.
- **Overlap:** Coordinate with approved deprecated $scopedSlots replacement rule 012; the replacement and invocation constraints have distinct purposes. Inspect current custom coverage before implementation.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
const count = this.$slots.default.length
```

**After — when the slot exists**
```javascript
const count = this.$slots.default().length
```

Preserve any required slot arguments; guard or optionally invoke absent slots according to the component contract.

### 058. Require transition triggers

- **Implementation status:** Written as [vue-templates-require-transition-triggers-P1.js](rules/general/vue-templates-require-transition-triggers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 058. No user modifications.
- **Native source:** `vue/require-toggle-inside-transition`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-toggle-inside-transition.js`.
- **Custom filename:** `vue-templates-require-transition-triggers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; transition elements in Vue templates across apps and shared packages.
- **Behavior/defaults:** Inspect only the first direct VElement child of a transition. For non-component children other than slot outlets, require v-if, v-show, or v-bind:key unless the parent transition has an accepted appear attribute/binding. No additionalDirectives configured.
- **Exceptions/boundaries:** Native isCustomComponent children and slot outlets are exempt. Any static appear attribute satisfies native presence checking. Bound appear is accepted unless its expression is a literal false; this is not proof of runtime truthiness. Static key alone is not a trigger under this check. Do not validate later children, enforce a single child, require animation classes, or invent a condition.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, direct-child selector and first-element check, isCustomComponent, hasAttribute, hasDirective, and getDirective for appear. Reuse fitting architecture; discuss new shared-helper extraction before implementing.
- **Fix policy:** Report only. Developer chooses a visibility/identity trigger or intentional initial appearance. Do not add arbitrary v-if expressions or change rendering automatically.
- **Overlap:** Coordinate with transition structure, key, and directive-validity rules. Inspect existing custom coverage before implementation and consolidate equivalent reports.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<Transition>
  <div>Panel</div>
</Transition>
```

**After**
```vue
<Transition>
  <div v-if="visible">Panel</div>
</Transition>
```

### 059. Require loop keys

- **Implementation status:** Written as [vue-templates-require-loop-keys-P1.js](rules/general/vue-templates-require-loop-keys-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 059. No user modifications.
- **Native source:** `vue/require-v-for-key`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-v-for-key.js`.
- **Custom filename:** `vue-templates-require-loop-keys-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-for elements in Vue templates across apps and shared packages.
- **Behavior/defaults:** Starting at each element carrying v-for, accept an explicit v-bind:key (including :key). If absent on a template or slot element, recursively inspect its VElement children. Otherwise report missing keys on non-custom-component elements. No options.
- **Exceptions/boundaries:** Custom components are skipped by this native rule and covered separately by valid-v-for. Empty template/slot wrappers have no child reports. Static key does not satisfy the bound-key requirement. No proof of key expression validity, uniqueness, loop-variable use, or stable identity; no blanket ban on index keys. This rule alone does not require the key on the template owner.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, hasDirective, isCustomComponent, and recursive checkKey over template/slot children. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Developer must select a meaningful identity expression; do not invent IDs or blindly use an index.
- **Overlap:** Coordinate with approved rule 050 for loop-template key ownership and future valid-v-for coverage for components. Inspect existing checks and consolidate equivalent reports without changing these boundaries.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<li v-for="item in items">{{ item.name }}</li>
```

**After**
```vue
<li v-for="item in items" :key="item.id">{{ item.name }}</li>
```

### 060. Require type-compatible prop defaults

- **Implementation status:** Written as [vue-props-require-type-compatible-defaults-P1.js](rules/general/vue-props-require-type-compatible-defaults-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 060. No user modifications.
- **Native source:** `vue/require-valid-default-prop`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-valid-default-prop.js`.
- **Custom filename:** `vue-props-require-type-compatible-defaults-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Options API/runtime props, script-setup defineProps defaults from withDefaults or destructuring, and supported defineModel defaults across app/shared-package Vue files.
- **Behavior/defaults:** Check statically identifiable default values and factory return types against recognized String, Number, Boolean, Function, Object, Array, Symbol, and BigInt prop types. No options. Recognize supported constructor arrays and inferred TypeScript runtime types; this is not full type checking. In default properties/withDefaults, array/object values require factories. Validate known factory return types against the declared native types.
- **Exceptions/boundaries:** Function-typed props accept function defaults as values, without interpreting them as factories. Destructuring assignment defaults accept direct matching array/object values; do not require factories there, and reject function defaults for non-function types. Unknown values, null, unsupported custom types, and missing defaults are not automatically errors. Block factory returns are scoped separately from nested functions; no blanket complete-return-path validation. Native recognizes noncomputed identifier type/default keys in runtime option objects; preserve source-recognition limits.
- **Source/helpers:** Native uses getComponentPropsFromOptions, defineScriptSetupVisitor, getWithDefaultsPropExpressions, getDefaultPropExpressionsForPropsDestructure, defineModel hooks, inferRuntimeType, and local value/return inference. Reuse fitting architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer chooses a correct default and factory semantics; do not silently coerce values, wrap all defaults, or change contracts.
- **Overlap:** Coordinate with approved runtime constructor rule 055 and future default/return requirements. Inspect current coverage and consolidate duplicate checks without forcing runtime prop syntax.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
defineProps({
  items: { type: Array, default: [] },
  count: { type: Number, default: '0' },
})
```

**After**
```javascript
defineProps({
  items: { type: Array, default: () => [] },
  count: { type: Number, default: 0 },
})
```

### 061. Require computed getter return values

- **Implementation status:** Written as [vue-scripts-require-computed-getter-return-values-P1.js](rules/general/vue-scripts-require-computed-getter-return-values-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 061. No user modifications.
- **Native source:** `vue/return-in-computed-property`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/return-in-computed-property.js`.
- **Custom filename:** `vue-scripts-require-computed-getter-return-values-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Options API computed getters and Composition API computed() getters, including getter objects, in Vue files across apps and shared packages.
- **Behavior/defaults:** Require return expressions on reachable normal completion paths using native executeOnFunctionsWithoutReturn semantics. Adopt treatUndefinedAsUnspecified=true: report bare return and reachable fallthrough. Track actual Vue computed calls via reference tracking.
- **Exceptions/boundaries:** Expression-bodied arrows return implicitly. Setters and unrelated functions are outside scope. The rule checks return presence, not semantic value types; do not conflate an explicit return expression with a bare return. Preserve native control-flow treatment of throwing/non-completing paths and nested functions.
- **Source/helpers:** Native uses ReferenceTracker, iterateReferencesTraceMap, getGetterBodyFromComputedFunction, getComputedProperties, defineVueVisitor, and executeOnFunctionsWithoutReturn. Reuse fitting architecture; discuss new shared-helper extraction first.
- **Fix policy:** Report only. Developer chooses the intended value; do not insert return before arbitrary expressions or change control flow automatically.
- **Overlap:** Distinct from approved async and side-effect computed checks. Reconcile return-analysis coverage with rule 056 without merging scopes or losing behavior; inspect existing implementations before coding.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
const title = computed(() => {
  state.title.trim()
})
```

**After**
```javascript
const title = computed(() => {
  return state.title.trim()
})
```

### 062. Require emits validator return values

- **Implementation status:** Written as [vue-scripts-require-emits-validator-return-values-P1.js](rules/general/vue-scripts-require-emits-validator-return-values-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 062. No user modifications.
- **Native source:** `vue/return-in-emits-validator`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/return-in-emits-validator.js`.
- **Custom filename:** `vue-scripts-require-emits-validator-return-values-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized runtime emits validator functions in Options API and script-setup defineEmits across app/shared-package Vue files.
- **Behavior/defaults:** Require at least one returned expression not syntactically known to be falsy. Report validators with no returned expression and validators returning only known-falsy expressions. Count expression-bodied arrows as returns. Native falsy detection covers falsy literals, BigInt zero, and identifiers spelled undefined or NaN. No options.
- **Exceptions/boundaries:** This is function-local syntax analysis, not reachable-path or Boolean-type proof. Nested function returns do not count for the validator. Unknown expressions count as potentially truthy; a function with one potentially truthy return may still fall through on another path without a report. Null/nonfunction emit entries and type-only contracts are not validators and are unaffected. Do not require runtime validation for every event.
- **Source/helpers:** Native uses defineScriptSetupVisitor/onDefineEmitsEnter, defineVueVisitor/getComponentEmitsFromOptions, a function stack, and isFalsy. Fit existing architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Developer chooses the intended validation result; do not insert true or convert arbitrary expressions automatically.
- **Overlap:** Unlike computed/render return-path checks, this rule tests possible truthy returns. Preserve that distinction when reconciling existing coverage; do not replace it with an all-path return checker silently.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
defineEmits({
  save(payload) {
    typeof payload === 'string'
  },
})
```

**After**
```javascript
defineEmits({
  save(payload) {
    return typeof payload === 'string'
  },
})
```

### Additional rule A001. Require click modifiers

- **Implementation status:** Written as [vue-click-handlers-require-modifiers-P1.js](rules/general/vue-click-handlers-require-modifiers-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following the separate click-modifier proposal. This is an addition to the 118 native-source items; it does not itself approve source item 063.
- **Origin:** User-requested extension, not native vue/use-v-on-exact behavior. Native reference for modifier parsing: eslint-plugin-vue 10.12.0, `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/use-v-on-exact.js`.
- **Custom filename:** `vue-click-handlers-require-modifiers-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; native elements and custom components in all Vue templates across apps and shared packages.
- **Behavior:** Report every statically named click listener with zero modifiers, including @click and v-on:click. Require at least one modifier; do not force exact specifically. Applies regardless of whether a handler expression exists. Valid modifiers such as exact, stop, prevent, once, or appropriate system-key modifiers satisfy this presence requirement.
- **Boundaries:** Other event names are unaffected. Dynamic event arguments and object-form v-on maps are outside this statically named click check. Modifier validity and combinations belong to directive-validity checks: an invalid modifier must not become an endorsed workaround. Component modifiers must be appropriate to the emitted payload; this rule does not prove that a custom event carries a DOM Event. Do not require deprecated native modifiers or blanket exact semantics.
- **Source/helpers:** Use Vue template parser directive attributes, static click argument names, and key.modifiers. Existing `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/vue-click-handlers-require-single-method-P1.js` restricts handler expressions, not modifiers; retain its independent behavior. Reuse fitting architecture; discuss any shared-helper extraction before implementation.
- **Fix policy:** Report only. exact changes system-key handling, stop changes propagation, prevent changes default behavior, and other modifiers have their own semantics. Do not choose or insert a modifier automatically.
- **Overlap:** Source item 063 addresses overlapping system-key listeners and was subsequently approved separately. This rule bans bare click even without overlapping listeners and includes components. Reconcile diagnostics while preserving both scopes if 063 is approved.
- **Unresolved questions:** None about approved behavior. Defer implementation until the entire 118-item review is complete; no tests/checks.

**Before**
```vue
<button @click="select">Select</button>
```

**After — intentionally excluding system-key clicks**
```vue
<button @click.exact="select">Select</button>
```

**Also allowed — intentionally stopping propagation**
```vue
<button @click.stop="select">Select</button>
```

### 063. Require exact for overlapping event listeners

- **Implementation status:** Written as [vue-templates-require-exact-for-overlapping-event-listeners-P1.js](rules/general/vue-templates-require-exact-for-overlapping-event-listeners-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following the renewed proposal 063 after separate addition A001 was approved.
- **Native source:** `vue/use-v-on-exact`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/use-v-on-exact.js`.
- **Custom filename:** `vue-templates-require-exact-for-overlapping-event-listeners-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template event listeners across apps and shared packages, with native component exceptions below.
- **Behavior:** Group v-on directives on each element by event argument source text. When a group contains ctrl/shift/alt/meta modifiers, report less-specific listeners lacking exact where native modifier comparison identifies overlapping system-key combinations. Distinguish key modifiers from global modifiers (stop, prevent, capture, self, once, passive, native). Preserve native key-combination comparison; differing nonempty key-modifier sets are not treated as equivalent.
- **Defaults/exceptions:** No options. Already-exact listeners are not reported. Native custom-component listeners are ignored unless marked native; this exception does not authorize deprecated native usage. Preserve native exemption for global-only keyboard stop listeners without handlers when compared with an exact listener. Do not require exact on every click, every modified event, or events without overlapping combinations.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, getDirectives, isCustomComponent, event grouping, and modifier comparison. Read installed hasConflictedModifiers/findConflictedEvents to preserve exact boundaries. Fit custom architecture; discuss any shared-helper extraction first.
- **Fix policy:** Report only. Adding exact changes accepted system-key combinations, so developer must confirm intended behavior; no automatic modifier insertion.
- **Overlap:** Approved addition A001 requires some modifier on every statically named click listener, including components. A stop/prevent modifier does not prevent system-key overlap, so this separate rule remains necessary. Reconcile duplicate messages and existing listener checks without weakening either approved scope.
- **User extensions:** None to native overlap behavior. Separate click-modifier requirement is independently specified in A001.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before — Ctrl-click triggers both handlers**
```vue
<button @click.stop="select" @click.ctrl="toggleSelection" />
```

**After**
```vue
<button @click.stop.exact="select" @click.ctrl="toggleSelection" />
```

### 064. Require valid attribute names

- **Implementation status:** Written as [vue-templates-require-valid-attribute-names-P1.js](rules/general/vue-templates-require-valid-attribute-names-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 064. No user modifications.
- **Native source:** `vue/valid-attribute-name`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-attribute-name.js`.
- **Custom filename:** `vue-templates-require-valid-attribute-names-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; non-custom-component elements in Vue templates across apps and shared packages.
- **Behavior/defaults:** Validate static attribute names and static VIdentifier arguments of v-bind using the installed xml-name-validator name function, matching native XML name syntax. No options.
- **Exceptions/boundaries:** Skip custom components using native isCustomComponent classification. Dynamic arguments, argumentless binding maps, and other directive arguments are outside this check. This does not determine whether a syntactically valid attribute is supported or useful on a particular element. Do not replace the native Unicode-aware name grammar with an ASCII-only approximation.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, isCustomComponent, and installed xml-name-validator. Reuse suitable architecture/dependencies; discuss any shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer chooses the intended attribute name; do not guess a rename or discard values.
- **Overlap:** Coordinate with parser-error and attribute-validity checks. Inspect existing custom coverage and consolidate equivalent reports without weakening diagnostics.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div 0id="panel" />
```

**After**
```vue
<div id="panel" />
```

### 065. Require valid defineEmits

- **Implementation status:** Written as [vue-scripts-require-valid-define-emits-P1.js](rules/general/vue-scripts-require-valid-define-emits-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 065. No user modifications.
- **Native source:** `vue/valid-define-emits`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-define-emits.js`.
- **Custom filename:** `vue-scripts-require-valid-define-emits-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized defineEmits macros in script setup across app/shared-package Vue files, including coordination with a separate script default export.
- **Behavior/defaults:** Reject simultaneous runtime arguments and type arguments; reject multiple recognized macro calls; reject references from the hoisted runtime contract to setup-local runtime bindings. Reject a nonempty macro contract alongside an emits option in a separate default-export component. Report an argumentless, untyped call when no separate emits option supplies a contract. No options.
- **Exceptions/boundaries:** No macro means no requirement to add one. An argumentless/untyped call is allowed when a separate default-export emits option exists. Imported bindings, declarations outside script setup, bindings declared within the argument itself, type-node references, unresolved identifiers, and non-reference identifier occurrences are exempt from the native local-reference check. Empty runtime arrays are still supplied contracts. Do not require type-only syntax or fully validate event payload types. Preserve native macro recognition and scope resolution.
- **Source/helpers:** Native uses getScriptSetupElement, defineScriptSetupVisitor/onDefineEmitsEnter, defineVueVisitor, findVariable/getScope, inRange, withinTypeNode, findProperty, and Program exit aggregation. Reuse fitting architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer chooses the authoritative event contract and moves dependencies or merges declarations intentionally; do not discard runtime validators/type contracts automatically.
- **Overlap:** Coordinate with approved runtime validator rule 062 and existing macro/declaration rules. Inspect and consolidate equivalent coverage before coding.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```typescript
const emit = defineEmits<{ save: [] }>(['save'])
```

**After**
```typescript
const emit = defineEmits<{ save: [] }>()
```

### 066. Require valid defineOptions

- **Implementation status:** Written as [vue-scripts-require-valid-define-options-P1.js](rules/general/vue-scripts-require-valid-define-options-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 066. No user modifications.
- **Native source:** `vue/valid-define-options`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-define-options.js`.
- **Custom filename:** `vue-scripts-require-valid-define-options-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized defineOptions macros in script setup across app/shared-package Vue files.
- **Behavior/defaults:** Report multiple calls, calls without runtime arguments, and type arguments. In a first argument that is an object expression, reject props/emits/expose/slots options and direct developers to defineProps/defineEmits/defineExpose/defineSlots. Reject unsupported setup-local runtime references inside the first argument. No options.
- **Exceptions/boundaries:** No call means no requirement to add one. Empty objects are valid; no component name is required. Imports, declarations outside script setup, argument-local declarations, type-node references, unresolved/non-reference identifiers, and directly initialized literal const bindings have native local-reference exemptions. Do not extend literal exemptions to arbitrary constant expressions or inspect spread/indirect option objects beyond native detection. This is not exhaustive compiler type/argument-shape validation.
- **Source/helpers:** Native uses getScriptSetupElement, defineScriptSetupVisitor, findProperty, findVariable/getScope, inRange, withinTypeNode, and Program exit aggregation. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Developer separates macro contracts and resolves hoisted dependencies manually; do not discard options, invent macro values, or relocate bindings automatically.
- **Overlap:** Coordinate with approved defineEmits validation and subsequent defineProps validation while preserving distinct local-reference exemptions. Inspect existing coverage before implementing and consolidate equivalent diagnostics.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```javascript
defineOptions({
  name: 'UserCard',
  props: { label: String },
})
```

**After**
```javascript
defineOptions({ name: 'UserCard' })
defineProps({ label: String })
```

Examples isolate macro ownership and do not override separate prop-declaration conventions.

### 067. Require valid defineProps

- **Implementation status:** Written as [vue-props-require-valid-define-props-P1.js](rules/general/vue-props-require-valid-define-props-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 067. No user modifications.
- **Native source:** `vue/valid-define-props`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-define-props.js`.
- **Custom filename:** `vue-props-require-valid-define-props-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized defineProps macros in script setup across app/shared-package Vue files, including coordination with separate script default exports.
- **Behavior/defaults:** Reject runtime arguments combined with type arguments, multiple macro calls, and references in the hoisted first runtime argument to setup-local runtime bindings. Reject a nonempty macro contract alongside a separate component default-export props option. Report an argumentless/untyped call when no separate props option supplies a contract. No options.
- **Exceptions/boundaries:** No macro means no requirement to add one. Empty runtime objects/arrays still count as contracts. Argumentless/untyped calls may use a separate props option. Imported bindings, declarations outside script setup, argument-local bindings, type references, unresolved identifiers, and non-reference occurrences are exempt from local-dependency reporting. Unlike defineOptions, native does not include a literal-const exemption. Do not ban withDefaults, require inline types, mandate runtime declarations, or perform full TypeScript/compiler validation.
- **Source/helpers:** Native uses getScriptSetupElement, defineScriptSetupVisitor/onDefinePropsEnter, defineVueVisitor, findVariable/getScope, inRange, withinTypeNode, findProperty, and Program exit aggregation. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Choose the authoritative contract and reorganize dependencies manually; do not discard types, defaults, or runtime validators automatically.
- **Overlap:** Coordinate with approved macro validity and prop-convention rules, preserving their distinct scopes and exceptions. Inspect existing coverage and consolidate equivalent checks before coding.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```typescript
interface Props {
  label: string
}

const props = defineProps<Props>({ label: String })
```

**After**
```typescript
interface Props {
  label: string
}

const props = defineProps<Props>()
```

### 068. Require valid nextTick usage

- **Implementation status:** Written as [vue-scripts-require-valid-next-tick-usage-P1.js](rules/general/vue-scripts-require-valid-next-tick-usage-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Only a directly awaited nextTick reference receives the call-insertion fix.

- **Approval:** Explicitly approved with “go” following proposal 068. No user modifications.
- **Native source:** `vue/valid-next-tick`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-next-tick.js`.
- **Custom filename:** `vue-scripts-require-valid-next-tick-usage-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; native-recognized Vue script contexts across apps and shared packages. Native uses defineVueVisitor; inspect visitor coverage before implementation rather than assuming all arbitrary script statements are visited.
- **Behavior/defaults:** Recognize instance $nextTick using isThis, Vue.nextTick via identifier-shaped Vue member access, and named nextTick imports/aliases from vue. Report non-call usage except supported passing/storing contexts. Zero-argument calls must have a consumed promise; calls with one callback argument must not also consume the promise; calls with more than one argument report. No options.
- **Consumption/exemptions:** Native accepts await, return, expression-bodied arrow return, .then member access, variable initialization/assignment, and array entries supplied directly to a Promise.<identifier> call as possible promise use. This does not prove eventual awaiting. Passing/storing the function itself in recognized call-argument, variable-declarator, or assignment contexts is allowed. Do not assert callback type validity; native checks argument count/usage. Native also handles a direct conditional-expression parent specially; preserve relevant source semantics.
- **Source/helpers:** Native uses defineVueVisitor, isThis, findVariable/getScope, getVueNextTickNode, and isAwaitedPromise. Fit existing custom architecture; discuss shared-helper extraction first.
- **Fix policy:** Add missing () only for clearly intended safe invocation, such as await nextTick. Do not blindly invoke intentionally forwarded references, insert await into non-async scopes, discard callback arguments, or change evaluation timing. Other cases remain manual; native missing-await suggestion is not blanket autofix authorization.
- **Overlap:** Existing historical callback bans do not define this fresh approval; native callback usage is allowed here. Inspect actual current rules and reconcile conflicts explicitly while preserving approved behavior.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; native visitor scope and current coverage must be reconciled at implementation time.

**Before — within a recognized component async method, with nextTick imported from vue**
```javascript
await nextTick
focusInput()
```

**After**
```javascript
await nextTick()
focusInput()
```

**Also allowed**
```javascript
nextTick(() => focusInput())
```

### 069. Require valid template root content

- **Implementation status:** Written as [vue-files-require-valid-template-root-content-P1.js](rules/general/vue-files-require-valid-template-root-content-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 069. No user modifications.
- **Native source:** `vue/valid-template-root`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-template-root.js`.
- **Custom filename:** `vue-files-require-valid-template-root-content-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; SFC template roots across app/shared-package Vue files.
- **Behavior/defaults:** Inspect program.templateBody. Collect parser-provided child nodes whose source text is nonempty after trimming. If the root has a src attribute, report any collected inline children. If it lacks src and has no collected children, report the empty template. No options.
- **Exceptions/boundaries:** Files without a template are exempt. Multiple root children are allowed. Whitespace-only child text does not count; follow parser child representation rather than inventing a separate comment-content policy. The rule does not require a single element root, validate the external path, or require a template block in every component.
- **Source/helpers:** Native uses a Program visitor, program.templateBody, hasAttribute, sourceCode.getText, and child locations. Fit existing custom architecture; discuss new shared-helper extraction before implementing.
- **Fix policy:** Report only. Developer chooses inline versus external content or removes an intentionally unused empty block. Do not delete children, remove src, or invent markup automatically.
- **Overlap:** Reconcile existing SFC block/content checks before implementation; preserve distinction from nested template fragments and external template loading.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<template src="./view.html">
  <div>Inline content</div>
</template>
```

**After — choosing the external template**
```vue
<template src="./view.html"></template>
```

### 070. Require valid v-bind

- **Implementation status:** Written as [vue-templates-require-valid-v-bind-P1.js](rules/general/vue-templates-require-valid-v-bind-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 070. No user modifications.
- **Native source:** `vue/valid-v-bind`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-bind.js`.
- **Custom filename:** `vue-templates-require-valid-v-bind-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-bind directives, including shorthand and object bindings, in Vue templates across apps and shared packages.
- **Behavior/defaults:** Report missing/empty binding values using native node.value and isEmptyValueDirective semantics. Report each modifier outside prop, camel, sync, and attr. No options.
- **Exceptions/boundaries:** Support parser-recognized Vue same-name shorthand, whose expression is supplied by the parser. Do not force shorthand or longhand. Native does not reject prop+attr combinations itself, check expression meaning, or resolve dynamic argument parse errors. Allowing sync in this validity list does not override approved rule 024's deprecated-sync ban.
- **Source/helpers:** Native uses defineTemplateBodyVisitor and isEmptyValueDirective. Reuse suitable parser/helper behavior; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer selects the intended value or correct modifier; do not invent bindings or delete modifiers automatically.
- **Overlap:** Coordinate with parser errors, attribute validity, component-is, and deprecated-sync checks. Inspect existing custom coverage and consolidate equivalent reports.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-bind:id="" />
```

**After**
```vue
<div v-bind:id="elementId" />
```

### 071. Require valid v-cloak

- **Implementation status:** Written as [vue-templates-require-valid-v-cloak-P1.js](rules/general/vue-templates-require-valid-v-cloak-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 071. No user modifications.
- **Native source:** `vue/valid-v-cloak`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-cloak.js`.
- **Custom filename:** `vue-templates-require-valid-v-cloak-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-cloak directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Reject any argument, any modifiers, and any attribute value on v-cloak. Report the argument, modifier span, and value independently as applicable. No options.
- **Exceptions/boundaries:** Bare v-cloak is allowed. An empty quoted value is still a supplied value. This rule does not require v-cloak, enforce supporting CSS, validate application mounting, or ban the directive in compiled SFCs.
- **Source/helpers:** Native uses defineTemplateBodyVisitor and direct directive-key/value inspection. Reuse fitting architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer removes unsupported syntax or replaces an incorrectly intended condition with appropriate behavior; do not silently discard expressions automatically.
- **Overlap:** Inspect existing directive validity checks and consolidate equivalent reports before implementation.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-cloak="ready">{{ message }}</div>
```

**After**
```vue
<div v-cloak>{{ message }}</div>
```

### 073. Require valid v-else

- **Implementation status:** Written as [vue-templates-require-valid-v-else-P1.js](rules/general/vue-templates-require-valid-v-else-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 073. No user modifications.
- **Native source:** `vue/valid-v-else`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-else.js`.
- **Custom filename:** `vue-templates-require-valid-v-else-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-else directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Require an adjacent preceding branch recognized by native prevElementHasIf (v-if or v-else-if). Reject v-if/v-else-if on the same element as v-else. Reject any directive argument, modifiers, or attribute value, including an empty quoted value. No options.
- **Exceptions/boundaries:** Do not require an else branch or combine independent conditions. Preserve native sibling traversal around whitespace/comments. Recognizing a preceding v-else-if for this validity check does not revoke the user's separate blanket ban on v-else-if.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, prevElementHasIf, hasDirective, and directive-key/value locations. Reuse fitting architecture; discuss shared-helper extraction first.
- **Fix policy:** Report only. Developer chooses the intended branch relationship and removes invalid syntax manually; do not discard expressions or change rendering automatically.
- **Overlap:** Coordinate with the user's v-else-if ban and other branch validity checks. Do not copy native diagnostic advice suggesting v-else-if as a fix; for multiple scenarios use independent v-if conditions, and for two scenarios use v-if/v-else. Inspect current custom coverage and consolidate duplicates.
- **User constraints:** Preserve the established prohibition on else-if concepts; this approval does not authorize a workaround chain or reverse rejection of source item 072.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<p v-if="ready">Ready</p>
<p v-else="!ready">Waiting</p>
```

**After**
```vue
<p v-if="ready">Ready</p>
<p v-else>Waiting</p>
```

### 074. Require valid v-for

- **Implementation status:** Written as [vue-templates-require-valid-v-for-P1.js](rules/general/vue-templates-require-valid-v-for-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 074. No user modifications.
- **Native source:** `vue/valid-v-for`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-for.js`.
- **Custom filename:** `vue-templates-require-valid-v-for-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-for directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Reject directive arguments/modifiers and missing/empty values. Require a parser VForExpression when an expression is available. Adopt allowEmptyAlias=false. Reject empty aliases; second/third aliases, when present, must be identifiers. First-alias destructuring supported by the parser is not rejected by this rule. Both in/of delimiters remain allowed.
- **Key behavior:** Require v-bind:key on custom component iterations. Where a bound key is checked, require a reference matching a variable of that v-for. For unkeyed template wrappers, recursively inspect child elements. Skip a nested child's key check against the outer loop when its own v-for expression references an outer-loop variable. Match native reference-name handling.
- **Exceptions/boundaries:** Null expression from a parse failure is left to parser diagnostics after value checks. Native elements missing keys are handled by approved rule 059. Static key is not a bound key. Do not prove key uniqueness/stability, forbid index keys, enforce one delimiter, or require a computed iterable universally.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, isEmptyValueDirective, getDirective, isCustomComponent, template children, expression references, and VForExpression alias inspection. Reuse fitting architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer supplies intended aliases/iterables and stable identity; do not invent keys or restructure loops automatically.
- **Overlap:** Coordinate with approved 048 (if/for coexistence), 050 (template key ownership), 059 (native loop keys), and unused template bindings. Consolidate equivalent diagnostics without dropping distinct checks.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<UserCard v-for="item in items" :key="fixedKey" :item="item" />
```

**After**
```vue
<UserCard v-for="item in items" :key="item.id" :item="item" />
```

### 075. Require valid v-html

- **Implementation status:** Written as [vue-templates-require-valid-v-html-P1.js](rules/general/vue-templates-require-valid-v-html-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 075. No user modifications.
- **Native source:** `vue/valid-v-html`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-html.js`.
- **Custom filename:** `vue-templates-require-valid-v-html-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-html directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Reject any directive argument, any modifiers, and missing/empty values using native isEmptyValueDirective semantics. No options. Report argument, modifier span, and missing value independently where applicable.
- **Exceptions/boundaries:** This validates directive syntax, not runtime value types, sanitization, or trusted content. It does not ban v-html on native elements or require its use. Parser expression failures remain parser diagnostics rather than invented replacement expressions.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, directive-key/value inspection, and isEmptyValueDirective. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Developer supplies the intended expression or removes invalid syntax; do not invent markup or discard modifiers/expressions automatically.
- **Overlap:** Approved 051b bans v-html on components only; this approval preserves native-element usage. Coordinate with 006 overwritten-child-content and parser validity checks; consolidate equivalent diagnostics without introducing a blanket ban.
- **User extensions:** Preserve explicit component-only ban scope; no broader v-html ban is authorized by this validity rule.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-html />
```

**After**
```vue
<div v-html="markup" />
```

### 076. Require valid v-if

- **Implementation status:** Written as [vue-templates-require-valid-v-if-P1.js](rules/general/vue-templates-require-valid-v-if-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 076. No user modifications.
- **Native source:** `vue/valid-v-if`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-if.js`.
- **Custom filename:** `vue-templates-require-valid-v-if-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-if directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Require a nonempty value using native isEmptyValueDirective semantics. Reject any arguments/modifiers. Reject v-else or v-else-if on the same element. No options.
- **Exceptions/boundaries:** Do not require an else branch, impose Boolean types, prove condition usefulness, or reject independent v-if branches. Expression parsing is handled separately. The user's blanket v-else-if ban remains intact.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, hasDirective, isEmptyValueDirective, and directive key/value locations. Reuse fitting architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer supplies the intended condition or separates conflicting branches. Do not invent conditions, remove branches, or automatically alter rendering.
- **Overlap:** Coordinate with approved valid-v-else, duplicate-condition, and if/for rules. Do not copy the native diagnostic suggesting v-else-if as a correction; use independent conditions for multiple scenarios or v-if/v-else for two. Inspect existing coverage and consolidate duplicate reports.
- **User extensions:** Preserve the established prohibition on v-else-if; no new branch requirement.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-if>Content</div>
```

**After**
```vue
<div v-if="visible">Content</div>
```

### 078. Require valid v-memo

- **Implementation status:** Written as [vue-templates-require-valid-v-memo-P1.js](rules/general/vue-templates-require-valid-v-memo-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 078. No user modifications.
- **Native source:** `vue/valid-v-memo`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-memo.js`.
- **Custom filename:** `vue-templates-require-valid-v-memo-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-memo directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Require a nonempty value and reject arguments/modifiers. Reject statically obvious non-array expression forms: objects, classes, functions/arrows, literals, template literals, unary/binary/update expressions. Recursively inspect assignment RHS, TS as-expression operand, final sequence expression, and both conditional alternatives. No options.
- **Loop placement:** Match installed native tracking of the outermost active v-for element: report a v-memo on a different descendant element while that loop is active. This includes nested-loop elements under the outer loop; do not silently describe it as nearest-loop-only behavior. A memo on the tracked loop element is allowed.
- **Exceptions/boundaries:** Unknown identifiers/calls and unhandled expression forms are not proved to be arrays. Null parse expressions are left to parser errors. Empty array expressions are allowed. Do not require v-memo, infer complete dependencies, or prove memoization correctness.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, hasDirective, isEmptyValueDirective, VElement entry/exit tracking, and verifyMemoExpression traversal. Fit existing custom architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer selects dependencies and appropriate placement; do not wrap arbitrary expressions in arrays, move memo directives, or invent dependencies automatically.
- **Overlap:** Reconcile existing memo/loop checks before implementation, preserving this specified native placement behavior and distinct key requirements.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-memo="true">{{ label }}</div>
```

**After**
```vue
<div v-memo="[label]">{{ label }}</div>
```

### 079. Require valid v-model

- **Implementation status:** Written as [vue-templates-require-valid-v-model-P1.js](rules/general/vue-templates-require-valid-v-model-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 079. No user modifications.
- **Native source:** `vue/valid-v-model`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-model.js`.
- **Custom filename:** `vue-templates-require-valid-v-model-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-model directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Require a nonempty expression assignable as an identifier or member expression, including supported TS as/non-null wrappers. Report direct optional-chain member targets and native-detected potentially null member receivers. Reject direct assignment to parser-known template variables, including loop/slot aliases. No options.
- **Element constraints:** Permit input/select/textarea and recognized custom components, excluding keep-alive, slot, transition, and transition-group. Reject statically declared input type=file. On non-custom elements forbid arguments and modifiers outside lazy/number/trim. Components may use named models/custom modifiers.
- **Exceptions/boundaries:** Do not prove runtime writability, infer dynamic input types, or reject every nested property write simply because its root is a loop alias. Native direct-template-variable detection checks identifier references immediately under the expression container. Null parse expressions are left to parser diagnostics. Preserve native limited optional-chain/null analysis rather than claiming full nullability checking.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, isCustomComponent, hasAttribute, isEmptyValueDirective, local LHS/optional-chain/null checks, and ancestor template-variable lookup. Reuse fitting architecture; discuss shared-helper extraction first.
- **Fix policy:** Report only. Choose a writable owned target, rendering guard, or event-based implementation manually; do not rewrite optional chains, invent state, or change ownership automatically.
- **Overlap:** Coordinate with approved prop mutation, loop validation, and deprecated sync migration rules. Inspect current coverage and consolidate equivalent diagnostics without dropping distinct checks.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<input v-model="user?.name" />
```

**After**
```vue
<input v-if="user" v-model="user.name" />
```

### 080. Require valid v-on

- **Implementation status:** Written as [vue-templates-require-valid-v-on-P1.js](rules/general/vue-templates-require-valid-v-on-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 080. No user modifications.
- **Native source:** `vue/valid-v-on`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-on.js`.
- **Custom filename:** `vue-templates-require-valid-v-on-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-on directives and shorthand listeners in Vue templates across apps and shared packages.
- **Behavior/defaults:** Require a parsed handler expression or stop/prevent modifier. Report unsupported modifiers. Adopt no custom modifiers. Native built-in names: stop, prevent, capture, self, ctrl, shift, alt, meta, native, once, left, right, middle, passive, esc, tab, enter, space, up, down, delete, exact. Also accept installed key-aliases names, single-Unicode-character names, and native numeric recognition via Number.isSafeInteger(Number.parseInt(name, 10)).
- **Invalid expressions:** Without a verb modifier, missing/empty values report. When a supplied nonempty value has no parsed expression and its unquoted text matches a word-only token, native reports an invalid keyword-style value; other parse failures remain parser diagnostics.
- **Exceptions/boundaries:** Handlerless stop/prevent is allowed. This rule does not enforce a single method, reject all inline statements, require exact, validate every modifier combination, or require modifier applicability to runtime payload types. Native acceptance of native/numeric modifiers does not override separately approved deprecation bans.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, isEmptyValueDirective, source text, and utils/key-aliases.js. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Report only. Choose intended handlers/modifiers manually; do not invent actions or change propagation/default behavior automatically.
- **Overlap:** Preserve separate approved click-modifier addition A001 and exact-overlap rule 063. Existing single-method checks control expressions and must not turn this approval into a ban on intentionally handlerless stop/prevent. Reconcile current coverage and duplicate messages.
- **User extensions:** None to this native validity behavior.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<button @click.exact>Save</button>
```

**After**
```vue
<button @click.exact="save">Save</button>
```

**Allowed handlerless action**
```vue
<button @click.stop>Stop propagation</button>
```

### 081. Require valid v-once

- **Implementation status:** Written as [vue-templates-require-valid-v-once-P1.js](rules/general/vue-templates-require-valid-v-once-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following the re-presented proposal 081. User separately approved replacing require-bare with require-valid in the filename.
- **Native source:** `vue/valid-v-once`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-once.js`.
- **Custom filename:** `vue-templates-require-valid-v-once-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; v-once directives in Vue templates across apps and shared packages.
- **Behavior/defaults:** Reject any directive argument, any modifiers, or any attribute value, including an empty quoted value. Report argument, modifier span, and value independently as applicable. No options.
- **Exceptions/boundaries:** v-once without arguments/modifiers/value is allowed. Do not require v-once, select content to freeze, or confuse it with the v-on .once event modifier.
- **Source/helpers:** Native uses defineTemplateBodyVisitor and directive-key/value inspection. Fit existing custom architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Report only. Developer corrects unsupported syntax or chooses a different directive intentionally; do not automatically discard expressions or change update behavior.
- **Overlap:** Coordinate with existing directive validity checks and consolidate equivalent reports. Preserve distinction from event modifier validation and v-memo.
- **User modification:** Use require-valid-v-once rather than require-bare-v-once. Apply consistent require-valid naming to these directive validity proposals.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-once="true">{{ message }}</div>
```

**After**
```vue
<div v-once>{{ message }}</div>
```

### 082. vue/valid-v-pre

- **Implementation status:** Written as [vue-templates-require-valid-v-pre-P1.js](rules/general/vue-templates-require-valid-v-pre-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved in the user's instruction “approve them 4 all”, covering items 082–085.
- **Native source:** eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-pre.js`.
- **Custom filename:** `vue-templates-require-valid-v-pre-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; the named directives in Vue templates across apps and shared packages.
- **Behavior:** Requires v-pre without arguments, modifiers, or a value. v-pre intentionally skips template compilation within its content; removing or adding it has semantic effects outside this syntax check.
- **Exact defaults, boundaries, and source helpers:** Reject any argument, modifiers, or value (including empty quoted values) on v-pre. No options. Preserve parser treatment of v-pre content; do not compile its literal interpolation text or require adding/removing the directive. Source: defineTemplateBodyVisitor and key/value inspection.
- **Fix policy:** Report only. Preserve expressions, component contracts, scopes, and intended rendering; developer chooses the correction. No automatic deletion, movement, or invented values.
- **Overlap/implementation:** Inspect existing custom coverage and consolidate duplicate reports. Reuse fitting architecture; discuss any shared-helper extraction first. Preserve separately approved directive bans and their exceptions. Do not implement until all 118 source decisions are complete; no tests/checks.
- **User naming constraint:** Use require-valid, not require-bare, for directive-validity names.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-pre="true">{{ literalText }}</div>
```

**After**
```vue
<div v-pre>{{ literalText }}</div>
```

### 083. vue/valid-v-show

- **Implementation status:** Written as [vue-templates-require-valid-v-show-P1.js](rules/general/vue-templates-require-valid-v-show-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved in the user's instruction “approve them 4 all”, covering items 082–085.
- **Native source:** eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-show.js`.
- **Custom filename:** `vue-templates-require-valid-v-show-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; the named directives in Vue templates across apps and shared packages.
- **Behavior:** Requires a v-show expression and forbids arguments/modifiers. This validates syntax; it does not decide between v-show and v-if or make fragment templates renderable.
- **Exact defaults, boundaries, and source helpers:** Require a nonempty value using isEmptyValueDirective, reject arguments/modifiers, and reject v-show on template elements. No options. This does not choose between v-show and v-if or validate runtime Boolean types. Source: defineTemplateBodyVisitor and owner-name inspection.
- **Fix policy:** Report only. Preserve expressions, component contracts, scopes, and intended rendering; developer chooses the correction. No automatic deletion, movement, or invented values.
- **Overlap/implementation:** Inspect existing custom coverage and consolidate duplicate reports. Reuse fitting architecture; discuss any shared-helper extraction first. Preserve separately approved directive bans and their exceptions. Do not implement until all 118 source decisions are complete; no tests/checks.
- **User naming constraint:** Use require-valid, not require-bare, for directive-validity names.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div v-show>Content</div>
```

**After**
```vue
<div v-show="visible">Content</div>
```

### 084. vue/valid-v-slot

- **Implementation status:** Written as [vue-templates-require-valid-v-slot-P1.js](rules/general/vue-templates-require-valid-v-slot-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved in the user's instruction “approve them 4 all”, covering items 082–085.
- **Native source:** eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-slot.js`.
- **Custom filename:** `vue-templates-require-valid-v-slot-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; the named directives in Vue templates across apps and shared packages.
- **Behavior:** Validates slot ownership and placement: slots belong to components; named/dynamic slots use child templates; a component default slot moves to a template when sibling slots exist. Rejects multiple slot directives, conflicting duplicate slot definitions, looped slot names independent of their own aliases, names using their own slot parameters, and unsupported modifiers (allowModifiers defaults false). Component-level default slots require a binding value; template slots may omit it. Conditional sibling definitions receive native grouping rather than a blanket duplicate-name ban.
- **Exact defaults, boundaries, and source helpers:** Adopt allowModifiers=false. Require custom-component ownership; template slots belong to their parent, while component-level default slots belong to that component. Named/dynamic slots require template placement. A component-level default slot must move to a child template when child slot groups exist, and requires a nonempty binding value; template slot declarations may omit bindings. Reject multiple slot directives after the first on one element, conflicting same-slot definitions across sibling conditional groups, looped slots whose names do not reference their own loop aliases, and dynamic names referencing their own slot parameters. Preserve native grouping of conditional sibling chains rather than banning all repeated slot names. Native normalizes argument/modifier source text and compares loop expressions/alias bindings by tokens when checking duplicate looped slots; do not claim arbitrary dynamic-name uniqueness analysis. Owner VDocumentFragment is skipped. Helpers: getDirectives, iterateChildElementsChains, isCustomComponent, getDirective, equalTokens, template token store, isEmptyValueDirective/isEmptyExpressionValueDirective, and scope/iteration reference ranges. The separate v-else-if ban remains; do not recommend else-if as a correction.
- **Fix policy:** Report only. Preserve expressions, component contracts, scopes, and intended rendering; developer chooses the correction. No automatic deletion, movement, or invented values.
- **Overlap/implementation:** Inspect existing custom coverage and consolidate duplicate reports. Reuse fitting architecture; discuss any shared-helper extraction first. Preserve separately approved directive bans and their exceptions. Do not implement until all 118 source decisions are complete; no tests/checks.
- **User naming constraint:** Use require-valid, not require-bare, for directive-validity names.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<Card #header="slotProps"><h2>{{ slotProps.title }}</h2></Card>
```

**After**
```vue
<Card>
  <template #header="slotProps"><h2>{{ slotProps.title }}</h2></template>
</Card>
```

### 085. vue/valid-v-text

- **Implementation status:** Written as [vue-templates-require-valid-v-text-P1.js](rules/general/vue-templates-require-valid-v-text-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved in the user's instruction “approve them 4 all”, covering items 082–085.
- **Native source:** eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/valid-v-text.js`.
- **Custom filename:** `vue-templates-require-valid-v-text-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; the named directives in Vue templates across apps and shared packages.
- **Behavior:** Requires a v-text expression and forbids arguments/modifiers. It does not ban v-text outright or permit overwritten children; those are separate policies.
- **Exact defaults, boundaries, and source helpers:** Require a nonempty expression using isEmptyValueDirective and reject arguments/modifiers. No options. Preserve native-element v-text usage; approved 051a bans it only on components. Coordinate with 006 overwritten-child-content checks. Do not infer runtime string types or introduce a blanket v-text ban. Source: defineTemplateBodyVisitor and key/value inspection.
- **Fix policy:** Report only. Preserve expressions, component contracts, scopes, and intended rendering; developer chooses the correction. No automatic deletion, movement, or invented values.
- **Overlap/implementation:** Inspect existing custom coverage and consolidate duplicate reports. Reuse fitting architecture; discuss any shared-helper extraction first. Preserve separately approved directive bans and their exceptions. Do not implement until all 118 source decisions are complete; no tests/checks.
- **User naming constraint:** Use require-valid, not require-bare, for directive-validity names.
- **Unresolved questions:** None about approved behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<span v-text />
```

**After**
```vue
<span v-text="message" />
```

### 086. Require kebab-case component attributes

- **Implementation status:** Written as [vue-templates-require-kebab-case-component-attributes-P1.js](rules/general/vue-templates-require-kebab-case-component-attributes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 086. No user modifications.
- **Native source:** `vue/attribute-hyphenation`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/attribute-hyphenation.js`.
- **Custom filename:** `vue-templates-require-kebab-case-component-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; custom-component and slot-outlet attributes in Vue templates across apps and shared packages.
- **Behavior/defaults:** Adopt always mode, with no extra ignore names or ignoreTags. Inspect raw static attribute names and static VIdentifier arguments of v-bind/v-model. Report names containing uppercase characters unless ignored; convert supported names to kebab-case.
- **Exceptions/boundaries:** Native ignores names containing data-, aria-, slot-scope, or a name in installed utils/svg-attributes-weird-case.js. Names already lowercase are accepted; this is not a broad ban on underscores or every non-kebab character. Dynamic arguments, event names, unrelated directives, and normal native-element attributes are outside scope. Preserve native custom-component classification.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, isCustomComponent, casing.getExactConverter, regexp tag matching, and svg-attributes-weird-case. Reuse fitting architecture/dependencies; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix safe attribute-name conversions only, preserving values, modifiers, and aliases. Native withholds fixes when the key text includes an underscore, ends in .sync, or the name begins uppercase. Preserve those guards and avoid creating duplicate attributes or changing a known incompatible component/slot contract; uncertain cases stay manual.
- **Overlap:** Coordinate with duplicate attributes, deprecated sync, and other naming rules. This changes consumer attribute spelling, not script-side prop identifiers or component tag casing. Inspect current coverage before implementation and consolidate equivalent reports.
- **User extensions:** None.
- **Unresolved questions:** None about approved behavior; implementation-time coverage and fix-safety reconciliation remain required.

**Before**
```vue
<UserCard :firstName="name" />
```

**After**
```vue
<UserCard :first-name="name" />
```

### 087. Require PascalCase component names

- **Implementation status:** Written as [vue-scripts-require-pascal-case-component-names-P1.js](rules/general/vue-scripts-require-pascal-case-component-names-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 087. No user modifications.
- **Native source:** `vue/component-definition-name-casing`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/component-definition-name-casing.js`.
- **Custom filename:** `vue-scripts-require-pascal-case-component-names-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized explicit Vue component names in Vue scripts across apps and shared packages.
- **Behavior/defaults:** Adopt PascalCase. Check name values on recognized component option objects and defineOptions object arguments, plus the name argument of native-recognized Vue.component calls with exactly two arguments. Use installed casing checker/converter.
- **Exceptions/boundaries:** Inspect literal values and template literals without interpolation as native does; unknown computed expressions are outside scope. Do not require name options, rename filenames, enforce template tag casing, or inspect every local components registration key. Rejected multi-word/reserved-component-name rules remain rejected: single-word names such as Button can satisfy PascalCase.
- **Source/helpers:** Native uses executeOnCallVueComponent, executeOnVue/findProperty, defineScriptSetupVisitor/onDefineOptionsEnter, and casing getChecker/getExactConverter. Fit existing architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Native rewrites the literal name contents. Autofix safe string-name conversions while preserving delimiters and valid escaping; externally referenced registration/identity names need manual review to preserve consumers and name-based behavior. Do not mechanically rewrite nonstring literal ranges or unknown dynamic names.
- **Overlap:** Coordinate with existing naming rules, preserving the rejected reserved/multi-word restrictions and the separate component-attribute casing policy. Inspect current coverage and consolidate equivalent checks.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage and safe-rename reconciliation remain required.

**Before**
```javascript
defineOptions({ name: 'user-card' })
```

**After**
```javascript
defineOptions({ name: 'UserCard' })
```

### 090. Require closing marker spacing

- **Implementation status:** Written as [html-elements-require-closing-marker-spacing-P3.js](rules/general/html-elements-require-closing-marker-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 090. No user modifications.
- **Native source:** `vue/html-closing-bracket-spacing`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/html-closing-bracket-spacing.js`.
- **Custom filename:** `html-elements-require-closing-marker-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; recognized start/end tags throughout Vue documents across apps and shared packages, including supported top-level SFC tags.
- **Behavior/defaults:** Adopt startTag=never, endTag=never, selfClosingTag=always. When the preceding token and closing marker share a line, forbid gaps before ordinary opening/closing > and require a gap before />. Native always checks presence of spacing, not exactly one existing space; its insertion uses one space.
- **Exceptions/boundaries:** Skip cross-line gaps, absent preceding tokens, and unrecognized token forms. Does not set newline placement, indentation, or force self-closing tags. Preserve rule 089's independent line-break behavior.
- **Source/helpers:** Native uses defineDocumentVisitor and template token store first/last token classification, ranges, and locations. Fit existing custom architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Whitespace autofix: insert one space when missing before same-line />; remove only whitespace between tokens when forbidden before >. Preserve comments/non-whitespace and valid syntax; never delete unrelated source.
- **Overlap:** Coordinate with approved 089 and future indentation/self-closing rules to avoid fix cycles. Inspect existing custom formatting coverage and consolidate equivalent checks.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage reconciliation remains required.

**Before**
```vue
<div >Hello</div >
<UserCard/>
```

**After**
```vue
<div>Hello</div>
<UserCard />
```

### 091. Require closing tags

- **Implementation status:** Written as [html-elements-require-closing-tags-P1.js](rules/general/html-elements-require-closing-tags-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Closing-tag insertion preserves raw component spelling and native invalid-EOF handling.

- **Approval:** Explicitly approved with “go” following proposal 091. No user modifications.
- **Native source:** `vue/html-end-tags`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/html-end-tags.js`.
- **Custom filename:** `html-elements-require-closing-tags-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; template elements in Vue files across apps and shared packages.
- **Behavior/defaults:** Report a missing end tag when an element is neither a native-recognized HTML void element nor self-closing. Require explicit end tags even where HTML allows omission. No options.
- **Exceptions/boundaries:** Existing closing tags, void elements, and self-closing elements/components are exempt. Skip reporting when native hasInvalidEOF detects an invalid end-of-file parse state. Do not force self-closing syntax or reinterpret arbitrary malformed nesting beyond the parser's element ranges.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, isHtmlVoidElementName, hasInvalidEOF, startTag.selfClosing, endTag, and parser element ranges. Fit existing custom architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Insert a closing tag at a reliable parser-inferred element boundary. Preserve actual tag spelling for case-sensitive component names and valid nesting; do not copy a normalized name blindly if that changes identity. Ambiguous malformed boundaries remain manual. Preserve comments, content, and unrelated source.
- **Overlap:** Coordinate with parser errors and future self-closing policy; inspect existing closing-tag coverage and avoid contradictory fixes.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage and safe-boundary reconciliation remain required.

**Before**
```vue
<ul><li>One</ul>
```

**After**
```vue
<ul><li>One</li></ul>
```

### 092. Require four-space template indentation

- **Implementation status:** Written as [vue-templates-require-four-space-indentation-P3.js](rules/general/vue-templates-require-four-space-indentation-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Uses the installed token-offset indentation helper with four-space template indentation.

- **Approval:** User explicitly instructed “do 4” after reviewing the native two-space proposal and the four-space alternative.
- **Native source:** `vue/html-indent`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/html-indent.js` and its `utils/indent-common.js` helper.
- **Custom filename:** `vue-templates-require-four-space-indentation-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; Vue template content across apps and shared packages, including native-supported expression indentation. Script and style content indentation are outside scope.
- **Behavior/defaults:** Use four spaces per indent level, overriding native width two. Retain native template baseIndent=1, attribute=1, closeBracket=0, alignAttributesVertically=true, and other installed helper defaults with no additional ignore selectors. Nested template content receives successive indentation levels; continuation attributes/expressions follow native helper relationships.
- **Exceptions/boundaries:** Do not require moving the first attribute below its tag: rule 088 was rejected. Indentation applies to existing line structure. Preserve native helper handling of text-sensitive content, comments, ignored/unsupported syntax, and expression tokens. This does not change script/style indentation, create new line breaks, or claim language-independent formatting.
- **Source/helpers:** Native delegates to indent-common.defineVisitor with template token store and baseIndent=1, through defineTemplateBodyVisitor. Inspect/reuse suitable installed implementation knowledge and current custom indentation architecture rather than building a simplistic line-prefix formatter. Discuss any shared-helper extraction before implementing.
- **Fix policy:** Whitespace autofix only where syntax and rendered text semantics are preserved. Preserve line endings, comments, and non-whitespace content. Coordinate with closing-marker newline/spacing rules and avoid fix cycles.
- **Overlap:** Reconcile existing template indentation and formatting rules with the approved four-space width; do not keep competing two-space fixes. Inspect actual custom coverage before implementation.
- **User modification:** Four spaces, not the native two-space default. This specification is authoritative for the width.
- **Unresolved questions:** None about approved behavior; implementation-time coverage and native-helper details remain to be reconciled.

**Before**
```vue
<template>
<div>
<span>Hello</span>
</div>
</template>
```

**After**
```vue
<template>
    <div>
        <span>Hello</span>
    </div>
</template>
```

### 093. Require double-quoted attribute values

- **Implementation status:** Written as [html-elements-require-double-quoted-attribute-values-P1.js](rules/general/html-elements-require-double-quoted-attribute-values-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following proposal 093. No user modifications.
- **Native source:** `vue/html-quotes`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/html-quotes.js`.
- **Custom filename:** `html-elements-require-double-quoted-attribute-values-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; valued attributes in Vue templates across apps and shared packages, including directive values. Native implementation uses template traversal, not a universal script/style formatter.
- **Behavior/defaults:** Adopt double quotes and avoidEscape=false. Report single-quoted or unquoted attribute values. Preserve underlying value/expression while changing attribute delimiters; encode embedded double quotes as &quot; when necessary.
- **Exceptions/boundaries:** Attributes without values remain valid. Skip parser-recognized same-name v-bind shorthand and invalid-EOF parse states. Does not enforce JavaScript string-literal quote style inside bindings, require values for every attribute, or enable single-quote escape avoidance.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, sourceCode.getText, isVBindSameNameShorthand, and hasInvalidEOF. Fit existing architecture; discuss new shared-helper extraction before implementation.
- **Fix policy:** Autofix delimiters and necessary quote entities while preserving decoded attribute values, expression semantics, existing entities, and valid syntax. Do not blindly alter nested JavaScript literals or repair uncertain malformed parser ranges.
- **Overlap:** Coordinate with binding validity, script-tag conventions, and other quote rules; inspect actual coverage and consolidate equivalent diagnostics without extending scope silently.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage and safe-entity handling remain required.

**Before**
```vue
<UserCard label='Ada' />
```

**After**
```vue
<UserCard label="Ada" />
```

### 094. Require native self-closing style

- **Implementation status:** Written as [html-elements-require-native-self-closing-style-P1.js](rules/general/html-elements-require-native-self-closing-style-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Self-closing fixes are withheld under pre, textarea, or v-pre ancestry.

- **Approval:** Explicitly approved with “go” following proposal 094. No user modifications.
- **Native source:** `vue/html-self-closing`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/html-self-closing.js`.
- **Custom filename:** `html-elements-require-native-self-closing-style-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; nested template elements in Vue files across apps and shared packages. Skip elements whose parent is VDocumentFragment, including top-level SFC blocks.
- **Behavior/defaults:** Adopt html.normal=always, html.component=always, html.void=never, svg=always, math=always. Require self-closing syntax on empty ordinary HTML elements, custom/built-in Vue components, SVG and MathML elements. For HTML void elements, forbid the self-closing slash. Unknown namespace category has no policy.
- **Exceptions/boundaries:** Whitespace-only content counts as empty by trimmed source between tags; comments count as content. Nonempty elements keep paired tags. Skip invalid EOF parse states. Preserve native classification order, with custom components/Vue built-ins checked before namespace/void status. This is Vue-template syntax, not plain browser HTML policy.
- **Source/helpers:** Native uses defineTemplateBodyVisitor, hasInvalidEOF, isCustomComponent/isVueBuiltInElementName, namespace/void helpers, source ranges, and template token store. Reuse fitting architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Convert safely empty paired elements to self-closing and remove slash from void elements. Preserve attributes, comments, content semantics, tag spelling, and valid parser boundaries. Do not erase significant whitespace where it changes rendered behavior or rely on malformed boundaries; uncertain cases stay manual.
- **Overlap:** Coordinate with approved closing tags (091), closing-marker line breaks/spacing (089–090), and indentation. Avoid fix cycles; inspect existing custom coverage before implementation.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage and safe-empty-content reconciliation remain required.

**Before**
```vue
<div></div>
<UserCard></UserCard>
<input />
```

**After**
```vue
<div />
<UserCard />
<input>
```


### 097. Require mustache spacing

- **Implementation status:** Written as [vue-templates-require-mustache-spacing-P3.js](rules/general/vue-templates-require-mustache-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/mustache-interpolation-spacing`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/mustache-interpolation-spacing.js`.
- **Custom filename:** `vue-templates-require-mustache-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; Vue template mustache interpolations across apps and shared packages.
- **Behavior:** Adopt native `always`: insert one space when the opening braces directly touch the first expression/comment token or the last token directly touches the closing braces. Existing whitespace, including multiple spaces and newlines, satisfies this rule; do not normalize it.
- **Exceptions:** Only parsed non-null expression containers with actual VExpressionStart/VExpressionEnd tokens. Do not alter directive quotes, internal operators, literal text, or malformed/missing token boundaries.
- **Fix policy:** Safely insert missing boundary spaces only; preserve comments, expression content, line endings, and multiline layout.
- **Source guidance:** Use template token-store boundaries including comments, following native implementation; reuse fitting existing helpers. Discuss shared-helper extraction before implementation.
- **Overlap:** No dedicated equivalent custom rule found during review. UI line-layout fixes already produce spaced interpolations and are compatible. Reconcile future repeated-token-spacing coverage without duplicate reporting.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<span>{{name}}</span>
```

**After**
```vue
<span>{{ name }}</span>
```


### 098. Ban repeated token spacing

- **Implementation status:** Written as [vue-templates-ban-repeated-token-spacing-P3.js](rules/general/vue-templates-ban-repeated-token-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/no-multi-spaces`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-multi-spaces.js`.
- **Custom filename:** `vue-templates-ban-repeated-token-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; Vue files across apps and shared packages. Check template token gaps and top-level SFC opening/closing tags; exclude script/style bodies.
- **Behavior/defaults:** Replace repeated same-line whitespace between adjacent checked tokens with one space. Include comments in template token traversal. Adopt ignoreProperties=false and ignoreEOLComments=false, so colon-adjacent spacing and gaps before end-of-line comments are not exempt.
- **Exceptions:** Preserve indentation, line breaks, literal/rendered text, attribute value contents, and token contents. This is token-gap formatting, not a global whitespace replacement.
- **Source guidance:** Native obtains the document fragment and template token store, traverses the template token list and other top-level block tag token lists. Its same-line test compares token start lines; do not blindly rewrite a gap crossing a newline after a multiline token. Require an actual same-line whitespace-only gap for safe correction. Use existing parser infrastructure; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix only eligible whitespace gaps; preserve valid syntax, comments, behavior, and line endings. Do not reconstruct tokens or alter expression values.
- **Overlap:** UI attribute layout helpers use single spaces and are compatible. No dedicated custom duplicate found during review. Rule 097 inserts missing mustache spaces; this rule may normalize excess token-gap spaces. Attribute-equals spacing has a separate zero-space policy: reconcile diagnostics without fix cycles. Preserve four-space indentation and approved attribute alignment on subsequent lines.
- **User extensions / unresolved questions:** None. Implementation deferred until review completes.

**Before**
```vue
<UserCard  name="Ada"  role="admin" />
```

**After**
```vue
<UserCard name="Ada" role="admin" />
```


### 099. Ban spaces around attribute equals

- **Implementation status:** Written as [html-elements-ban-spaces-around-attribute-equals-P3.js](rules/general/html-elements-ban-spaces-around-attribute-equals-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/no-spaces-around-equal-signs-in-attribute`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-spaces-around-equal-signs-in-attribute.js`.
- **Custom filename:** `html-elements-ban-spaces-around-attribute-equals-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; valued native-element and component attributes/directives in Vue templates across apps and shared packages.
- **Behavior:** Require no whitespace between the attribute key and equals sign or between equals sign and value. Include tabs and newlines in removable boundary whitespace. Attributes without values are exempt.
- **Boundaries:** Do not change JavaScript operators inside expressions, quoted value contents, or script/style bodies. Existing top-level script-tag formatting remains separately owned.
- **Source guidance:** Native VAttribute visitor reads the range between key.range[1] and value.range[0], compares it with its trimmed form, and replaces that gap. Reuse parser ranges and existing helpers; discuss new shared-helper extraction before implementation.
- **Fix policy:** Autofix whitespace around a recognized attribute assignment separator only, preserving value semantics, comments, valid syntax, and unrelated text. Skip malformed or uncertain ranges, including shorthand forms without a real equals sign.
- **Overlap:** Existing vue-scripts-require-opening-tag-format-P1.js covers top-level script tags separately. UI attribute formatting is compatible. Rule 098 reduces repeated gaps to one space; this rule removes assignment-boundary gaps entirely, so no inverse fix is introduced. Avoid redundant diagnostics where practical.
- **User extensions / unresolved questions:** None. Implementation deferred until the review completes.

**Before**
```vue
<input type = "text" :value = "name" />
```

**After**
```vue
<input type="text" :value="name" />
```


### 100. Ban shadowed template bindings

- **Implementation status:** Written as [vue-templates-ban-shadowed-bindings-P1.js](rules/general/vue-templates-ban-shadowed-bindings-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/no-template-shadow`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-template-shadow.js`.
- **Custom filename:** `vue-templates-ban-shadowed-bindings-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template local declarations across apps and shared packages.
- **Behavior/defaults:** Report v-for and slot bindings that reuse an enclosing template binding name or a recognized script/component binding. No allow-list exemptions. Track nested element scopes and restore the parent scope on exit; unrelated sibling declarations do not shadow each other.
- **Recognized script bindings:** Match native collection of defined global/module scope variables for script setup, defineProps prop names, and recognized Options API props/computed/data/asyncData/methods/setup properties. Native collects variables with definitions without a special type-only exemption; do not introduce one silently. Do not treat every arbitrary JavaScript object as component state.
- **Source guidance:** Native combines script-setup, defineProps, recognized Vue component, and template visitors; use existing scope/parser helpers. Discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Manually rename the inner declaration and its resolved references, preserving destructured property names and avoiding unrelated text replacement. Renaming requires judgment.
- **Overlap:** No existing custom shadow rule found during review. UI component conventions do not own binding-name scope. Reconcile any new equivalent coverage at implementation time.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<div v-for="item in items" :key="item.id">
    <List v-slot="{ item }">{{ item.name }}</List>
</div>
```

**After**
```vue
<div v-for="item in items" :key="item.id">
    <List v-slot="{ item: slotItem }">{{ slotItem.name }}</List>
</div>
```


### 101. Ban multiple component definitions

- **Implementation status:** Written as [vue-files-ban-multiple-component-definitions-P1.js](rules/general/vue-files-ban-multiple-component-definitions-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/one-component-per-file`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/one-component-per-file.js`.
- **Custom filename:** `vue-files-ban-multiple-component-definitions-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue component definitions within files covered by the workspace Vue rules, across apps and shared packages. Native detection itself is not limited by a .vue extension; retain that distinction when reconciling file scope.
- **Behavior:** Collect recognized component definitions using native component-detection knowledge. When more than one exists in a file, report each recognized component. Do not count imported components, arbitrary objects, or recognized mixin definitions. A normal script and script setup contributing to one SFC are not automatically separate components.
- **Source guidance:** Native uses executeOnVueComponent, excludes definition nodes classified as mixins by getVueComponentDefinitionType, and reports at Program:exit. Inspect these installed helpers before implementation rather than counting defineComponent text or objects. Reuse fitting architecture; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Move genuinely separate components into their own files and update imports/references manually, preserving templates, styles, exports, closures, and behavior. No automatic file extraction.
- **Overlap:** No equivalent custom rule found during review. This is independent from UI component usage/structure rules and from top-level SFC block ordering.
- **User extensions / unresolved questions:** None about behavior. Confirm custom discovery scope against native detection during implementation. Implementation deferred until review completes.

**Before — one file**
```javascript
const ChildCard = defineComponent({ /* child options */ })
export default defineComponent({ components: { ChildCard } })
```

**After — parent file**
```javascript
import ChildCard from './ChildCard.vue'

export default defineComponent({ components: { ChildCard } })
```

**After — ChildCard.vue**
```vue
<script>
import { defineComponent } from 'vue'

export default defineComponent({ /* child options */ })
</script>
```


### 102. Require camelCase prop names

- **Implementation status:** Written as [vue-props-require-camel-case-names-P1.js](rules/general/vue-props-require-camel-case-names-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/prop-name-casing`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/prop-name-casing.js`.
- **Custom filename:** `vue-props-require-camel-case-names-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue prop declarations across apps and shared packages, including supported runtime, type-based defineProps, and Options API declarations.
- **Behavior/defaults:** Adopt native camelCase policy with no ignoreProps exemptions. Check statically resolved prop names; skip unknown names. Retain installed native casing-checker semantics rather than inventing a new naming regex.
- **Boundaries:** Prop declaration names, not template attribute spelling. Consumers may use kebab-case attributes such as first-name for a firstName prop. Does not change permitted prop declaration styles or require inline TypeScript types.
- **Source guidance:** Native uses defineScriptSetupVisitor/onDefinePropsEnter, executeOnVue/getComponentPropsFromOptions, and casing.getChecker. Inspect/reuse fitting native helper knowledge and current architecture. Discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Rename declarations and affected references/consumers manually; do not perform an isolated public prop rename as an autofix.
- **Overlap:** No equivalent custom casing rule found during review. Compatible with template attribute hyphenation and UI prop declaration conventions.
- **User extensions / unresolved questions:** None. Implementation deferred until review completes.

**Before**
```javascript
defineProps({ 'first-name': String })
```

**After**
```javascript
defineProps({ firstName: String })
```

**Valid consumer usage**
```vue
<UserCard first-name="Ada" />
```


### 104. Require declared emitted events

- **Implementation status:** Written as [vue-scripts-require-declared-emitted-events-P1.js](rules/general/vue-scripts-require-declared-emitted-events-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/require-explicit-emits`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-explicit-emits.js`.
- **Custom filename:** `vue-scripts-require-declared-emitted-events-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue component event emissions in scripts and templates across apps and shared packages.
- **Behavior/defaults:** Require statically recognized emitted event names in emits/defineEmits. Adopt allowProps=false and ignoreMixins=false: an onX prop does not substitute for an event declaration, and having mixins does not exempt a component. Recognize supported runtime/type event declarations, instance $emit calls, scope-resolved setup emit functions/context.emit calls, and template $emit or recognized defineEmits binding calls.
- **Boundaries:** Skip unresolved dynamic event names and allow native unknown declaration entries rather than claiming exhaustive knowledge. Distinguish actual Vue emit bindings from unrelated or shadowed functions; template names must not accidentally match local slot/loop bindings. Do not invent validation for unknown event contracts.
- **Source guidance:** Native combines defineTemplateBodyVisitor, defineScriptSetupVisitor, defineVueVisitor, declaration extraction, getNameParamNode, and scope reference tracking. Reuse fitting helpers and parser services; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only; manually amend the event contract. Declaring an event changes listener fallthrough and can affect behavior. Native offers suggestions but no automatic fix; do not automatically insert declarations or rewrite unrelated functions.
- **Overlap:** No existing equivalent custom event-declaration rule found during review. Coordinate with approved defineEmits validity and declaration rules without removing their separate responsibilities.
- **User extensions / unresolved questions:** None. Implementation deferred until review completes.

**Before**
```vue
<script setup>
const emit = defineEmits([])

function save() {
    emit('saved')
}
</script>
```

**After**
```vue
<script setup>
const emit = defineEmits(['saved'])

function save() {
    emit('saved')
}
</script>
```


### 105. Require declared prop types

- **Implementation status:** Written as [vue-props-require-declared-types-P1.js](rules/general/vue-props-require-declared-types-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/require-prop-types`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-prop-types.js`.
- **Custom filename:** `vue-props-require-declared-types-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue props and defineModel declarations across apps and shared packages.
- **Behavior:** Reject array-only prop-name declarations, runtime empty prop definitions, empty type arrays, and direct function/arrow prop options. Runtime object options satisfy native policy when they have a qualifying type property or validator property; validator-only options are allowed. Nonempty constructor arrays are accepted. Unresolved runtime expressions are not automatically errors. This does not prove meaningful type safety.
- **Type-based declarations:** Native skips extracted type-based defineProps entries. Respect existing inline/named TypeScript conventions; do not mandate a different declaration style.
- **defineModel:** Require a type argument or qualifying runtime options. Missing options and empty options without type/validator fail; use native option-detection knowledge and preserve unresolved-expression boundaries.
- **Source guidance:** Native uses defineScriptSetupVisitor/onDefinePropsEnter/onDefineModelEnter and executeOnVue/getComponentPropsFromOptions. Inspect source optionHasType/objectHasType logic rather than imposing stricter unapproved validation. Reuse fitting helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Selecting a prop/model type or runtime validator requires knowledge of the component contract.
- **Overlap:** Consumer vue-props-require-inline-typescript-types-P1.js and vue-props-ban-runtime-arguments-P1.js already enforce stronger declaration form constraints. Avoid duplicate reports where these own the violation; this rule also covers model declarations and other recognized component prop declarations. No conflicting runtime-conversion autofix is authorized.
- **User extensions / unresolved questions:** None. Implementation deferred until review completes.

**Before**
```javascript
const model = defineModel()
```

**After**
```typescript
const model = defineModel<string>()
```


### 107. Require v-bind shorthand

- **Implementation status:** Written as [vue-templates-require-v-bind-shorthand-P1.js](rules/general/vue-templates-require-v-bind-shorthand-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/v-bind-style`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/v-bind-style.js`.
- **Custom filename:** `vue-templates-require-v-bind-shorthand-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template v-bind directives with arguments across apps and shared packages.
- **Behavior/defaults:** Adopt shorthand with sameNameShorthand=ignore. Require :prop instead of v-bind:prop; preserve arguments, dynamic arguments, modifiers, values, and expressions. Argumentless v-bind="object" remains unchanged. Both :id="id" and :id remain valid. Native dot property shorthand is accepted and must not lose its implicit prop semantics.
- **Source guidance:** Native visits bind directives with non-null arguments and removes only the longform directive-name token. Reuse template parser ranges and existing helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix the directive prefix only when its parsed range is reliable. Do not remove values, change modifiers, or rewrite unrelated syntax.
- **Overlap:** No existing equivalent custom rule found. JavaScript object explicit-key/value rules concern a different syntax and do not prohibit Vue directive shorthand. Compatible with attribute naming/spacing and binding validity rules.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<UserCard v-bind:name="name" />
```

**After**
```vue
<UserCard :name="name" />
```


### 108. Require kebab-case component event listeners

- **Implementation status:** Written as [vue-templates-require-kebab-case-component-events-P1.js](rules/general/vue-templates-require-kebab-case-component-events-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/v-on-event-hyphenation`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/v-on-event-hyphenation.js`.
- **Custom filename:** `vue-templates-require-kebab-case-component-events-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; statically named v-on/@ listeners on recognized custom components in Vue templates across apps and shared packages.
- **Behavior/defaults:** Adopt flat/recommended's always policy with autofix=true, no ignored names or tags. Convert uppercase-containing listener names using the native kebab-case converter. Native accepts already lowercase names, including lowercase underscore names; do not silently enforce a stricter alphabet. Preserve event prefixes such as update: and all modifiers/handler expressions.
- **Exceptions:** Skip native elements, unresolved/dynamic arguments, and argumentless listener maps. Native reports uppercase-containing names with underscores but withholds their autofix; preserve that boundary.
- **Source guidance:** Native uses isCustomComponent, VIdentifier.rawName, casing.getConverter, and replaces only the argument range. Reuse fitting parser/classification helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix supported listener-name casing only, preserving Vue component event matching and leaving child emitted-name declarations unchanged. Uncertain unsupported cases require manual correction.
- **Overlap:** No equivalent existing custom listener-casing rule found. Compatible with click-modifier requirements and event declaration checks; this controls consumer listener spelling, not emit declaration casing.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<UserCard @nameChanged="handleName" />
```

**After**
```vue
<UserCard @name-changed="handleName" />
```


### 109. Require v-on shorthand

- **Implementation status:** Written as [vue-templates-require-v-on-shorthand-P1.js](rules/general/vue-templates-require-v-on-shorthand-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/v-on-style`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/v-on-style.js`.
- **Custom filename:** `vue-templates-require-v-on-shorthand-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template v-on directives with arguments, on native elements and components across apps and shared packages.
- **Behavior/defaults:** Adopt shorthand: require @event instead of v-on:event. Preserve static/dynamic event arguments, modifiers, handlers, comments, and expressions. Argumentless v-on="listeners" remains unchanged.
- **Source guidance:** Native visits on directives with non-null arguments and replaces the v-on: prefix with @. Use reliable parser/source ranges and existing helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix the prefix only; do not add/remove modifiers, change event names, or rewrite handler bodies.
- **Overlap:** No equivalent existing custom rule found. Compatible with approved component event hyphenation and click modifier requirements: converting v-on:click.stop to @click.stop retains the required modifier. A plain click remains subject to the separate modifier rule.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<Button v-on:click.stop="save" />
```

**After**
```vue
<Button @click.stop="save" />
```


### 110. Require slot directive style

- **Implementation status:** Written as [vue-templates-require-slot-directive-style-P1.js](rules/general/vue-templates-require-slot-directive-style-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/v-slot-style`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/v-slot-style.js`.
- **Custom filename:** `vue-templates-require-slot-directive-style-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; Vue template slot directives across apps and shared packages.
- **Behavior/defaults:** Adopt atComponent=v-slot, default=shorthand, named=shorthand. Template default slots use #default; named slots use #name (including dynamic #[name]). Default slots directly on components use argumentless v-slot. Preserve binding expressions and contents.
- **Boundaries:** This controls directive spelling only. Do not relocate slots, invent bindings, or legalize invalid named-slot placement. Valid-v-slot and deprecated slot syntax have separate responsibilities.
- **Source guidance:** Native chooses policy from directive argument and containing element, then replaces only the directive-name-through-argument range. Missing default arguments become default when converting to shorthand. Reuse fitting parser/helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix reliable directive spelling ranges only; preserve modifiers, bindings, content, comments, and dynamic arguments. Invalid placement remains a separate diagnostic.
- **Overlap:** No equivalent custom style rule found during review. Compatible with approved slot validity checks and UI layout rules because only directive spelling changes.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<Card>
    <template v-slot:header>Title</template>
</Card>
<List v-slot:default="slotProps">{{ slotProps.item }}</List>
```

**After**
```vue
<Card>
    <template #header>Title</template>
</Card>
<List v-slot="slotProps">{{ slotProps.item }}</List>
```


### 113. Ban lone template elements

- **Implementation status:** Written as [vue-templates-ban-lone-template-elements-P1.js](rules/general/vue-templates-ban-lone-template-elements-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/no-lone-template`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-lone-template.js`.
- **Custom filename:** `vue-templates-ban-lone-template-elements-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; nested template elements whose parent is a VElement, across app/shared Vue templates. Top-level SFC template blocks are exempt.
- **Behavior/defaults:** Require a recognized structural or slot role. Native recognizes if, else, else-if, for, and slot directives; it also exempts its recognized legacy scope/slot-scope directive forms and static/bound slot attributes. Adopt ignoreAccessible=false: id/ref alone does not exempt a nested template. Ordinary class/style attributes and unrelated directives do not supply a structural role.
- **Boundaries:** Exemption here does not authorize syntax banned by another rule. In particular, v-else-if and deprecated slot syntax remain governed by their separate approved bans. Preserve native recognition semantics without implementing legacy compatibility features.
- **Source guidance:** Native visits nested template VStartTag nodes and inspects directive names/static attribute keys. Reuse existing template parser helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Manually remove an unnecessary wrapper or supply the genuinely intended structural/slot behavior. Unwrapping may change rendering, attributes, references, and scope; never blindly delete tags.
- **Overlap:** No equivalent custom rule found during review. Distinct from slot validity and content layout; top-level SFC structure rules remain separate.
- **User extensions / unresolved questions:** None. 

**Before**
```vue
<div>
    <template>
        <span>Hello</span>
    </template>
</div>
```

**After**
```vue
<div>
    <span>Hello</span>
</div>
```


### 114. Ban multiple and spread slot arguments

- **Implementation status:** Written as [vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js](rules/general/vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/no-multiple-slot-args`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-multiple-slot-args.js`.
- **Custom filename:** `vue-scripts-ban-multiple-and-spread-slot-arguments-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue instance slot-function calls in scripts across apps and shared packages.
- **Behavior:** Report calls with more than one argument and calls whose first argument is a spread. Zero arguments and one ordinary argument are allowed. This is argument-count/spread validation, not enforcement that every argument is an object literal.
- **Detection boundaries:** Native begins with this.$slots slot member references (also recognizes legacy this.$scopedSlots), following simple identifier declarations/assignments via scope-resolved read references. Passing a slot function to another function is not itself invoking the slot. Do not claim exhaustive useSlots()/setup-context slot detection. Do not add legacy compatibility work.
- **Source guidance:** Inspect native defineVueVisitor, isThis, skipChainExpression, getStaticPropertyName, findVariable/getScope, and reference traversal. Reuse suitable helpers and guard alias traversal against cycles and reassignment ambiguity. Discuss shared-helper extraction before implementation.
- **Fix policy:** Report only. Manually consolidate intended values into one props object and reconcile the receiving slot contract; do not guess property names or rewrite calls automatically.
- **Overlap:** No equivalent existing custom rule found. Distinct from template slot validity and slot-directive spelling. Existing explicit object key/value convention is reflected in the example.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
this.$slots.default(item, index)
```

**After**
```javascript
this.$slots.default({ item: item, index: index })
```


### 115. Require optional defaulted props

- **Implementation status:** Written as [vue-props-require-optional-defaulted-props-P1.js](rules/general/vue-props-require-optional-defaulted-props-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/no-required-prop-with-default`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-required-prop-with-default.js`.
- **Custom filename:** `vue-props-require-optional-defaulted-props-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized runtime and type-based Vue prop declarations across apps and shared packages.
- **Behavior:** Props with recognized defaults must be optional. Runtime object props are reported when a default property or recognized external default exists and their required value is a statically truthy literal. Typed required props are reported when a default is recognized through withDefaults or props destructuring.
- **Boundaries:** Native skips computed typed members and getter/setter TSMethodSignature cases. Do not infer defaults through unknown expressions or treat every dynamic required flag as true. Runtime defaults include explicitly present default properties regardless of their value.
- **Source guidance:** Native uses getComponentPropsFromOptions, defineScriptSetupVisitor, getWithDefaultsPropExpressions, getDefaultPropExpressionsForPropsDestructure, and static property detection. Reuse fitting helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only, matching native autofix=false. Manually remove required:true/change it to false or mark the typed prop optional after reviewing the public contract. Do not automatically weaken requiredness.
- **Overlap:** Complements approved 103, which requires defaults for recognized optional nonboolean props. No equivalent existing custom rule found. The existing consumer withDefaults ban and runtime-argument restrictions are separate declaration-style constraints; this approval does not remove them or mandate withDefaults.
- **User extensions / unresolved questions:** None. 

**Before**
```typescript
withDefaults(defineProps<{
    label: string
}>(), {
    label: 'Untitled',
})
```

**After**
```typescript
withDefaults(defineProps<{
    label?: string
}>(), {
    label: 'Untitled',
})
```


### 118. Ban redundant this in templates

- **Implementation status:** Written as [vue-templates-ban-redundant-this-P1.js](rules/general/vue-templates-ban-redundant-this-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `vue/this-in-template`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/this-in-template.js`.
- **Custom filename:** `vue-templates-ban-redundant-this-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; component-context member accesses in Vue template expressions across apps and shared packages. Script this usage is outside scope.
- **Behavior/defaults:** Adopt native never policy: replace redundant this.name with name where the member name is statically known and eligible as a direct identifier. Supported static computed access may likewise become a direct name. This is not a blanket ban on every ThisExpression.
- **Exceptions:** Skip standalone this, unresolved dynamic member names, reserved names, names starting with a digit or containing unsupported identifier characters under the native check, and names shadowed by enclosing/current template loop or slot variables. Preserve scope by tracking element entry/exit. Keep uncertain optional-chain/comment cases manual rather than losing semantics or comments.
- **Source guidance:** Native uses defineTemplateBodyVisitor, template variables, getStaticPropertyName, and its reserved-name set, replacing the whole supported member expression. Reuse existing parser/scope helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix only when direct-name replacement preserves binding resolution, syntax, comments, and behavior. Do not remove this from scripts or rewrite arbitrary computed accesses.
- **Overlap:** No equivalent existing custom rule found. Template shadowing checks remain independent; never rely on another rule eventually renaming a shadowed binding to justify an unsafe fix. Compatible with method-reference click handler requirements.
- **User extensions / unresolved questions:** None. Items 096 and 111 remain deferred in TODO.md; no rule code written during this review.

**Before**
```vue
<span>{{ this.name }}</span>
```

**After**
```vue
<span>{{ name }}</span>
```


## Stylistic recommended review — 5.10.0

Separate review queue: `/Users/christopher/Projects/workspace/shared/tooling/eslint/stylistic-rules.md`. Scope: 65 recommended rules, including 14 JSX rules automatically rejected by standing user instruction. S-prefixed approvals below are independent of Vue numbering. No rule implementation during this review; preserve existing Vue decisions and deferred tasks. Do not enable native presets or run tests/checks. Each approved specification records its behavior, naming, boundaries, and source for later implementation.

### S001. Ban inner array bracket spacing

- **Implementation status:** Written as [js-arrays-ban-inner-bracket-spacing-P3.js](rules/general/js-arrays-ban-inner-bracket-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”, including the proposed arrays naming subject.
- **Native source:** `@stylistic/array-bracket-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/array-bracket-spacing.js`. Preset settings in dist/configs.js.
- **Custom filename:** `js-arrays-ban-inner-bracket-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Add arrays to the js subject allowlist in rules/meta/eslint-rules-require-subject-P1.js when implementing. No authority changes during review.
- **Priority/scope:** P3; parsed JavaScript/TypeScript array expressions and array destructuring patterns, including applicable Vue script syntax. Do not apply to arbitrary square-bracket text, computed property access, tuple types, or string contents. Template expression coverage must use the existing Vue-aware traversal architecture if applicable; native rule itself uses ordinary AST visitors.
- **Behavior/defaults:** Adopt never with no singleValue, objectsInArrays, or arraysInArrays exceptions. Remove whitespace immediately inside array brackets only when adjacent tokens are on the same line. Multiline boundaries remain unchanged. Preserve interior comma spacing and element text. Empty-array opening gaps are covered; do not invent a requirement to expand empty arrays.
- **Source guidance:** Native validates ArrayExpression and ArrayPattern tokens, handles a destructuring type annotation when locating the closing bracket, and compares adjacent token lines. Reuse fitting existing token/source helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix eligible whitespace only. Preserve comments, line endings, multiline layout, type annotations, and behavior. Do not delete non-whitespace tokens or normalize array contents.
- **Overlap:** No existing equivalent custom array-bracket rule found during review. Distinct from object spacing, computed member spacing, and indentation.
- **User extensions / unresolved questions:** None. No rule code written during review.

**Before**
```javascript
const items = [ first, second ]
const [ selected ] = items
```

**After**
```javascript
const items = [first, second]
const [selected] = items
```


### S002. Require as-needed arrow parentheses

- **Implementation status:** Written as [js-functions-require-as-needed-arrow-parentheses-P1.js](rules/general/js-functions-require-as-needed-arrow-parentheses-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/arrow-parens`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/arrow-parens.js`.
- **Custom filename:** `js-functions-require-as-needed-arrow-parentheses-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; parsed JavaScript/TypeScript arrow functions, including applicable Vue script syntax. Parenthesis tokens change, so this is P1 rather than whitespace P3.
- **Behavior/defaults:** Adopt recommended as-needed with requireForBlockBody=true. Remove optional parentheses around one plain identifier parameter for expression-bodied arrows. Require parentheses around the single parameter of block-bodied arrows. Preserve syntax-required parentheses for zero/multiple parameters, destructuring, defaults/rest parameters, and typed/optional parameters or return types.
- **Exceptions:** Preserve parameter parentheses containing comments or unexpected preceding tokens such as type parameters. Do not strip parentheses where doing so changes parsing. Native removal only applies to one Identifier with no optional flag/typeAnnotation, no returnType, no enclosed comments, and the expected opening-token position.
- **Source guidance:** Native token helpers locate parameter parentheses, inspect comments, and use canTokensBeAdjacent to preserve necessary separation after async or neighboring tokens. Reuse fitting existing helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix safe insertion/removal of parameter parentheses only. Preserve comments, types, async behavior, surrounding token separation, bodies, and values.
- **Overlap:** Existing js-functions-ban-arrow-syntax-P1.js permits Vue computed getters/setters, so this rule applies usefully to those exceptions. It does not permit arrows elsewhere or override that ban. Avoid redundant formatting work on arrows being removed by the owning syntax rule where practical.
- **User extensions / unresolved questions:** None. No rule implementation during review.

**Before**
```javascript
const value = computed((previous) => previous ?? 0)
```

**After**
```javascript
const value = computed(previous => previous ?? 0)
```

**Block bodies retain parentheses**
```javascript
const value = computed((previous) => {
    return previous ?? 0
})
```


### S003. Require arrow spacing

- **Implementation status:** Written as [js-functions-require-arrow-spacing-P3.js](rules/general/js-functions-require-arrow-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/arrow-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/arrow-spacing.js`.
- **Custom filename:** `js-functions-require-arrow-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed JavaScript/TypeScript arrow functions, TSFunctionType and TSConstructorType nodes, including applicable Vue script syntax. Not arbitrary => text in strings/comments.
- **Behavior/defaults:** Adopt before=true and after=true. Require whitespace between the arrow token and its immediately adjacent tokens, including comments. Insert one space where absent. Existing whitespace, including newlines or multiple spaces, satisfies this rule; do not normalize it.
- **Source guidance:** Native finds the arrow token before an arrow body or within the returnType of a function/constructor type, then inspects adjacent tokens including comments with sourceCode.isSpaceBetween. Reuse existing parser/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Safely insert missing spaces immediately before/after the arrow token only; preserve comments, line endings, parameters, type annotations, and body semantics.
- **Overlap:** No existing equivalent custom spacing rule found. Compatible with the computed-arrow exceptions to js-functions-ban-arrow-syntax-P1.js and approved S002 parameter parentheses. Does not authorize otherwise banned arrow functions or affect function-type validity.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const value = computed(previous=>previous ?? 0)
```

**After**
```javascript
const value = computed(previous => previous ?? 0)
```


### S004. Require inner block spacing

- **Implementation status:** Written as [js-statements-require-inner-block-spacing-P3.js](rules/general/js-statements-require-inner-block-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/block-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/block-spacing.js`.
- **Custom filename:** `js-statements-require-inner-block-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed BlockStatement, StaticBlock, and SwitchStatement nodes in applicable JavaScript/TypeScript and Vue script syntax. Includes function and control-flow bodies; not object literals, class bodies generally, or arbitrary brace text.
- **Behavior/defaults:** Adopt always. Require whitespace after the opening brace/before the closing brace only when the neighboring content token is on that same line. Existing whitespace satisfies the rule; do not normalize multiple spaces. Skip empty {} blocks. Preserve multiline boundaries. Comments count as neighboring tokens and must remain intact.
- **Source guidance:** Native locates the first opening brace and final closing brace, checks adjacency including comments, and validates same-line spacing. Reuse existing token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Insert a missing space at eligible boundaries only. Do not move code, expand blocks, delete comments, or change line endings.
- **Overlap:** No equivalent custom inner-block-spacing rule found. Independent of multiline-if expansion and brace-placement rules. Their multiline boundaries remain valid without adding padding; this rule does not authorize single-line blocks where other rules prohibit them.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
function save() {persist()}
```

**After**
```javascript
function save() { persist() }
```


### S005. Require same-line block continuations

- **Implementation status:** Written as [js-statements-require-same-line-block-continuations-P3.js](rules/general/js-statements-require-same-line-block-continuations-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User rejected Stroustrup, explicitly requested `} else {`, then approved the revised 1tbs proposal with “go”.
- **Native source:** `@stylistic/brace-style`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/brace-style.js`.
- **Custom filename:** `js-statements-require-same-line-block-continuations-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; applicable JavaScript/TypeScript block, class, switch, static block, and TS module block brace placement, including Vue scripts. Follow native block visitor exclusions for standalone statement-list blocks. Not object-literal or interface brace formatting.
- **Behavior:** Use 1tbs with allowSingleLine=true, overriding recommended stroustrup. Opening braces stay on the same line as their controlling declaration/statement. Require else, catch, and finally on the same line as the preceding closing brace. Nonempty multiline blocks place body content below the opening brace and the closing brace below the final body token. Entirely single-line blocks remain allowed subject to other rules.
- **Fix policy:** Autofix whitespace only where valid syntax, comments, line endings, and line-sensitive directives remain intact. Do not erase intervening comments or join across a line comment unsafely; report manual correction if necessary. Preserve lexical scope, branch relationships, and evaluation behavior.
- **Source guidance:** Native validateCurlyPair and validateCurlyBeforeKeyword plus safeReplaceTextBetween provide detection and safe gap-replacement foundations. Reuse existing if-formatting ownership where appropriate; discuss shared-helper extraction before implementation.
- **Overlap:** Existing js-ifs-require-multiline-when-over-60-characters-P1.js partially overlaps by expanding long single-line chains; retain that stricter limit and coordinate its helper output with 1tbs so fixes converge. Approved S004 adds inner spaces in permitted single-line blocks; it does not conflict with multiline placement. No separate complete custom brace-style rule found during review.
- **User extension:** Same-line `} else {`, `} catch (...) {`, and `} finally {` are required. Do not revert to native recommended Stroustrup. This does not authorize else-if chains banned by a separate rule.
- **Unresolved questions:** None about policy. 

**Before**
```javascript
if (ready) {
    save()
}
else {
    cancel()
}
```

**After**
```javascript
if (ready) {
    save()
} else {
    cancel()
}
```


### S006. Require multiline trailing commas

- **Implementation status:** Written as [js-statements-require-multiline-trailing-commas-P3.js](rules/general/js-statements-require-multiline-trailing-commas-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/comma-dangle`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/comma-dangle.js`.
- **Custom filename:** `js-statements-require-multiline-trailing-commas-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; moved into the final layout pass so newly expanded array/object literals receive commas in the same run. Supported JavaScript/TypeScript comma-delimited constructs include arrays/objects and patterns, named imports/exports and import attributes, function parameter/argument lists, supported dynamic imports, enums, generics, and tuples. Applicable Vue script syntax is included; not commas inside text/comments.
- **Behavior/defaults:** Adopt recommended always-multiline. Require a trailing comma when the closing delimiter is on a later line than the final item/trailing token; forbid it when the closing delimiter shares that line. Merely having earlier lines in the construct does not require a comma. Empty lists have no comma requirement.
- **Exceptions:** Preserve array holes and skip missing final elements. Never add forbidden commas after RestElement. Respect parser/language-version syntax availability and native supported-node boundaries. Native retains grammar-disambiguating single-generic TSX commas; rejecting JSX-specific rules does not authorize syntax-breaking edits if such a file is encountered. Do not add legacy compatibility features.
- **Source guidance:** Native normalizes the string option across categories, locates final items and closing delimiters, and distinguishes missing required commas from prohibited trailing commas. Read remaining type-specific visitors before implementation; reuse suitable parser/token helpers. Discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix only the trailing comma token, preserving comments, line endings, array shape, syntax, and semantics. Do not add newlines or reformat list items. Unknown or unsafe syntax stays manual.
- **Overlap:** No equivalent existing custom trailing-comma rule found. Existing single-line import formatting determines layout; this rule then removes any optional trailing comma in that resulting same-line list. Coordinate sequencing with layout rules so fixes converge.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const options = {
    name: 'Ada',
    active: true
}
const items = [first, second,]
```

**After**
```javascript
const options = {
    name: 'Ada',
    active: true,
}
const items = [first, second]
```


### S007. Require comma spacing

- **Implementation status:** Written as [js-statements-require-comma-spacing-P3.js](rules/general/js-statements-require-comma-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/comma-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/comma-spacing.js`.
- **Custom filename:** `js-statements-require-comma-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed JavaScript/TypeScript comma tokens, including applicable Vue script syntax. Do not operate on literal comma characters inside strings, comments, or template text.
- **Behavior/defaults:** Adopt before=false and after=true. Remove whitespace before a comma when the previous token is on the same line; require whitespace after a comma when the following eligible token is on the same line. Existing multiple spaces after a comma satisfy this rule; normalization belongs elsewhere. Preserve newline boundaries.
- **Exceptions:** Do not require post-comma spacing before closing parentheses/brackets/braces. Native exempts recognized sparse-array/pattern hole commas, adjacent comma boundaries, and trailing commas in TSTypeParameterDeclaration. Preserve array holes and generic parsing. Comments participate as adjacent tokens and must remain intact.
- **Source guidance:** Native gathers ignored commas from array/pattern elements and type parameters, then examines sourceCode.tokensAndComments at Program:exit. Reuse token-aware existing architecture; discuss shared-helper extraction before implementing.
- **Fix policy:** Remove only eligible same-line whitespace before commas and insert one missing space after them. Preserve comments, newlines, token values, syntax, and behavior.
- **Overlap:** No equivalent existing custom comma-spacing rule found. Approved S006 controls whether trailing commas exist, not their spacing. Comma-placement and indentation rules own line layout; coordinate without moving commas here.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const items = [first ,second]
save(name ,value)
```

**After**
```javascript
const items = [first, second]
save(name, value)
```


### S008. Require line-ending commas

- **Implementation status:** Written as [js-statements-require-line-ending-commas-P2.js](rules/general/js-statements-require-line-ending-commas-P2.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/comma-style`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/comma-style.js`.
- **Custom filename:** `js-statements-require-line-ending-commas-P2.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P2; comma placement in native-supported JavaScript/TypeScript lists, including applicable Vue scripts. Covers declarations, arrays/objects and patterns, parameters/arguments, imports/exports and attributes, sequence expressions, and supported TypeScript lists/signatures/members. Not literal punctuation in comments or strings.
- **Behavior/defaults:** Adopt last with no configured node exceptions. Place a comma beside the preceding item rather than at the start of the next line; reject commas stranded between two line breaks. Same-line lists remain valid. Do not require an optional trailing comma merely to satisfy this rule.
- **Exceptions/boundaries:** Preserve sparse-array holes, leading elisions, and native adjacent-comma handling. Use list-aware extraction to avoid treating nested expression commas as separators of an outer list. Native skips special leading-hole/adjacent-comma boundaries rather than deleting elisions.
- **Source guidance:** Native extractCommaTokens and validateCommaItemSpacing provide list-aware traversal and comment handling. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix only safe comma relocation, preserving surrounding comments, line endings, array shape, syntax, and evaluation order. Do not copy native newline removal blindly where line comments or line-sensitive directives could change meaning; uncertain cases remain manual.
- **Overlap:** No equivalent existing custom comma-placement rule found. S006 controls trailing comma presence; S007 controls adjacent spacing. Coordinate with import/list layout and indentation rules without opposing fixes.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const items = [
    first
    , second,
]
```

**After**
```javascript
const items = [
    first,
    second,
]
```


### S009. Ban inner computed-property spacing

- **Implementation status:** Written as [js-objects-ban-inner-computed-property-spacing-P3.js](rules/general/js-objects-ban-inner-computed-property-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/computed-property-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/computed-property-spacing.js`.
- **Custom filename:** `js-objects-ban-inner-computed-property-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; computed object properties/member accesses, computed class methods/fields/accessors, and TypeScript indexed-access types in applicable JavaScript/TypeScript and Vue scripts. Not array literal/pattern brackets or arbitrary square-bracket text.
- **Behavior/defaults:** Adopt never with enforceForClassMembers=true. Remove same-line whitespace immediately after [ and before ] surrounding the computed key/index. Preserve multiline boundaries and spacing inside the expression itself. Comments are adjacent tokens and must remain intact.
- **Source guidance:** Native visits Property and MemberExpression with computed=true, TSIndexedAccessType, and computed MethodDefinition/PropertyDefinition/AccessorProperty nodes. It finds brackets surrounding the key/property/indexType and uses adjacent tokens including comments. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Remove only eligible whitespace between a bracket and its adjacent token. Preserve comments, line endings, expression evaluation, and valid optional-member syntax. Do not reconstruct expressions.
- **Overlap:** No existing equivalent custom rule found. S001 applies to arrays/patterns; this rule owns computed-property/index brackets. Separate namespaces avoid duplicate reporting.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const value = source[ key ]
const record = { [ key ]: value }
```

**After**
```javascript
const value = source[key]
const record = { [key]: value }
```


### S010. Require dots before property names

- **Implementation status:** Written as [js-objects-require-dots-before-property-names-P2.js](rules/general/js-objects-require-dots-before-property-names-P2.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/dot-location`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/dot-location.js`.
- **Custom filename:** `js-objects-require-dots-before-property-names-P2.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P2; supported noncomputed property accesses and qualified names in JavaScript/TypeScript, including applicable Vue script syntax. Native also visits MetaProperty, TSQualifiedName, TSImportType with qualifiers, and JSXMemberExpression; JSX-specific expansion is not requested under the standing JSX exclusion.
- **Behavior/defaults:** Adopt property, overriding the native standalone default object as the recommended preset does. Keep the access punctuation on the same line as its property name. Do not force multiline access or change already valid same-line chains. Computed bracket access is outside scope.
- **Source guidance:** Native gets the property/right/qualifier and its preceding punctuation token, then moves that token immediately before the property. Reuse existing parser/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix safe token relocation only. Preserve optional-chain token semantics, comments, line endings, syntax, and evaluation order. Keep uncertain comment/line-directive cases manual. Do not convert computed access to dot access or rename properties.
- **Overlap:** No equivalent existing custom rule found. Distinct from inner computed-property spacing and property whitespace rules. Coordinate indentation after movement without requiring new line breaks.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const name = user.
    profile.
    name
```

**After**
```javascript
const name = user
    .profile
    .name
```


### S011. Require a final newline

- **Implementation status:** Written as [general-files-require-final-newline-P3.js](rules/general/general-files-require-final-newline-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”, including the proposed files naming subject and line-ending preservation.
- **Native source:** `@stylistic/eol-last`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/eol-last.js`.
- **Custom filename:** `general-files-require-final-newline-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Add files to the general subject allowlist in rules/meta/eslint-rules-require-subject-P1.js when implementing. No authority changes during review.
- **Priority/scope:** P3; nonempty text files actually processed by the ESLint configuration, including whole Vue SFC source. Do not claim coverage of arbitrary non-linted languages or split Vue scripts/templates into separate virtual-file newline policies.
- **Behavior:** Require a final newline. Empty files are exempt. An existing final LF or CRLF satisfies the requirement. Do not remove extra blank lines, trim trailing spaces, or rewrite existing line endings.
- **Native distinction:** Native always appends LF in always mode. The approved custom behavior preserves the file's established line-ending style (CRLF where used, otherwise LF); no broad newline normalization. Deprecated unix/windows options are not requested.
- **Source guidance:** Native reads sourceCode.text, ignores empty/nontext sources, and reports at EOF using getLocFromIndex. Reuse existing source/line-ending helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Append only the missing final newline. Preserve file contents and valid syntax. Avoid doubling CR when completing an existing trailing CR; do not rewrite mixed endings across the file.
- **Overlap:** No equivalent existing custom rule found. Extra-empty-line and trailing-space rules have separate responsibilities. Coordinate EOF handling to avoid adding/removing the same newline repeatedly.
- **User extensions / unresolved questions:** None. 

**Before** (`[EOF]` is explanatory, not source text)
```text
const ready = true[EOF]
```

**After** (`⏎` denotes a newline)
```text
const ready = true⏎
[EOF]
```


### S012. Require generator-star spacing

- **Implementation status:** Written as [js-functions-require-generator-star-spacing-P3.js](rules/general/js-functions-require-generator-star-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/generator-star-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/generator-star-spacing.js`.
- **Custom filename:** `js-functions-require-generator-star-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; generator function declarations, expressions, and object/class methods in applicable JavaScript/TypeScript and Vue scripts. Not multiplication, import stars, or yield delegation.
- **Behavior/defaults:** Adopt recommended before=false, after=true with no named/anonymous/method/shorthand overrides. Require function* name, and whitespace after the generator star. Native does not check spacing before a method's star when the star is its first token; never remove surrounding member indentation under this rule. Async generator method modifiers retain valid separation and semantics.
- **Source guidance:** Native detects generator=true, locates the star on the function or owning method, and selects named/anonymous/method/shorthand mode. Reuse fitting token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix safe whitespace gaps only. Preserve comments and line-sensitive syntax; unlike a blind native range deletion, never delete comments between function/modifier and star. Existing whitespace after the star satisfies the policy rather than requiring normalization to exactly one space. Unsafe comment or newline changes remain manual.
- **Overlap:** No equivalent custom generator-star rule found. Function parenthesis spacing and yield-star spacing are separate responsibilities. This rule does not change whether generator functions are allowed by other rules.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
function *items() {
    yield 1
}
```

**After**
```javascript
function* items() {
    yield 1
}
```


### S013. Require four-space indentation

- **Implementation status:** Written as [js-statements-require-four-space-indentation-P3.js](rules/general/js-statements-require-four-space-indentation-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following the four-space proposal.
- **Native source:** `@stylistic/indent`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/indent.js`. Preset customization defaults in dist/configs.js:205 onward.
- **Custom filename:** `js-statements-require-four-space-indentation-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; native-supported JavaScript/TypeScript AST indentation, including Vue scripts. Vue template markup is separately owned by approved Vue item 092. Do not format string/template-literal contents as code indentation or expand into unrelated languages.
- **Behavior:** Four spaces per level, overriding the recommended width of two. Retain preset ArrayExpression=1, CallExpression.arguments=1, FunctionDeclaration/FunctionExpression body=1/parameters=1/returnType=1, ImportDeclaration=1, MemberExpression=1, ObjectExpression=1, outerIIFEBody=1, SwitchCase=1, VariableDeclarator=1, flatTernaryExpressions=false, offsetTernaryExpressions=true, ignoreComments=false. Set tabLength=4 consistently with the approved width. Preserve native defaults for remaining settings.
- **Exceptions/boundaries:** Retain preset ignoredNodes=[TSUnionType, TSIntersectionType]; binary/type continuation indentation is reviewed separately as S014. Respect native unknown-node handling and syntactic exceptions rather than asserting every physical line is one AST nesting level. JSX-specific expansion is not requested under the standing exclusion.
- **Source guidance:** Study the installed offset/token-based indentation implementation and existing workspace formatters before implementing. Do not replace it with a naive line-prefix regex or brace counter. Reuse fitting installed/native knowledge and helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix indentation only where parsed ownership is known, preserving comments, literal contents, line endings, and semantics. Do not create/remove line breaks or change brace style. Preserve relative formatting of comment contents where required by the native implementation.
- **Overlap:** Existing if-formatting, prop-formatting, and layout helpers produce indentation in limited scopes. Reconcile them with four spaces so no fixes compete. Keep Vue template indentation separately owned. No dedicated complete general JS/TS indentation rule found during review.
- **User extension:** Four spaces, not recommended two. This overrides the preset width without silently changing other approved formatting policies.
- **Unresolved questions:** Detailed native node support and ownership reconciliation remain implementation work; no change to the agreed width. 

**Before**
```javascript
function save() {
  if (ready) {
    persist()
  }
}
```

**After**
```javascript
function save() {
    if (ready) {
        persist()
    }
}
```


### S014. Require four-space operator continuation indentation

- **Implementation status:** Written as [js-statements-require-four-space-operator-continuation-indentation-P3.js](rules/general/js-statements-require-four-space-operator-continuation-indentation-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go” following the four-space proposal.
- **Native source:** `@stylistic/indent-binary-ops`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/indent-binary-ops.js`.
- **Custom filename:** `js-statements-require-four-space-operator-continuation-indentation-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; multiline BinaryExpression, LogicalExpression, TSUnionType, and TSIntersectionType nodes in applicable JS/TS and Vue scripts.
- **Behavior:** Use four-space steps rather than preset two. Follow native context-sensitive continuation indentation: add a level when an expression begins from a declaration/assignment or qualifying opener; align subsequent continuation lines and adjust when closing parentheses leave a nesting level. Do not blindly add four spaces for every nested binary AST node. Skip same-line expressions/operands.
- **Source guidance:** Native examines token positions, line-leading keywords, assignment/opening tokens, type alias context, and parenthesis balance; caches planned line indents so chains converge. Inspect and reuse this knowledge through existing parsing/token architecture. Discuss shared-helper extraction before implementing.
- **Fix policy:** Replace leading indentation only. Do not move operators, create line breaks, rewrite expressions, change comments/literal contents, or alter evaluation. Preserve line endings and treat uncertain node boundaries conservatively.
- **Overlap:** S013 excludes TSUnionType/TSIntersectionType and is complemented here. Reconcile overlapping binary/logical expression indentation with S013 so one policy owns each line and fixes do not fight. No existing dedicated custom binary-continuation rule found.
- **User extension:** Four-space steps, consistent with S013. Operator position is a separate later review item.
- **Unresolved questions:** Implementation must reconcile ownership with S013; no change to the agreed four-space behavior. 

**Before**
```javascript
const total = first
+ second
+ third
```

**After**
```javascript
const total = first
    + second
    + third
```


### S015. Require property colon spacing

- **Implementation status:** Written as [js-objects-require-property-colon-spacing-P3.js](rules/general/js-objects-require-property-colon-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/key-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/key-spacing.js`.
- **Custom filename:** `js-objects-require-property-colon-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; recognized object-expression/pattern property colons, import/export attribute entries, and supported TypeScript property/index annotations in type literals, interfaces, and class bodies, including applicable Vue scripts. Not every colon character, ternary operators, labels, or string contents.
- **Behavior/defaults:** beforeColon=false, afterColon=true, native strict mode, no alignment or ignored-node overrides. Require no space before and one space after eligible property colons. Do not align keys/values into columns. Apply native single/multiline and comment-sensitive boundaries rather than flattening multiline values.
- **Source guidance:** Native uses property detection, token boundaries, and separate supported TypeScript member checks. Inspect complete source before implementing; reuse fitting helpers. Discuss shared-helper extraction before implementation.
- **Fix policy:** Safely edit eligible whitespace gaps only, preserving comments, line endings, values/types, optional markers, and multiline expression semantics. Do not reconstruct properties or rename keys.
- **Overlap:** No equivalent existing custom rule found. Existing props member layout owns line placement; this rule owns colon gaps. Reconcile upcoming type-annotation-spacing coverage so overlapping annotations have consistent diagnostics/fixes.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const user = {
    name :  'Ada',
    active:true,
}
```

**After**
```javascript
const user = {
    name: 'Ada',
    active: true,
}
```


### S016. Require keyword spacing

- **Implementation status:** Written as [js-statements-require-keyword-spacing-P3.js](rules/general/js-statements-require-keyword-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/keyword-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/keyword-spacing.js`.
- **Custom filename:** `js-statements-require-keyword-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; native-supported keyword positions in parsed JavaScript/TypeScript, including applicable Vue scripts. Not keyword-like text inside strings/comments or arbitrary property names.
- **Behavior/defaults:** before=true, after=true, no keyword-specific overrides. Require whitespace around keywords at the syntax/token boundaries recognized by native detection, such as if (, } else {, and catch (. Existing whitespace satisfies the rule; preserve line breaks and do not normalize existing multiple spaces.
- **Boundaries:** Follow native handling of contextual keywords and punctuation exclusions, including template-expression delimiters and positions owned by other rules. Do not implement as a global keyword regex. Read the full native visitor set before implementing.
- **Source guidance:** Native keyword/token classification, same-line checks, ignored-token tracking, and specialized syntax visitors provide the detection foundation. Reuse fitting existing helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Insert missing spaces only, preserving comments, line endings, valid token separation, and semantics. Do not move keywords or braces between lines.
- **Overlap:** No equivalent custom keyword-spacing rule found. Compatible with approved S005 1tbs continuation placement, S004 inner block spacing, and function/generator spacing, which own different token boundaries. Existing if-formatting may produce the same spacing without owning general keyword coverage.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
if(ready) {
    save()
}else{
    cancel()
}
```

**After**
```javascript
if (ready) {
    save()
} else {
    cancel()
}
```


### S017. Require blank lines after multiline class members

- **Implementation status:** Written as [js-classes-require-blank-lines-after-multiline-members-P3.js](rules/general/js-classes-require-blank-lines-after-multiline-members-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** The existing function-spacing rule owns boundaries adjacent to function-valued class members; this rule supplies the remaining multiline-member coverage.

- **Approval:** Explicitly approved with “go”, including the proposed classes subject.
- **Native source:** `@stylistic/lines-between-class-members`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/lines-between-class-members.js`.
- **Custom filename:** `js-classes-require-blank-lines-after-multiline-members-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Add classes to the js subject allowlist when implementing; no naming-authority edits during review.
- **Priority/scope:** P3; adjacent class members in applicable JavaScript/TypeScript and Vue scripts. Not object members, interfaces, or arbitrary statements.
- **Behavior/defaults:** Adopt always with exceptAfterSingleLine=true and native exceptAfterOverload=true. Require a blank line between a multiline member and its next member. Single-line preceding members do not create a requirement under this rule. Preserve native overload grouping and comment-aware padding boundaries. No extra padding against enclosing class braces.
- **Source guidance:** Native ClassBody traversal filters recognized overload signatures, checks boundary tokens including semicolon placement, and tracks attached comments. Reuse existing function-spacing/comment helpers where suitable; discuss shared-helper extraction before implementation.
- **Fix policy:** Insert missing blank-line whitespace only when comment ownership and line-sensitive directive targets are preserved. Keep docs attached to their member; ambiguous boundaries remain manual. Preserve line endings and avoid deleting existing blank lines.
- **Overlap:** Existing js-functions-require-blank-lines-around-them-P3.js already covers methods more strictly, including single-line methods. Do not weaken it. Added behavior primarily covers multiline non-function fields and other class members; consolidate duplicate method reports while retaining the stricter existing rule.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
class Store {
    options = {
        enabled: true,
    }
    count = 0
}
```

**After**
```javascript
class Store {
    options = {
        enabled: true,
    }

    count = 0
}
```


### S019. Require layout-based member delimiters

- **Implementation status:** Written as [js-interfaces-require-layout-based-member-delimiters-P1.js](rules/general/js-interfaces-require-layout-based-member-delimiters-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/member-delimiter-style`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/member-delimiter-style.js`.
- **Custom filename:** `js-interfaces-require-layout-based-member-delimiters-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1 because separator tokens change; TypeScript interfaces and object type literals, including applicable Vue scripts. Not runtime object properties or executable statement semicolons.
- **Behavior/defaults:** Adopt recommended semi=false settings: multiline delimiter=none, requireLast=false; interface multiline override also none/false; singleline delimiter=comma with native requireLast=false; multilineDetection=brackets. Classify by the declaration/type brackets rather than requiring the last member itself to span lines. Use commas between same-line members, no final delimiter; omit separators in safely separated multiline members.
- **Fix policy:** Safely insert/remove/replace member delimiter tokens only. Preserve comments, optional markers, type contents, line endings, and parseable member boundaries. If multiple members on one line inside a multiline type still need separators, do not remove required syntax; report manual layout correction or coordinate the owning line-layout rule before removal.
- **Source guidance:** Native merges interface/type-literal options, classifies layout, and withholds some removals when delimiters are not at eligible line/comment boundaries. Read the full member traversal before implementation; reuse fitting token helpers. Discuss shared-helper extraction before implementing.
- **Overlap:** Existing props one-property-per-line and closing-brace rules own line placement, not this delimiter policy. S006 trailing commas concerns other supported list constructs and must not impose runtime-object commas on type members. Reconcile colon/type-spacing and interface padding without duplicate ownership.
- **User extensions / unresolved questions:** None. 

**Before**
```typescript
interface Item {
    name: string;
    count: number;
}

type Pair = { first: string; second: string }
```

**After**
```typescript
interface Item {
    name: string
    count: number
}

type Pair = { first: string, second: string }
```


### S020. Require consistent ternary line breaks

- **Implementation status:** Written as [js-statements-require-consistent-ternary-line-breaks-P3.js](rules/general/js-statements-require-consistent-ternary-line-breaks-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/multiline-ternary`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/multiline-ternary.js`.
- **Custom filename:** `js-statements-require-consistent-ternary-line-breaks-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed ConditionalExpression nodes in applicable JavaScript/TypeScript and Vue scripts. Not TypeScript conditional types or arbitrary question/colon punctuation. Do not add JSX-specific behavior under the standing JSX exclusion.
- **Behavior/defaults:** Adopt always-multiline. Fully single-line ternaries remain allowed. For multiline ternaries require separation between the end of the condition and beginning of the consequent, and between the end of the consequent and beginning of the alternate. A multiline nested operand can trigger the multiline policy. This checks operand line relationships, not an independent universal placement rule for ? or :.
- **Source guidance:** Native locates question/colon tokens while handling closing parentheses, checks operand token lines, and detects comments inside the expression. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix safe whitespace boundaries by inserting missing line breaks; preserve line-ending style and let indentation ownership apply four-space layout. Native withholds fixes when comments occur inside the expression; retain conservative comment handling and preserve line-sensitive directives. Never change operands, evaluation order, or create a nested conditional.
- **Overlap:** No equivalent custom formatting rule found. Existing click-handler restrictions may ban ternaries in their own scope; this does not override them. Coordinate S013 indentation and future operator-linebreak policy without opposing edits. Single-line ternaries remain permitted regardless of this rule's title.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const label = ready
    ? 'Ready' : 'Waiting'
```

**After**
```javascript
const label = ready
    ? 'Ready'
    : 'Waiting'
```

**Still allowed**
```javascript
const label = ready ? 'Ready' : 'Waiting'
```


### S021. Require empty constructor parentheses

- **Implementation status:** Written as [js-functions-require-empty-constructor-parentheses-P1.js](rules/general/js-functions-require-empty-constructor-parentheses-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/new-parens`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/new-parens.js`.
- **Custom filename:** `js-functions-require-empty-constructor-parentheses-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; zero-argument NewExpression nodes in applicable JS/TS and Vue scripts. Not type-level constructor signatures or text containing new.
- **Behavior/defaults:** Adopt always. Require empty invocation parentheses when a constructor has no arguments. Preserve existing empty parentheses and constructor calls with arguments. Distinguish parentheses wrapping the callee from actual constructor argument parentheses.
- **Source guidance:** Native checks argument count, final opening/closing tokens, and callee versus expression ranges before appending (). Reuse fitting parser/token helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Safely append missing () at the constructor-expression boundary only. Preserve comments, type arguments, nested new/member/call grouping, valid syntax, and evaluation. Do not remove grouping parentheses or alter arguments; uncertain boundaries remain manual.
- **Overlap:** No equivalent existing custom rule found. Coordinate general redundant-parenthesis rules so mandatory invocation parentheses are never removed. This rule does not authorize top-level variable storage otherwise prohibited by another rule.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const createdAt = new Date
const cache = new Map
```

**After**
```javascript
const createdAt = new Date()
const cache = new Map()
```


### S022. Ban redundant function-expression parentheses

- **Implementation status:** Written as [js-functions-ban-redundant-expression-parentheses-P1.js](rules/general/js-functions-ban-redundant-expression-parentheses-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/no-extra-parens`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-extra-parens.js`.
- **Custom filename:** `js-functions-ban-redundant-expression-parentheses-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; redundant parentheses around FunctionExpression and ArrowFunctionExpression nodes in applicable JS/TS and Vue scripts. Not a blanket redundant-parentheses rule for all expressions.
- **Behavior/defaults:** Adopt recommended functions mode. Remove only grouping parentheses that native precedence/context analysis identifies as unnecessary around the complete function expression. Preserve required grouping, callable-expression/IIFE boundaries, and supported JSDoc type-assertion comment exceptions. No additional custom comment-pattern exemption requested.
- **Source guidance:** Native ruleApplies limits functions mode; precedence/context checks, isParenthesized, token adjacency, comment directives, and fixability guards decide safe removal. Read full relevant contexts before implementation rather than stripping every parenthesized function. Reuse fitting helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix safe parenthesis-token removal while preserving comments, type meaning, token separation, evaluation order, and valid syntax. Preserve any whitespace necessary to avoid joining adjacent tokens. Uncertain cases stay manual.
- **Overlap:** S002 owns arrow parameter parentheses, not whole-function grouping. S021 owns constructor argument parentheses. Existing arrow syntax ban remains authoritative except computed getter/setter exemptions. Coordinate later wrap-iife policy so fixes do not remove grouping that it requires. No equivalent existing custom whole-function parentheses rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const save = (function () {
    persist()
})
```

**After**
```javascript
const save = function () {
    persist()
}
```


### S023. Require digits around decimal points

- **Implementation status:** Written as [js-numbers-require-digits-around-decimal-points-P1.js](rules/general/js-numbers-require-digits-around-decimal-points-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”, including the proposed numbers subject.
- **Native source:** `@stylistic/no-floating-decimal`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-floating-decimal.js`.
- **Custom filename:** `js-numbers-require-digits-around-decimal-points-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Add numbers to the js subject allowlist when implementing. No authority changes during review.
- **Priority/scope:** P1; numeric Literal source spellings in applicable JS/TS and Vue scripts. Not strings, comments, bigint literals, or decimal points belonging to member access.
- **Behavior:** For raw numeric literals starting with a decimal point, prepend 0; for raw numeric literals ending with a decimal point, append 0. Preserve numeric value, signs represented by unary expressions, and existing exponent/other spelling outside the targeted boundary. Do not require decimal points on integer literals or normalize all numbers.
- **Source guidance:** Native checks typeof node.value === number and node.raw boundaries, using canTokensBeAdjacent when adding a leading zero. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Safely insert the missing zero only, adding preceding token-separation whitespace when required to preserve valid parsing. Preserve comments, line endings, member-access semantics, and numeric value.
- **Overlap:** No existing equivalent custom rule found. Distinct from property dot placement and arithmetic operator spacing.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const ratio = .5
const amount = 2.
```

**After**
```javascript
const ratio = 0.5
const amount = 2.0
```


### S024. Require explicit mixed-operator grouping

- **Implementation status:** Written as [js-statements-require-explicit-mixed-operator-grouping-P1.js](rules/general/js-statements-require-explicit-mixed-operator-grouping-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/no-mixed-operators`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-mixed-operators.js`.
- **Custom filename:** `js-statements-require-explicit-mixed-operator-grouping-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; supported parsed binary/logical operator combinations in applicable JS/TS and Vue scripts. Not arbitrary operator text in literals/comments.
- **Behavior/defaults:** Adopt recommended groups exactly: [==, !=, ===, !==, >, >=, <, <=], [&&, ||], [in, instanceof], with allowSamePrecedence=true. Report mixed different operators within one group when their precedence differs and the relevant nested expression lacks parentheses. Same operators and same-precedence combinations remain allowed. Arithmetic, bitwise, nullish, and ternary operators are not added to these groups.
- **Source guidance:** Native checks parent/child expression operators, precedence, and existing parentheses, and reports both participating operator tokens. Reuse fitting parser/precedence helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Report only, matching native. User manually groups the intended expression; preserve current evaluation unless explicitly correcting logic. Do not guess whether (a && b) || c or a && (b || c) is intended.
- **Overlap:** No equivalent existing custom mixed-operator rule found. S022 only removes redundant whole-function parentheses and must not remove these groupings. Indentation/operator-placement rules own layout, not precedence.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const allowed = isOwner && isActive || isAdmin
```

**After — preserving current behavior**
```javascript
const allowed = (isOwner && isActive) || isAdmin
```


### S026. Ban repeated token spacing

- **Implementation status:** Written as [js-statements-ban-repeated-token-spacing-P3.js](rules/general/js-statements-ban-repeated-token-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/no-multi-spaces`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-multi-spaces.js`.
- **Custom filename:** `js-statements-ban-repeated-token-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; adjacent code-token/comment gaps in applicable JS/TS and Vue scripts. Not indentation, token contents, literal/rendered text, or a global file whitespace replacement.
- **Behavior/defaults:** Adopt native exceptions={Property:true, ImportAttribute:true}, ignoreEOLComments=false, includeTabs=true. Replace a same-line gap containing at least two consecutive spaces/tabs with one space. Preserve line-break boundaries. A single tab is not separately banned by this rule.
- **Exceptions:** Native resolves the gap's enclosing AST node and exempts configured Property and ImportAttribute nodes. Do not silently remove these exemptions; dedicated property spacing still applies. Comments are boundary tokens, so gaps before end-of-line comments are checked but comment contents remain unchanged.
- **Source guidance:** Native traverses sourceCode.tokensAndComments, tests the gap for repeated horizontal whitespace, compares token end/start lines, and resolves configured exceptions with getNodeByRangeIndex. Reuse fitting helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Replace eligible whitespace gaps only. Preserve comments, line endings, literal values, indentation, and valid token separation. Do not format the inside of any token.
- **Overlap:** No equivalent existing custom JS spacing rule found. Approved Vue item 098 owns corresponding Vue-template token gaps. S015 owns property-colon spacing, including areas this rule exempts. Coordinate other zero-space gap rules to avoid duplicate diagnostics; reducing a gap to one must never reinsert whitespace where another rule removed it entirely.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const total  =  first + second
save(name,  value)
```

**After**
```javascript
const total = first + second
save(name, value)
```


### S029. Ban trailing whitespace

- **Implementation status:** Written as [general-files-ban-trailing-whitespace-P3.js](rules/general/general-files-ban-trailing-whitespace-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Parsed code whitespace is handled separately from literal, template, and embedded-style payloads; meaningful documentation hard breaks remain manual.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/no-trailing-spaces`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-trailing-spaces.js`.
- **Custom filename:** `general-files-ban-trailing-whitespace-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse general/files addition approved in S011.
- **Priority/scope:** P3; eligible line endings in files actually linted by ESLint. Preserve significant embedded Vue template/style/literal text; do not assume a whole SFC is plain script whitespace.
- **Behavior/defaults:** skipBlankLines=false, ignoreComments=false. Remove trailing horizontal whitespace, including whitespace-only lines and comment line endings, using native supported whitespace-character detection. Do not remove line terminators or alter indentation on nonblank lines.
- **Exceptions:** Preserve meaningful literal/template content. Native explicitly skips detected TemplateElement interiors; custom integration must also protect significant embedded content rather than blindly trimming every source line. Comments are not globally exempt, but retain meaningful content and line-sensitive directive behavior where removal would change it.
- **Source guidance:** Native computes line ranges with actual linebreak lengths and detects template-literal containment. Reuse existing source/semantic-region helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Remove safe trailing whitespace ranges only. Preserve line-ending style, literal values, syntax, comments' meaning, and runtime/rendered behavior. Ambiguous significant content remains manual.
- **Overlap:** No dedicated equivalent existing custom rule found. S027 controls blank-line counts and S011 final newline; this rule trims whitespace without adding/removing lines. No blanket tab-character ban is authorized by this approval.
- **User extensions / unresolved questions:** None. 

**Before** (`·` denotes a trailing space)
```text
save()···
```

**After**
```text
save()
```


### S030. Ban property-access spacing

- **Implementation status:** Written as [js-objects-ban-property-access-spacing-P3.js](rules/general/js-objects-ban-property-access-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/no-whitespace-before-property`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-whitespace-before-property.js`.
- **Custom filename:** `js-objects-ban-property-access-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed runtime member access and supported TypeScript indexed/qualified/import types in applicable JS/TS and Vue scripts.
- **Behavior:** Remove unnecessary gaps between receiver/access punctuation/property, including optional ?. access and whitespace before computed [. Runtime MemberExpression handling only applies when object and property share the relevant line boundary; preserve multiline runtime chains. Native TypeScript indexed/qualified/import-type visitors also inspect their access gaps and do not share that runtime same-line guard.
- **Exceptions:** Do not remove spacing that makes numeric-literal dot access invalid. Native reports ordinary dot access on decimal-integer receivers without autofixing. Preserve comments and optional-chain semantics; do not replace bracket contents or change property names.
- **Source guidance:** Native chooses token boundaries per computed/optional access and uses safeReplaceTextBetween, retaining . or ?. as needed. Read TypeScript visitor behavior and reuse fitting token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Autofix safe whitespace-only gap removal while preserving access punctuation, comments, syntax, and behavior. Numeric or comment-sensitive cases requiring a structural rewrite remain manual. Coordinate any TypeScript newline removal with approved dot placement rather than introducing oscillating fixes.
- **Overlap:** No equivalent existing custom rule found. S009 owns inside-bracket whitespace, S010 owns dot line placement, and S026 repeated gaps; keep ownership consistent. This rule does not force multiline runtime chains onto a single line.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const name = user . name
const value = record [key]
```

**After**
```javascript
const name = user.name
const value = record[key]
```


### S031. Require inner object brace spacing

- **Implementation status:** Written as [js-objects-require-inner-brace-spacing-P3.js](rules/general/js-objects-require-inner-brace-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/object-curly-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/object-curly-spacing.js`.
- **Custom filename:** `js-objects-require-inner-brace-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; object expressions/patterns, named import/export braces, import attributes, and supported TypeScript mapped/type-literal/interface/enum braces in applicable JS/TS and Vue scripts. Not statement blocks or arbitrary curly characters in strings/templates.
- **Behavior/defaults:** Adopt always with no arraysInObjects/objectsInObjects exceptions, no node overrides, and native emptyObjects=ignore. Require whitespace immediately inside nonempty braces only when adjacent tokens share the brace's line. Preserve multiline boundaries and leave empty braces unchanged. Existing whitespace satisfies the rule rather than enforcing exactly one space.
- **Source guidance:** Native selects matching object-like brace tokens per node kind, uses adjacent tokens including comments, and separately handles empty forms. Reuse existing token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Insert missing spaces at eligible brace boundaries only. Preserve comments, expressions, type contents, line endings, syntax, and behavior; do not change line layout.
- **Overlap:** No dedicated equivalent custom inner-object-brace rule found. S004 owns executable block braces. Import/props layout rules may independently move tokens onto different lines; this rule must respect those boundaries. Coordinate S026 repeated whitespace without competing insert/remove behavior.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
import {ref} from 'vue'
const user = {name: 'Ada'}
```

**After**
```javascript
import { ref } from 'vue'
const user = { name: 'Ada' }
```


### S032. Require line-leading operators

- **Implementation status:** Written as [js-statements-require-line-leading-operators-P2.js](rules/general/js-statements-require-line-leading-operators-P2.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/operator-linebreak`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/operator-linebreak.js`.
- **Custom filename:** `js-statements-require-line-leading-operators-P2.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P2; supported binary/logical/assignment and ternary operator boundaries in applicable JS/TS and Vue scripts, including native supported initializer/type contexts. Not all punctuation or unary/postfix operators.
- **Behavior/defaults:** Adopt recommended before with no operator-specific overrides. When an operator separates lines, place it on the same line as its following operand, beginning the continuation. Reject operators stranded with line breaks on both sides. Same-line expressions remain valid; do not force wrapping based on length.
- **Source guidance:** Native selects relevant operator tokens per AST context and relocates surrounding gaps while guarding comment arrangements and accidental ++/-- token formation. Read full visitor coverage before implementation; reuse fitting token/helpers. Discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix safe operator/gap relocation only. Preserve comments, line endings, line-sensitive directives, token separation, precedence, and evaluation. Uncertain comment placement remains manual.
- **Overlap:** No equivalent custom linebreak rule found. S014 controls continuation indentation; S020 controls ternary operand line separation. Coordinate them so ?/: lead continuation lines and fixes converge. S024 grouping remains unchanged.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const total = first +
    second
```

**After**
```javascript
const total = first
    + second
```


### S034. Require consistent-as-needed property quotes

- **Implementation status:** Written as [js-objects-require-consistent-as-needed-property-quotes-P1.js](rules/general/js-objects-require-consistent-as-needed-property-quotes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/quote-props`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/quote-props.js`.
- **Custom filename:** `js-objects-require-consistent-as-needed-property-quotes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; eligible property keys in object expressions, supported TypeScript type/interface/enum declarations, and import/export attribute groups in applicable JS/TS and Vue scripts. Follow native eligible-member filtering; do not rewrite computed keys, spreads, shorthand or methods indiscriminately.
- **Behavior/defaults:** Adopt consistent-as-needed; no keyword/number overrides. If any eligible key needs quotes, quote all eligible keys in that group. If none need quotes, remove redundant quotes. This controls presence of quotes, not single-versus-double delimiter selection. Native keywords=false, unnecessary=true, numbers=false remain defaults.
- **Source guidance:** Native checks key tokenization/redundancy and group consistency with context-specific member filtering. Read full eligibility/escaping helpers before implementation; reuse fitting parser helpers. Discuss shared-helper extraction before implementing.
- **Fix policy:** Safely add/remove property-name quotes while preserving exact property identity, numeric spelling semantics, escapes, comments, and syntax. Do not convert quoted numeric keys when doing so would change their runtime string key. Coordinate quote delimiter policy without opposing fixes.
- **Overlap:** No equivalent existing custom property-quote rule found. Existing explicit-key/value rule owns shorthand expansion; this rule owns quoting of eligible explicit keys. Future string-quotes rule owns quote characters. Do not change Vue template attribute quoting.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const headers = {
    'content-type': 'application/json',
    authorization: token,
}
```

**After**
```javascript
const headers = {
    'content-type': 'application/json',
    'authorization': token,
}
```

**When no key requires quotes**
```javascript
// Before
const user = { 'name': 'Ada' }

// After
const user = { name: 'Ada' }
```


### S035. Require double quotes in scripts

- **Implementation status:** Written as [js-strings-require-double-quotes-P1.js](rules/general/js-strings-require-double-quotes-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User explicitly approved “double quotes enforced in js/scripts” after the proposal to retain backticks and exempt Vue template expressions.
- **Native source:** `@stylistic/quotes`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/quotes.js`.
- **Custom filename:** `js-strings-require-double-quotes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Add strings to the js subject allowlist when implementing. No naming-authority changes during review.
- **Priority/scope:** P1; string literals in JS/TS files and Vue script blocks across apps and shared packages, including imports, quoted property keys, and supported type literals. Vue template expressions are explicitly exempt; they may use single quotes inside double-quoted attributes. Do not apply this to HTML attribute delimiters or unrelated file formats.
- **Behavior:** Override recommended single with double. Retain allowTemplateLiterals=always and avoidEscape=false. Existing backtick template literals, including plain noninterpolated ones, remain valid. Single-quoted script strings are reported even when they avoid escaping a double quote. This is delimiter policy, not a ban on apostrophe characters inside strings.
- **Source guidance:** Native identifies parsed string literals and converts raw delimiter/escape spelling while preserving values. Reuse native conversion knowledge and existing scope/source helpers; discuss shared-helper extraction before implementation. Explicitly avoid template-body traversal for this rule.
- **Fix policy:** Safely convert string delimiters/necessary escapes while preserving exact runtime/type values, directive-prologue meaning, comments, line endings, and valid syntax. Do not rewrite template literals or convert an ordinary string into a template literal automatically.
- **Overlap:** S034 determines whether property keys need quotes; this rule determines double-quote spelling where present in script. Existing Vue script-tag/approved template attribute rules require double HTML delimiters separately. Template expression strings remain exempt and must not be rewritten to HTML entities by this rule. No existing equivalent general script string-quote rule found.
- **User extension:** Double quotes, not native recommended single quotes. Backticks allowed; single quotes remain permitted inside Vue template expressions. Earlier approved examples using single quotes illustrate their own isolated constraints and do not override this policy.
- **Unresolved questions:** None. 

**Before**
```javascript
const name = 'Ada'
```

**After**
```javascript
const name = "Ada"
```

**Still allowed**
```javascript
const greeting = `Hello ${name}`
const message = "It's ready"
```

**Exempt template expression**
```vue
<Button :label="ready ? 'Save' : 'Wait'" />
```


### S036. Ban spacing after rest and spread

- **Implementation status:** Written as [js-statements-ban-spacing-after-rest-and-spread-P3.js](rules/general/js-statements-ban-spacing-after-rest-and-spread-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/rest-spread-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/rest-spread-spacing.js`.
- **Custom filename:** `js-statements-ban-spacing-after-rest-and-spread-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed RestElement and SpreadElement nodes in applicable JS/TS and Vue scripts, including parameter rest, object/array patterns, object/array spread, and call arguments. Not arbitrary ellipsis text.
- **Behavior/defaults:** Adopt never. Require no whitespace between ... and its following expression/pattern token. Native detection is not limited to same-line gaps; safe newline removal may join the operator to its operand. Preserve surrounding list layout and expression contents.
- **Source guidance:** Native gets the first operator token and following token, then checks isSpaceBetween. Reuse fitting token helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Remove only safe whitespace after the operator. Native raw range deletion can encompass comments; do not delete comments or alter line-sensitive directives. Preserve syntax, line endings elsewhere, operand evaluation, and rest/spread meaning. Comment-sensitive cases remain manual.
- **Overlap:** No equivalent existing custom rule found. Comma/indentation rules own surrounding list structure; this rule only owns the operator-to-operand gap. Does not remove necessary separation elsewhere.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const items = [... values]

function save(... args) {
    persist(... args)
}
```

**After**
```javascript
const items = [...values]

function save(...args) {
    persist(...args)
}
```


### S037. Require semicolons

- **Implementation status:** Written as [js-statements-require-semicolons-P1.js](rules/general/js-statements-require-semicolons-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User requested semicolons whenever possible/needed even if optional, then approved the explicit-semicolon proposal with “go”.
- **Native source:** `@stylistic/semi`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/semi.js`.
- **Custom filename:** `js-statements-require-semicolons-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; semicolon-terminated statements/declarations and supported class fields in applicable JS/TS and Vue scripts. Not arbitrary closing braces or punctuation in literal text.
- **Behavior:** Override recommended never with always. No omission exceptions for last statements in single-line blocks/classes. Require explicit terminators for native-supported variable/expression/return/throw/do-while/debugger/break/continue/import/export forms, class fields/accessors, and supported TypeScript declarations such as type aliases, import-equals/export assignments, and bodyless function declarations.
- **Boundaries:** Do not append semicolons after ordinary function/class declarations, interfaces, or control-flow blocks. For-loop variable declarations must not receive extra terminators in for-in/of headers; existing for-header separators remain grammar-owned. Exported declarations follow their underlying declaration kind. Type-member delimiters remain governed by S019, not overridden wholesale by this statement policy.
- **Source guidance:** Native checkForSemicolon and node-specific visitors establish insertion positions and grammar exceptions. Reuse AST/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Safely insert missing terminators at the actual parsed statement boundary, preserving comments, types, line endings, and behavior. Do not assume ASI already parsed the author's intended separate statements; do not split an existing expression or infer missing boundaries. Preserve any necessary existing separators.
- **Overlap:** No existing complete semicolon-style rule found. Existing one-statement-per-line preserves terminators and is compatible. Reconcile S019 on any overlapping bodyless type members so no rule adds separators another removes. Prior examples without semicolons illustrate their own constraints and do not override this approved policy.
- **User extension:** Explicit semicolons are required even where optional under automatic semicolon insertion. This supersedes the proposed optional-semicolon ban.
- **Unresolved questions:** None about policy; detailed type-member ownership remains implementation reconciliation. 

**Before**
```javascript
const name = "Ada"

function save() {
    persist(name)
    return true
}
```

**After**
```javascript
const name = "Ada";

function save() {
    persist(name);
    return true;
}
```


### S038. Require semicolon spacing

- **Implementation status:** Written as [js-statements-require-semicolon-spacing-P3.js](rules/general/js-statements-require-semicolon-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/semi-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/semi-spacing.js`.
- **Custom filename:** `js-statements-require-semicolon-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; native-supported statement/declaration/class-field semicolons, for-header separators, and supported TypeScript contexts in applicable JS/TS and Vue scripts.
- **Behavior/defaults:** before=false, after=true. Remove same-line whitespace before semicolons; require whitespace after them where followed by another eligible same-line token. Native skips post-semicolon checks at line starts/ends and before closing parentheses/braces. Do not demand trailing whitespace at line endings or normalize already-present post-semicolon whitespace.
- **Source guidance:** Native checks final statement tokens plus explicit for-init/test separators and supported TS nodes. Inspect token boundaries and reuse fitting helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Safely remove/insert eligible whitespace only. Native raw removals must not erase comments between tokens; preserve comments, line endings, syntax, and directive targets. Do not remove semicolons, merge statements, or move code between lines.
- **Overlap:** Complements S037 required semicolons. S019 owns type-member delimiter choice; this rule only formats semicolons that remain valid under that policy. Existing one-statement-per-line still governs separate statements, while for-header separators stay on their intended line. No equivalent dedicated custom semicolon-spacing rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
for (let index = 0 ;index < 3 ;index++) {
    save(index) ;
}
```

**After**
```javascript
for (let index = 0; index < 3; index++) {
    save(index);
}
```


### S039. Require space before block braces

- **Implementation status:** Written as [js-statements-require-space-before-block-braces-P3.js](rules/general/js-statements-require-space-before-block-braces-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/space-before-blocks`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-before-blocks.js`.
- **Custom filename:** `js-statements-require-space-before-block-braces-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; supported function/control-flow block braces, class/switch braces, TS enum/interface/module braces in applicable JS/TS and Vue scripts. Not arbitrary object literals or text braces.
- **Behavior/defaults:** Adopt always for native keyword/function/class/module categories. Require whitespace before the opening brace when its preceding token is on the same line. Preserve multiline boundaries and existing whitespace. Do not create an independent line-placement policy.
- **Exceptions:** Follow native conflict exclusions for preceding arrows, keyword-owned spacing outside function bodies, and switch-case colons. Those gaps are governed by arrow/keyword rules rather than duplicate diagnostics here.
- **Source guidance:** Native identifies function bodies, computes switch opening tokens, classifies supported TS bodies, and checks sourceCode.isSpaceBetween. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Insert one missing space at an eligible opening-brace boundary only. Preserve comments, line endings, syntax, and behavior; no brace movement or body reformatting.
- **Overlap:** Complements S005 brace line placement, S016 keyword spacing, S003 arrow spacing, and S004 inner block spacing. Existing if-formatting may produce matching spacing but does not own general coverage. No equivalent complete custom rule found.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
function save(){
    if (ready){
        persist();
    }
}
```

**After**
```javascript
function save() {
    if (ready) {
        persist();
    }
}
```


### S040. Require parameter-parenthesis spacing

- **Implementation status:** Written as [js-functions-require-parameter-parenthesis-spacing-P3.js](rules/general/js-functions-require-parameter-parenthesis-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** The keyword-spacing rule owns catch parameter spacing.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/space-before-function-paren`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-before-function-paren.js`.
- **Custom filename:** `js-functions-require-parameter-parenthesis-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; supported function declarations/expressions, methods, parenthesized async arrows, bodyless TS functions, and catch parameter clauses in applicable JS/TS and Vue scripts. Not ordinary function-call parentheses.
- **Behavior/defaults:** Adopt recommended anonymous=always, named=never, asyncArrow=always; native catch=always remains. Require function name() and method(), anonymous function (), async (...) =>, and catch (...). Existing comments and syntax-required generic boundaries must remain valid. Non-async arrows and unparenthesized async arrows are not newly parenthesized by this rule.
- **Exceptions:** Native excludes anonymous generators from anonymous spacing, leaving their star spacing to S012. Preserve its anonymous generic/type-parameter exceptions and method/getter/setter classification. Scope is the gap before parameter parentheses, not inside them.
- **Source guidance:** Native classifies named functions from identifiers or method ownership and locates parameter parentheses after type parameters where present. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Safely remove/insert eligible whitespace, preserving comments, line endings, type syntax, async parsing, and behavior. Native withholds removals around line comments; preserve conservative handling and never erase comments/directive targets.
- **Overlap:** S002 controls whether arrow parameter parentheses exist; S003 arrow-token spacing; S012 generator stars; S016 catch keyword spacing. Consolidate duplicate catch diagnostics without changing policy. Existing arrow ban still applies outside its exemptions.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
function save () {}
const handler = function() {};
```

**After**
```javascript
function save() {}
const handler = function () {};
```


### S041. Ban inner parenthesis spacing

- **Implementation status:** Written as [js-statements-ban-inner-parenthesis-spacing-P3.js](rules/general/js-statements-ban-inner-parenthesis-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/space-in-parens`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-in-parens.js`.
- **Custom filename:** `js-statements-ban-inner-parenthesis-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed parenthesis token boundaries in applicable JS/TS and Vue scripts, including calls, parameters, conditions, and grouping. Not literal/comment contents.
- **Behavior/defaults:** Adopt never with no exceptions for braces/brackets/nested parentheses/empty pairs. Remove whitespace immediately inside same-line parentheses. Preserve multiline boundaries and inner expression spacing.
- **Source guidance:** Native token traversal classifies opening/closing parentheses and checks same-line adjacency. Read full comment/empty-parenthesis handling before implementation; reuse fitting token helpers. Discuss shared-helper extraction before implementing.
- **Fix policy:** Remove safe eligible whitespace only; preserve comments, line endings, types, syntax, and evaluation. Never delete intervening comment tokens or collapse multiline expressions.
- **Overlap:** S040 owns spacing before parameter parentheses; S002 owns arrow parenthesis presence; S022 owns redundant function-expression grouping. This rule only owns inner whitespace. No dedicated equivalent custom inner-parenthesis rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
if ( ready ) {
    save( name );
}
```

**After**
```javascript
if (ready) {
    save(name);
}
```


### S042. Require infix operator spacing

- **Implementation status:** Written as [js-statements-require-infix-operator-spacing-P3.js](rules/general/js-statements-require-infix-operator-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/space-infix-ops`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-infix-ops.js`.
- **Custom filename:** `js-statements-require-infix-operator-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; supported binary/logical/assignment expressions, defaults/initializers, conditional expressions, and supported TS operators in applicable JS/TS and Vue scripts. Includes TS union/intersection, type alias/enum initializers, conditional-type punctuation, and class field initializers; not every punctuation character.
- **Behavior/defaults:** int32Hint=false, ignoreTypes=false. Require whitespace on both sides of eligible operators, including =, arithmetic/logical operators, and conditional ?/:. Do not exempt |0 coercion. Existing whitespace/newlines satisfy the rule; do not normalize multiple spaces or force wrapping.
- **Source guidance:** Native selects operators between operand/type boundaries and inserts missing spaces around the operator token. Reuse fitting parser/token helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Insert missing whitespace only while preserving comments, line endings, tokens, syntax, precedence, and evaluation. Do not interpret operators inside strings/comments or replace expression contents.
- **Overlap:** S032 owns operator line placement, S014 continuation indentation, and S024 explicit grouping. S015 property colons differ from conditional colons; coordinate type annotation coverage without overlapping ownership. No existing dedicated equivalent infix spacing rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const total=first+second;
const label=ready?"Ready":"Waiting";
```

**After**
```javascript
const total = first + second;
const label = ready ? "Ready" : "Waiting";
```


### S043. Require unary operator spacing

- **Implementation status:** Written as [js-statements-require-unary-operator-spacing-P3.js](rules/general/js-statements-require-unary-operator-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/space-unary-ops`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-unary-ops.js`.
- **Custom filename:** `js-statements-require-unary-operator-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; native-supported unary/update/new/yield/await expressions and TypeScript non-null assertions in applicable JS/TS and Vue scripts. Not binary operators or arbitrary punctuation text.
- **Behavior/defaults:** words=true, nonwords=false, no overrides. Require whitespace after word operators such as typeof/delete/void and supported new/await/yield positions. Remove unnecessary spacing beside symbolic operators such as !, ~, unary +/- and prefix/postfix ++/--, including supported TS postfix !. Preserve syntax-required separation and native special cases, including yield delegation.
- **Source guidance:** Native classifies operator kind and prefix/postfix position, applies canTokensBeAdjacent, and has specialized yield/await/non-null handlers. Read complete handlers before implementation; reuse fitting helpers. Discuss shared-helper extraction before implementing.
- **Fix policy:** Safely insert/remove eligible whitespace only. Preserve comments, line endings where semantically significant, token identity, and parsing (for example, do not merge two unary plus tokens into ++). Unsafe comments or newline changes remain manual.
- **Overlap:** Complements S042 infix spacing, S021 constructor parentheses, and future yield-star spacing. Does not authorize updates/unary operations forbidden by other semantic rules. No equivalent dedicated custom unary-spacing rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const hidden = ! visible;
const type = typeof(value);
count ++;
```

**After**
```javascript
const hidden = !visible;
const type = typeof (value);
count++;
```


### S044. Require comment delimiter spacing

- **Implementation status:** Written as [general-comments-require-delimiter-spacing-P3.js](rules/general/general-comments-require-delimiter-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/spaced-comment`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/spaced-comment.js`.
- **Custom filename:** `general-comments-require-delimiter-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parsed JavaScript/TypeScript line/block comments in applicable files and Vue scripts. Not HTML comment delimiters, strings, or arbitrary slash text.
- **Behavior/defaults:** Adopt always with block.balanced=true, block.exceptions=[*], block.markers=[!], line.exceptions=[/, #], line.markers=[/]. Preserve native implicit * marker handling, hashbang exclusion, and empty/marker-only comment exceptions. Require spacing after opening markers and before block closing delimiters where eligible. Do not reflow comment text or normalize every internal space.
- **Source guidance:** Native marker/exception regex construction distinguishes marker prefixes from repeated-character banners and recognizes linebreak whitespace. Reuse installed source knowledge and existing comment helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Insert missing eligible delimiter spacing only. Preserve documentation/directive semantics, comments, line endings, and special parser/tool annotations. Where changing a special comment would alter its meaning, require manual handling instead of blindly inserting text.
- **Overlap:** Existing comment blank-line and region-format rules own placement and region syntax, not general delimiter spacing. Preserve their canonical output; avoid duplicate diagnostics or fixes that break annotation markers. No equivalent general delimiter-spacing custom rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
//Save changes
/*Save changes*/
```

**After**
```javascript
// Save changes
/* Save changes */
```


### S045. Ban inner template interpolation spacing

- **Implementation status:** Written as [js-strings-ban-inner-template-interpolation-spacing-P3.js](rules/general/js-strings-ban-inner-template-interpolation-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/template-curly-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/template-curly-spacing.js`.
- **Custom filename:** `js-strings-ban-inner-template-interpolation-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse js/strings subject approved in S035.
- **Priority/scope:** P3; JavaScript template-literal interpolation boundaries in applicable JS/TS and Vue scripts. Not Vue mustache syntax or literal text portions of backtick strings.
- **Behavior/defaults:** Adopt never. Remove same-line whitespace immediately after ${ and before its closing }. Preserve multiline boundaries, comments, literal text, and spacing within the interpolated expression.
- **Source guidance:** Native TemplateElement tokens identify ends/starts containing interpolation delimiters; neighboring tokens include comments and are compared by line. Reuse fitting token helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Remove only eligible expression-boundary whitespace. Do not alter raw/cooked template literal values, tagged-template segments, comments, or line endings. Never operate through a global string replacement.
- **Overlap:** Vue item 097 requires spaces in {{ value }} and governs different syntax. S035 allows backticks; this formats interpolation boundaries without changing quote style. No equivalent existing custom rule found during review.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const greeting = `Hello ${ name }`;
```

**After**
```javascript
const greeting = `Hello ${name}`;
```


### S046. Ban spacing before tagged template literals

- **Implementation status:** Written as [js-strings-ban-spacing-before-tagged-template-literals-P3.js](rules/general/js-strings-ban-spacing-before-tagged-template-literals-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/template-tag-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/template-tag-spacing.js`.
- **Custom filename:** `js-strings-ban-spacing-before-tagged-template-literals-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse js/strings subject approved in S035.
- **Priority/scope:** P3; TaggedTemplateExpression tag-to-quasi boundaries in applicable JS/TS and Vue scripts. Not Vue/HTML tags, ordinary template literals without a tag, or literal contents.
- **Behavior/defaults:** Adopt never. Remove whitespace between the final tag-expression token and opening backtick. Native does not limit detection to same-line gaps; safe whitespace removal may join lines. Preserve the tag expression and entire template payload.
- **Source guidance:** Native uses the token before node.quasi and its first token, preserving block comments during gap replacement and withholding fixes around line comments. Reuse fitting token/comment helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Remove safe gap whitespace only. Preserve comments, directive meaning, type arguments, raw/cooked template contents, substitutions, and evaluation. Line-comment or otherwise unsafe boundaries remain manual.
- **Overlap:** No equivalent existing custom rule found. S045 owns interpolation interior gaps; S035 allows backticks and does not replace them. Do not reinterpret tagged calls as ordinary strings.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const path = String.raw `C:\Users\Ada`;
```

**After**
```javascript
const path = String.raw`C:\Users\Ada`;
```


### S047. Require type annotation spacing

- **Implementation status:** Written as [js-types-require-annotation-spacing-P3.js](rules/general/js-types-require-annotation-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Property annotations are owned by the property-colon rule; function-type arrows are owned by the arrow-spacing rule.

- **Approval:** Explicitly approved with “go”, including the types naming subject and consolidation of overlapping coverage.
- **Native source:** `@stylistic/type-annotation-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/type-annotation-spacing.js`.
- **Custom filename:** `js-types-require-annotation-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Add types to the js subject allowlist when implementing; no authority changes during review.
- **Priority/scope:** P3; supported TypeScript variable/parameter/return/member and mapped-type annotation boundaries, including Vue TS scripts. Not runtime object property colons or arbitrary colon text.
- **Behavior/defaults:** Native empty options use colon before=false/after=true and function-type arrow before=true/after=true. Require no whitespace before annotation colons and whitespace after; preserve valid optional/mapped modifiers. Do not normalize existing multiple spaces after a colon unless an owning stricter rule requires it.
- **Source guidance:** Native createRules/getRules selects category and walks TSTypeAnnotation/TSMappedType punctuation boundaries. Reuse fitting helpers; discuss shared-helper extraction before implementing. Avoid deprecated configurable arrow overrides except supported ignore when delegating ownership.
- **Fix policy:** Safely insert/remove annotation gap whitespace only, preserving comments, line endings where significant, type syntax, and semantics. Do not delete comments through raw range removal or rewrite type contents.
- **Overlap:** S015 already owns supported property annotation colon spacing; S003 owns function/constructor-type arrow spacing. Consolidate diagnostics/ownership rather than duplicating those checks, while covering variables, parameters, returns, and other remaining annotations here. Existing props layout rules own line placement.
- **User extensions / unresolved questions:** None. 

**Before**
```typescript
function greet(name :string) :string {
    return name;
}
```

**After**
```typescript
function greet(name: string): string {
    return name;
}
```


### S048. Require generic type spacing

- **Implementation status:** Written as [js-types-require-generic-spacing-P3.js](rules/general/js-types-require-generic-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/type-generic-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/type-generic-spacing.js`.
- **Custom filename:** `js-types-require-generic-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse js/types subject approved in S047; no authority changes during review.
- **Priority/scope:** P3; TypeScript type parameter declarations, type argument instantiations, and default type parameters, including Vue TS scripts.
- **Behavior/defaults:** No native options. Remove same-line padding just inside generic angle brackets. Attach declaration type parameters to their preceding name, except native prefix-space exemptions: TSCallSignatureDeclaration, ArrowFunctionExpression, TSFunctionType, TSConstructorType, FunctionExpression, ClassExpression. Do not impose prefix spacing on type argument instantiations. Require one space on each side of a type parameter default equals sign.
- **Exceptions:** Preserve comments and safe multiline layouts. Native bracket checks skip gaps starting with CR/LF; the custom implementation must also preserve line breaks preceded by spaces. Do not remove syntax-required separation at exempt declaration boundaries.
- **Source guidance:** Use native AST coverage and token boundaries as foundations, not its unchecked raw gap deletion. Reuse fitting helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix only safe whitespace gaps, preserving comments, line endings, nested types, trailing commas, and semantics. Retain/report manually any boundary requiring judgment; never erase comments or collapse intended multiline layout.
- **Overlap:** No existing custom generic-spacing coverage found. Coordinate default equals spacing with S042 infix spacing to avoid duplicate diagnostics or competing fixes. S047 owns annotation boundaries; this owns generic brackets and defaults.
- **User extensions / unresolved questions:** None. 

**Before**
```typescript
type Box < T=string > = T;
```

**After**
```typescript
type Box<T = string> = T;
```


### S049. Require named tuple spacing

- **Implementation status:** Written as [js-types-require-named-tuple-spacing-P3.js](rules/general/js-types-require-named-tuple-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/type-named-tuple-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/type-named-tuple-spacing.js`.
- **Custom filename:** `js-types-require-named-tuple-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse js/types subject approved in S047; no authority changes during review.
- **Priority/scope:** P3; TypeScript TSNamedTupleMember boundaries in applicable TS and Vue TS scripts, including optional named members. Not runtime arrays or unnamed tuple elements.
- **Behavior/defaults:** No options. Require `name: Type` or `name?: Type`: no whitespace between label and optional question mark, no whitespace before colon (including between question mark and colon), and exactly one space after colon at ordinary same-line boundaries. Preserve the label, optionality, rest syntax, and element type.
- **Source guidance:** Native uses a whole-member regex and replacement. Use token-aware whitespace edits instead to handle comments, Unicode labels, and complex/multiline types safely. Reuse fitting helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix safe whitespace boundaries only. Preserve comments, line endings, type contents and semantics; do not replace the entire tuple member or collapse multiline type layouts. Unsafe/comment-separated boundaries stay manual when a correction cannot preserve their meaning.
- **Overlap:** No existing custom named-tuple spacing coverage found. Complements S047 annotation spacing. Ensure named tuple punctuation has one diagnostic/fix owner if parser representation or shared annotation handling overlaps. S007 owns tuple comma spacing, not these colons.
- **User extensions / unresolved questions:** None. 

**Before**
```typescript
type Entry = [name :string, count ? :number];
```

**After**
```typescript
type Entry = [name: string, count?: number];
```


### S050. Require parentheses around immediate function invocations

- **Implementation status:** Written as [js-functions-require-parentheses-around-immediate-invocations-P1.js](rules/general/js-functions-require-parentheses-around-immediate-invocations-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/wrap-iife`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/wrap-iife.js`.
- **Custom filename:** `js-functions-require-parentheses-around-immediate-invocations-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1, adds punctuation; immediate FunctionExpression invocations in applicable JS/TS and Vue scripts, including async/generator expressions. Include immediate `.call()` and `.apply()` invocation on function expressions, with statically resolved property names and supported chain handling. Not ordinary named calls, arrow expressions, or `.bind()` calls.
- **Behavior/defaults:** Adopt recommended `any` with `functionPrototypeMethods: true`. Accept parentheses around either the function expression or the whole invocation; do not change an already accepted placement. Report only when neither is parenthesized.
- **Source guidance:** Native getFunctionNodeFromIIFE uses skipChainExpression and static property-name resolution. Its any-mode fixer wraps the whole invocation; the approved example also illustrates accepted inner grouping. Reuse fitting token/parenthesis helpers, preserving existing call-delimiter handling. Discuss shared-helper extraction before implementing.
- **Fix policy:** Safely insert parentheses around the complete invocation by default, preserving source contents, comments, evaluation, optional chains, and surrounding syntax/ASI boundaries. Do not relocate existing grouping or change invocation receiver/arguments. Withhold fixes if syntax or behavior preservation is uncertain.
- **Overlap:** No equivalent existing custom IIFE grouping rule found. S022 redundant function-expression parentheses must preserve grouping accepted/required here; coordinate ownership so fixes cannot oscillate. S002 parameter parentheses and S021 constructor parentheses are separate concerns.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
const result = function () {
    return 1;
}();
```

**After (accepted function grouping)**
```javascript
const result = (function () {
    return 1;
})();
```

**Also accepted (native any-mode autofix placement)**
```javascript
const result = (function () {
    return 1;
}());
```


### S051. Require yield-star spacing

- **Implementation status:** Written as [js-functions-require-yield-star-spacing-P3.js](rules/general/js-functions-require-yield-star-spacing-P3.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/yield-star-spacing`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/yield-star-spacing.js`.
- **Custom filename:** `js-functions-require-yield-star-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; delegated YieldExpression nodes (`delegate: true`) in applicable JavaScript/TypeScript and Vue scripts, including async generators. Not ordinary yield expressions, multiplication, import stars, or generator declaration stars.
- **Behavior/defaults:** Adopt recommended before=false, after=true. Require `yield* values`: no whitespace between yield and its delegation star, and whitespace between the star and delegated expression. Existing whitespace after the star satisfies this rule; do not normalize it to exactly one space.
- **Source guidance:** Native checks the first three tokens of delegated YieldExpression nodes using isSpaceBetween. Use its AST and token boundaries as foundations. Reuse fitting helpers; discuss shared-helper extraction before implementing.
- **Fix policy:** Autofix safe whitespace gaps only. Never blindly delete a gap containing comments. Preserve comments, line endings where significant, expression contents, evaluation and valid yield syntax. Unsafe comment/newline changes remain manual; do not turn ordinary yield into delegation.
- **Overlap:** No existing custom delegated-yield spacing coverage found. S012 owns generator declaration stars, not yield delegation. Coordinate keyword spacing and repeated-spacing rules without duplicate or conflicting fixes.
- **User extensions / unresolved questions:** None. 

**Before**
```javascript
function* items() {
    yield *values;
}
```

**After**
```javascript
function* items() {
    yield* values;
}
```


### T001. @typescript-eslint/ban-ts-comment

- **Implementation status:** Written as [general-comments-require-explained-typescript-error-suppressions-P1.js](rules/general/general-comments-require-explained-typescript-error-suppressions-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/ban-ts-comment`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/ban-ts-comment.js`.
- **Custom filename:** `general-comments-require-explained-typescript-error-suppressions-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** Defaults: minimumDescriptionLength=3, ts-check=false, ts-expect-error=allow-with-description, ts-ignore=true, ts-nocheck=true. Recognize actual TypeScript line/block directive syntax, not arbitrary mentions. Ignore ineffective ts-nocheck comments after the first statement. Trim descriptions and use native Unicode-aware length handling. No description regex.
- **Fix policy:** Report-only; optionally suggest replacing ts-ignore with ts-expect-error, but never invent an explanation or silently change suppression behavior.
- **Overlap/constraints:** No existing equivalent found. General comment spacing remains separate. Scope JS/TS and Vue script comments, not template comments.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
// @ts-ignore
consume(value);
```

**After**
```typescript
// @ts-expect-error: Upstream declaration omits this supported input.
consume(value);
```


### T002. @typescript-eslint/no-array-constructor

- **Implementation status:** Written as [js-arrays-ban-array-constructor-P1.js](rules/general/js-arrays-ban-array-constructor-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Shadowed Array bindings are exempt. Optional calls and uncertain spread arity do not receive automatic rewrites.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-array-constructor`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-array-constructor.js`.
- **Custom filename:** `js-arrays-ban-array-constructor-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Report direct Array calls/constructors with zero or multiple arguments and no explicit type arguments. Exempt every single-argument case, not merely provably numeric arguments. Exempt explicit generics.
- **Fix policy:** Use array literals only for proven built-in Array with safe argument semantics. Unlike unchecked native replacement, preserve comments and do not fix shadowed Array, uncertain spread arity, or optional-call behavior blindly.
- **Overlap/constraints:** No equivalent found. S001 owns bracket whitespace; reactive-storage rules still govern where arrays may be stored.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const values = new Array(1, 2);
```

**After**
```typescript
const values = [1, 2];
```


### T003. @typescript-eslint/no-duplicate-enum-values

- **Implementation status:** Written as [js-types-ban-duplicate-enum-values-P1.js](rules/general/js-types-ban-duplicate-enum-values-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-duplicate-enum-values`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-duplicate-enum-values.js`.
- **Custom filename:** `js-types-ban-duplicate-enum-values-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Compare explicit enum initializer values using Object.is. Native supports string/number literals, static template literals and recursively supported unary +/- values. Skip implicit and unevaluated values; do not infer arbitrary constant expressions.
- **Fix policy:** Report-only. Never invent replacement enum values, remove aliases, or change serialized/public values automatically.
- **Overlap/constraints:** No equivalent found. The rule does not ban enums themselves.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
enum Status { Ready = 1, Done = 1 }
```

**After**
```typescript
enum Status { Ready = 1, Done = 2 }
```


### T006. @typescript-eslint/no-extra-non-null-assertion

- **Implementation status:** Written as [js-types-ban-redundant-non-null-assertions-P1.js](rules/general/js-types-ban-redundant-non-null-assertions-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-extra-non-null-assertion`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-extra-non-null-assertion.js`.
- **Custom filename:** `js-types-ban-redundant-non-null-assertions-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Report an inner assertion in nested non-null assertions, and non-null assertions used as the object/callee of optional member access/calls.
- **Fix policy:** Safe token-only removal of the redundant !; preserve comments and optional-chain behavior.
- **Overlap/constraints:** No equivalent found. T009 covers assertion after an optional chain, a distinct case.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const name = user!!.name;
```

**After**
```typescript
const name = user!.name;
```


### T007. @typescript-eslint/no-misused-new

- **Implementation status:** Written as [js-types-ban-misused-constructor-signatures-P1.js](rules/general/js-types-ban-misused-constructor-signatures-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-misused-new`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-misused-new.js`.
- **Custom filename:** `js-types-ban-misused-constructor-signatures-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Report constructor-named TS method signatures; interface construct signatures returning their own interface name; and bodyless class new methods returning their own class name. Use native simple identifier type-reference matching. Do not ban legitimate constructors or every method named new.
- **Fix policy:** Report-only. Separate instance and constructor types or write a real class constructor as appropriate.
- **Overlap/constraints:** No equivalent found. Use js/types subject because native coverage includes classes and interfaces; original interfaces-only draft name was too narrow.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
interface Factory { constructor(): Factory; }
```

**After**
```typescript
interface Instance { name: string; }
interface Factory { new (): Instance; }
```


### T009. @typescript-eslint/no-non-null-asserted-optional-chain

- **Implementation status:** Written as [js-types-ban-non-null-asserted-optional-chains-P1.js](rules/general/js-types-ban-non-null-asserted-optional-chains-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-non-null-asserted-optional-chain`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-non-null-asserted-optional-chain.js`.
- **Custom filename:** `js-types-ban-non-null-asserted-optional-chains-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Report TSNonNullExpression wrapping ChainExpression and non-null assertions at the end inside a ChainExpression, including optional calls and parenthesized chains.
- **Fix policy:** Report-only with optional remove-assertion suggestion: removal may expose valid type errors requiring real guards; no automatic change to ?. or runtime semantics.
- **Overlap/constraints:** No equivalent found. T006 handles redundant assertion before optional chaining; avoid duplicate reports for nested cases.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const name = user?.name!;
```

**After**
```typescript
const name = user?.name;
```


### T010. @typescript-eslint/no-require-imports

- **Naming correction:** The approved draft `js-imports-ban-require-imports-P1.js` used two policy keywords, contrary to the existing policy meta rule. The final filename is `js-imports-ban-commonjs-imports-P1.js`; behavior is unchanged.

- **Implementation status:** Written as [js-imports-ban-commonjs-imports-P1.js](rules/general/js-imports-ban-commonjs-imports-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-require-imports`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-require-imports.js`.
- **Custom filename:** `js-imports-ban-commonjs-imports-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** Defaults allow=[], allowAsImport=false. Report global/unresolved require calls and TSExternalModuleReference, including import-equals. Respect locally defined require bindings. No module path exemptions.
- **Fix policy:** Report-only. ES module conversion may change evaluation timing, interop, and conditional loading. Do not guess an import form.
- **Overlap/constraints:** Existing relative-module-path ban still applies to resulting imports; it is not equivalent. Do not modify native dependency source or enable presets.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const fs = require("node:fs");
```

**After**
```typescript
import * as fs from "node:fs";
```


### T011. @typescript-eslint/no-this-alias

- **Implementation status:** Written as [js-statements-ban-this-aliases-P1.js](rules/general/js-statements-ban-this-aliases-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-this-alias`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-this-alias.js`.
- **Custom filename:** `js-statements-ban-this-aliases-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** Defaults allowDestructuring=true, allowedNames=[]. Check VariableDeclarator initialized with this and AssignmentExpression assigning this to identifiers. Preserve native non-Identifier exemptions under allowDestructuring.
- **Fix policy:** Report-only. Replacing captured this with a callback this can change behavior; do not introduce arrow callbacks against existing arrow restrictions.
- **Overlap/constraints:** No equivalent found. Existing js-functions-ban-arrow-syntax-P1.js restricts arrows, so advice must preserve receiver binding via a suitable explicit design rather than always recommending arrows.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const self = this;
self.save();
```

**After**
```typescript
this.save();
```


### T012. @typescript-eslint/no-unnecessary-type-constraint

- **Implementation status:** Written as [js-types-ban-unnecessary-generic-constraints-P1.js](rules/general/js-types-ban-unnecessary-generic-constraints-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Correction is manual, including preservation of generic-arrow disambiguation commas.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-unnecessary-type-constraint`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unnecessary-type-constraint.js`.
- **Custom filename:** `js-types-ban-unnecessary-generic-constraints-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Report only TSAnyKeyword and TSUnknownKeyword constraints on type parameters. No semantic type-checker inference. Preserve arrow generic disambiguation in mts/cts and other applicable parser contexts.
- **Fix policy:** Native suggestion-only; retain manual/suggestion correction, preserving comments and defaults. When removing a constraint, retain/add any comma required for parsing. JSX-specific rules remain excluded.
- **Overlap/constraints:** No equivalent found. S048 owns generic spacing. Pending T005 governs explicit any; avoid redundant diagnostics on the same constraint.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
function identity<T extends unknown>(value: T): T { return value; }
```

**After**
```typescript
function identity<T>(value: T): T { return value; }
```


### T013. @typescript-eslint/no-unsafe-declaration-merging

- **Implementation status:** Written as [js-types-ban-unsafe-class-interface-merging-P1.js](rules/general/js-types-ban-unsafe-class-interface-merging-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-unsafe-declaration-merging`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unsafe-declaration-merging.js`.
- **Custom filename:** `js-types-ban-unsafe-class-interface-merging-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Use same-scope variable definitions to detect merging ClassDeclaration and TSInterfaceDeclaration. Do not mistake unrelated same-name declarations in separate scopes or interface/interface merging for this case.
- **Fix policy:** Report-only. Implement actual runtime members or redesign declarations; never manufacture initialization or remove contracts automatically.
- **Overlap/constraints:** No equivalent found. Coordinate T004 empty-interface reports without losing this safety diagnostic.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
interface User { name: string; }
class User {}
```

**After**
```typescript
class User { name: string = ""; }
```


### T014. @typescript-eslint/no-unsafe-function-type

- **Implementation status:** Written as [js-types-ban-unsafe-function-type-P1.js](rules/general/js-types-ban-unsafe-function-type-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-unsafe-function-type`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unsafe-function-type.js`.
- **Custom filename:** `js-types-ban-unsafe-function-type-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Ban references to global Function in TSTypeReference, TSInterfaceHeritage and TSClassImplements. Respect locally shadowed Function names; do not ban runtime Function values/constructors under this type rule.
- **Fix policy:** Report-only. User must specify actual parameters and return type; do not substitute an arbitrary call signature.
- **Overlap/constraints:** No equivalent found. Separate from T017 primitive wrapper types.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
let callback: Function;
```

**After**
```typescript
let callback: () => void;
```


### T017. @typescript-eslint/no-wrapper-object-types

- **Implementation status:** Written as [js-types-ban-wrapper-object-types-P1.js](rules/general/js-types-ban-wrapper-object-types-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/no-wrapper-object-types`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-wrapper-object-types.js`.
- **Custom filename:** `js-types-ban-wrapper-object-types-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Ban global BigInt, Boolean, Number, Object, String and Symbol type references and interface/class heritage uses. Respect shadowed names. Lowercase counterparts are the recommended types.
- **Fix policy:** Native autofixes type-reference identifiers only, not heritage. Preserve that boundary; replacement is the approved type-policy change and may expose boxed-value assignment errors. Never silently rewrite runtime constructors or heritage clauses.
- **Overlap/constraints:** No equivalent found. T014 owns Function; T004 owns empty object types. Object to object is not the same as unknown.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const label: String = "Ready";
```

**After**
```typescript
const label: string = "Ready";
```


### T018. @typescript-eslint/prefer-as-const

- **Implementation status:** Written as [js-types-require-const-literal-assertions-P1.js](rules/general/js-types-require-const-literal-assertions-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `@typescript-eslint/prefer-as-const`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/prefer-as-const.js`.
- **Custom filename:** `js-types-require-const-literal-assertions-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Match Literal values and TSLiteralType literals with identical raw spelling. Cover as assertions, angle-bracket assertions, initialized variable annotations, and initialized class field annotations. Do not broaden to arbitrary equal-valued expressions.
- **Fix policy:** Autofix matching assertion type to const. For declarations/fields, native provides suggestions only to remove annotation and append as const; preserve comments and use manual correction when unsafe.
- **Overlap/constraints:** No equivalent found. S035 string quote normalization may expose matches on a later pass. Does not require as const on every literal.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
const direction = "up" as "up";
```

**After**
```typescript
const direction = "up" as const;
```


### T021. no-var

- **Implementation status:** Written as [js-statements-ban-var-declarations-P1.js](rules/general/js-statements-ban-var-declarations-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `no-var`, ESLint 10.14.0; inherited by @typescript-eslint/eslint-plugin 8.72.1 recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/no-var.js`.
- **Custom filename:** `js-statements-ban-var-declarations-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Ban var declarations, except direct declarations in declare global TSModuleBlock as native does. Scope JS/TS and Vue scripts.
- **Fix policy:** Native scope-aware var-to-let fix only when safe: withhold for globals, switch cases, redeclarations, outside-block uses, loop closures/uninitialized loop storage, TDZ/early references, unsafe hoisted-function references, catch shadowing, invalid binding names and statement-position declarations. Preserve all native guards; never unconditional keyword replacement.
- **Overlap/constraints:** No equivalent found. T022 then prefers const where eligible. Vue reactive storage owns allowed top-level storage, not declaration kind.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
var count = 0;
count++;
```

**After**
```typescript
let count = 0;
count++;
```


### T022. prefer-const

- **Implementation status:** Written as [js-statements-require-const-for-unreassigned-bindings-P1.js](rules/general/js-statements-require-const-for-unreassigned-bindings-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `prefer-const`, ESLint 10.14.0; inherited by @typescript-eslint/eslint-plugin 8.72.1 recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/prefer-const.js`.
- **Custom filename:** `js-statements-require-const-for-unreassigned-bindings-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** Defaults destructuring=any and ignoreReadBeforeAssign=false. Use binding writes and scopes to detect initialized-once let variables. Skip traditional for-loop initializers and bindings that cannot safely become const; support for-in/of. Never-initialized or reassigned bindings are not candidates.
- **Fix policy:** Only change let to const when the complete declaration/destructuring group can use const and initialization is valid. Mixed declarations, separate assignments, and read-before-initialization cases may require manual correction; preserve native analysis and fix range protection.
- **Overlap/constraints:** No equivalent found. Complements T021. Does not make object contents immutable or change Vue storage requirements.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
let count = 1;
consume(count);
```

**After**
```typescript
const count = 1;
consume(count);
```


### T023. prefer-rest-params

- **Implementation status:** Written as [js-functions-require-rest-parameters-P1.js](rules/general/js-functions-require-rest-parameters-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `prefer-rest-params`, ESLint 10.14.0; inherited by @typescript-eslint/eslint-plugin 8.72.1 recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/prefer-rest-params.js`.
- **Custom filename:** `js-functions-require-rest-parameters-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Inspect implicit arguments bindings in function declarations/expressions and their references, including captures by nested arrows. Exempt shadowed arguments and noncomputed member access such as arguments.length; report direct usage and computed accesses.
- **Fix policy:** Report-only. Rest arrays differ from arguments objects; preserve parameters, indexing, arity, this and aliasing behavior during manual migration.
- **Overlap/constraints:** No equivalent found. Existing arrow ban does not require arrows to adopt rest parameters.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
function log() { consume(arguments); }
```

**After**
```typescript
function log(...values: unknown[]) { consume(values); }
```


### T024. prefer-spread

- **Implementation status:** Written as [js-functions-require-spread-call-arguments-P1.js](rules/general/js-functions-require-spread-call-arguments-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. The user subsequently authorized implementation of these approved specifications.
- **Native source/version:** `prefer-spread`, ESLint 10.14.0; inherited by @typescript-eslint/eslint-plugin 8.72.1 recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/prefer-spread.js`.
- **Custom filename:** `js-functions-require-spread-call-arguments-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** No options. Report apply calls with exactly two arguments whose second argument is neither ArrayExpression nor SpreadElement. For member calls, require token-equivalent owner and thisArg; for bare functions require null/undefined thisArg. Preserve native chain handling.
- **Fix policy:** Report-only as native: array-like values need not be iterable, owner expressions may have side effects, and apply may be overridden. Do not automatically rewrite or assume token equality proves semantic equivalence.
- **Overlap/constraints:** No equivalent found. S050 covers grouping around immediate function .apply calls, not argument spreading.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
Math.max.apply(Math, values);
```

**After**
```typescript
Math.max(...values);
```


### T005. Ban explicit any

- **Implementation status:** Written as [js-types-ban-explicit-any-P1.js](rules/general/js-types-ban-explicit-any-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** An extends any constraint is reported by T012 instead, so it remains banned without a duplicate diagnostic.

- **Approval:** Explicitly approved with “go”.
- **Native source/version:** `@typescript-eslint/no-explicit-any`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-explicit-any.js`.
- **Custom filename:** `js-types-ban-explicit-any-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse js/types subject approved previously; update naming authorities only during implementation.
- **Priority/scope:** P1; TSAnyKeyword occurrences in applicable TypeScript and Vue TS scripts across app/shared source. This is a syntax check, not type-aware detection of inferred any or unsafe values received from dependencies.
- **Behavior/defaults:** Adopt fixToUnknown=false and ignoreRestArgs=false. Report explicit any in annotations, assertions, generic arguments/constraints, arrays, rest parameter types, and keyof any. No blanket rest-parameter exception or special generic-constraint exemption was approved. Do not inspect plain text, strings or comments for the word any.
- **Fix policy:** Manual correction; no automatic replacement with unknown or never. Choose a precise type when known or unknown with real narrowing. Native optional suggestions include unknown, never where appropriate, and PropertyKey for keyof any; do not claim these are universal substitutes. A direct rest parameter annotated any needs an array type if choosing unknown[]. Preserve comments and type meaning in any offered suggestion.
- **Exceptions/limitations:** Inferred any is outside this rule. Legitimate integration or generic cases still report under this approved policy; do not invent exemptions. Do not modify dependency files to remove their types.
- **Overlap:** No existing custom equivalent found. T012 owns removal of unnecessary extends any/unknown constraints; coordinate diagnostics so the same constraint is not reported redundantly. Vue reactive-storage and props conventions remain independent.
- **Implementation guidance:** Use native TSAnyKeyword detection and suggestion edge cases as foundations. Reuse fitting existing helpers; discuss any shared-helper extraction before implementing. Native presets remain disabled; no rule code during review.

**Before**
```typescript
function uppercase(value: any): string {
    return value.toUpperCase();
}
```

**After**
```typescript
function uppercase(value: string): string {
    return value.toUpperCase();
}
```


### T008. Ban TypeScript namespaces

- **Implementation status:** Written as [js-types-ban-namespaces-P1.js](rules/general/js-types-ban-namespaces-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source/version:** `@typescript-eslint/no-namespace`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-namespace.js`.
- **Custom filename:** `js-types-ban-namespaces-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse approved js/types subject; no naming-authority changes during review.
- **Priority/scope:** P1; TypeScript internal namespace/module declarations in source files, including Vue TS scripts across apps/shared packages. No type-checker required.
- **Behavior/defaults:** Adopt allowDeclarations=false, allowDefinitionFiles=true. Prefer normal ES module exports. Reject identifier-named namespace/internal module declarations, including declare namespace in ordinary source files. Exempt definition files recognized by native isDefinitionFile, global augmentations, and string-named external module declarations. Skip direct TSModuleDeclaration children as native does to avoid repeated diagnostics for qualified namespaces. Import namespace bindings (`import * as name`) are not namespace declarations and remain allowed.
- **Fix policy:** Report-only. Namespace removal requires deliberate export/import/reference migration and may change runtime initialization, merging, or public APIs. Do not flatten declarations or rename references automatically.
- **Overlap:** No equivalent existing custom rule found. Pending T019 prefer-namespace-keyword is relevant only in allowed declaration contexts. Existing import path and layout rules still apply to migrated imports/exports.
- **Implementation guidance:** Use native TSModuleDeclaration filtering and definition-file recognition. Reuse fitting helpers; discuss shared-helper extraction before implementation. Preserve existing declaration-file exclusions in runner/config; this specification does not authorize enabling native presets or widening lint targets.
- **User extensions/unresolved questions:** None. No rule code during review.

**Before**
```typescript
export namespace Utilities {
    export function double(value: number): number {
        return value * 2;
    }
}
```

**After**
```typescript
export function double(value: number): number {
    return value * 2;
}
```


### T015. Ban unused expressions

- **Implementation status:** Written as [js-statements-ban-unused-expressions-P1.js](rules/general/js-statements-ban-unused-expressions-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”, including the proposed exceptions to native defaults.
- **Native source/version:** `@typescript-eslint/no-unused-expressions`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unused-expressions.js`. Delegates to ESLint 10.14.0 `/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/no-unused-expressions.js`.
- **Custom filename:** `js-statements-ban-unused-expressions-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; ExpressionStatement nodes in applicable JS/TS and Vue scripts across apps/shared source. Not a ban on value-producing expressions within assignments, returns, arguments, or Vue template expressions.
- **Approved options:** allowShortCircuit=true, allowTernary=true, allowTaggedTemplates=true. These override all three false recommended defaults. No JSX enforcement; preserve valid directive prologues. No new obsolete-language compatibility behavior.
- **Behavior:** Report standalone unused identifiers, property reads, literals, arrays/objects, function/class expressions, binary operations, template literals, and sequence expressions under native syntax classification. Allow short-circuit expressions when the right-hand expression is permitted; allow conditional expressions when both branches are permitted. Allow tagged template calls. Calls (including optional calls and dynamic imports), assignments, updates, constructor invocations and supported effectful expressions remain allowed. Preserve native void/delete handling. This is syntax-based, not proof that an expression has no side effects.
- **TypeScript behavior:** Inspect through as assertions, angle-bracket assertions, non-null assertions and generic instantiation expressions rather than letting those wrappers hide an otherwise unused expression. Do not treat type-only assertions as useful runtime work.
- **Fix policy:** Report-only. Never delete expressions automatically: getters, nested calls, computed keys or constructors can have effects, and the intended correction may be an assignment, return, or call. Preserve evaluation when manually rewriting.
- **Overlap:** No existing equivalent found. Existing one-statement-per-line and if-layout rules govern presentation, not whether an expression is useful. T016 unused-binding analysis is separate. Preserve the approved short-circuit/ternary exceptions rather than letting a duplicate native rule reimpose defaults.
- **Implementation guidance:** Reuse fitting installed/native AST classification and shared helpers within custom architecture. Discuss shared-helper extractions before implementation. Native presets remain disabled.

**Before**
```typescript
function increment() {
    count + 1;
}
```

**After (manual correction)**
```typescript
function increment() {
    count += 1;
}
```

**Allowed**
```typescript
ready && save();
enabled ? start() : stop();
```


### T016. Ban unused bindings

- **Implementation status:** Written as [js-statements-ban-unused-bindings-P1.js](rules/general/js-statements-ban-unused-bindings-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.
- **Implementation decision:** Uses scope-aware collection and parser usage tracking. No import/declaration removal or suggestions are emitted.

- **Approval:** Explicitly approved with “go”, including underscore exceptions for parameters and caught errors only.
- **Native source/version:** `@typescript-eslint/no-unused-vars`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unused-vars.js` and its scope-aware collection utilities.
- **Custom filename:** `js-statements-ban-unused-bindings-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; applicable JS/TS and Vue script bindings across app/shared source, including imports, variables, function/class declarations, types, parameters and catch bindings. Not template-local v-for/v-slot variables.
- **Approved settings:** Retain vars=all, args=after-used, caughtErrors=all. Override argsIgnorePattern="^_" and caughtErrorsIgnorePattern="^_". No varsIgnorePattern or destructuredArrayIgnorePattern. Preserve ignoreRestSiblings=false, ignoreClassWithStaticInitBlock=false, ignoreUsingDeclarations=false, reportUsedIgnorePattern=false and enableAutofixRemoval.imports=false. Earlier positional parameters before a used parameter retain native after-used treatment; no args=all expansion was requested.
- **Behavior:** Use native TypeScript-aware scope/reference analysis, not textual name matching. Report bindings never meaningfully used; assignment alone is not use. Preserve native export, ambient declaration, type-reference, enum-member, recursive-reference and declaration-merging handling. Value declarations used only in type queries can still be reported; do not blanket-report legitimately used type-only imports or type declarations. Underscore names exempt parameters and caught errors, not ordinary unused variables/imports.
- **Vue integration:** Honor vue-eslint-parser usage tracking so script-setup imports/declarations referenced by templates, component tags and supported SFC mechanisms count as used. Do not introduce false unused-binding reports by bypassing the configured parser scope manager.
- **Fix policy:** Report-only. No automatic removal of imports, declarations, initializers, parameters, destructuring, using declarations or catches. Module evaluation, initializer/default expressions, static blocks, resource disposal, function signatures and positional arguments can matter. Examples show manual cleanup of known-safe dead code.
- **Overlap:** No existing equivalent general script rule found. Approved Vue rule 046 owns unused template-local bindings and keeps its separately approved policy without underscore exemption; this approval does not change it. Approved Vue rule 045 owns unused explicit component registrations. Existing reactive-storage constraints remain independent. Coordinate collectors rather than duplicating equivalent script diagnostics.
- **Implementation guidance:** Reuse fitting installed native scope utilities and configured parser integration; do not recreate usage analysis with identifier-text searches. Discuss shared-helper extraction before implementation. Native presets remain disabled.
- **User extensions/unresolved questions:** Only the stated parameter/catch underscore exceptions were approved.

**Before**
```typescript
function double(value: number) {
    const unused = 10;
    return value * 2;
}
```

**After**
```typescript
function double(value: number) {
    return value * 2;
}
```

**Allowed placeholder**
```typescript
items.map(function (_item, index) {
    return index;
});
```


### T020. Ban triple-slash path and redundant type references

- **Implementation status:** Written as [js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js](rules/general/js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js) using the existing standalone `meta`/`create(context)` architecture. Not executed or tested.

- **Approval:** Explicitly approved with “go”.
- **Native source/version:** `@typescript-eslint/triple-slash-reference`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/triple-slash-reference.js`.
- **Custom filename:** `js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; leading TypeScript triple-slash reference directives in applicable source files and Vue scripts across apps/shared source. Respect existing file exclusions; do not widen lint targets or inspect template markup.
- **Behavior/defaults:** Adopt lib=always, path=never, types=prefer-import. Report leading path references. Allow lib references. Report a leading types reference only when an ImportDeclaration or external TSImportEqualsDeclaration has the exact same source string; otherwise allow it. No module-resolution inference, node: alias normalization, subpath matching or blanket types-reference ban. Type-only imports participate in matching.
- **Directive recognition:** Native inspects line comments before the first program token (all comments if no token exists), collecting types references for comparison with imports. Preserve this leading-directive scope; do not match arbitrary prose, block comments, or ineffective later directives. Use native syntax handling as a foundation while preserving comments and SFC script boundaries.
- **Fix policy:** Report-only. Removal or migration can change declaration inclusion, global/module scope, augmentations, or runtime loading. Do not automatically replace a path reference with a runtime import or assume a declaration file can be imported at runtime. The before/after below is a manual removal of a matching type reference.
- **Overlap:** No existing equivalent found. T010 bans require/import-equals forms but does not own reference directives; still recognize native import-equals matching without authorizing that syntax. Existing import path/layout rules apply independently. T001 owns ts-ignore/ts-expect-error/ts-nocheck comments, not reference directives.
- **Implementation guidance:** Reuse fitting native directive/import handling and existing helpers; discuss shared-helper extraction before implementation. Deduplicate diagnostics for one reference matched by multiple imports. Native presets remain disabled.
- **User extensions/unresolved questions:** None.

**Before**
```typescript
/// <reference types="node" />
import type { Buffer } from "node";
```

**After**
```typescript
import type { Buffer } from "node";
```

**Allowed (no matching import for the types reference)**
```typescript
/// <reference types="vite/client" />
/// <reference lib="dom" />
```


## Vue style formatting — approved 2026-11-11

Five additional custom rules were explicitly approved together with “approved all” and implemented in the existing general audience. No native preset or new shared helper was added. No tests or checks were run.

### CSS001. Format style opening tags

- **Approval:** Explicit user instruction “approved all” following the five style-rule proposals on 2026-11-11.
- **Custom filename:** `vue-styles-require-opening-tag-format-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Implementation status:** Written as [vue-styles-require-opening-tag-format-P1.js](rules/general/vue-styles-require-opening-tag-format-P1.js); not executed or tested.
- **Priority/scope:** P1; top-level style opening tags in all app and shared-package Vue files, regardless of stylesheet language.
- **Behavior:** Keep the opening tag on one line with single attribute spacing, no spaces around equals signs, and double-quoted values. Preserve existing attribute order and encoded values. Do not add scoped, module, or lang.
- **Source/helpers and overlap:** Reuse createVueBlocks from rules/consumer/shared/vue-blocks.js. The existing script opening-tag rule supplies the corresponding convention, while this rule owns style tags.
- **Fix policy and boundaries:** Autofix reliable tag ranges. Multiline values, directive attributes, malformed or duplicate attributes, and nearby line-sensitive directives remain manual. Do not edit style contents.
- **User extensions/unresolved questions:** None. Use individual default-exported meta/create implementations and existing discovery. Preserve the established naming authorities.

**Before**
```vue
<style
 scoped>
```

**After**
```vue
<style scoped>
```

### CSS002. Format CSS block braces

- **Approval:** Explicit user instruction “approved all” following the five style-rule proposals on 2026-11-11.
- **Custom filename:** `vue-styles-require-block-brace-layout-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Implementation status:** Written as [vue-styles-require-block-brace-layout-P3.js](rules/general/vue-styles-require-block-brace-layout-P3.js); not executed or tested.
- **Priority/scope:** P3; parsed CSS and PostCSS blocks inside style elements in all app and shared-package Vue files.
- **Behavior:** Place the opening brace one space after the final selector or at-rule header token. Start nonempty contents on the following line and put the closing brace on a separate line, without blank padding inside either brace. Preserve multiline selector/header interiors. Empty blocks are not forced onto multiple lines.
- **Source/helpers and overlap:** Reuse forEachVueStyle from rules/consumer/shared/vue-styles.js. Installed postcss/lib/parser.js and postcss/lib/stringifier.js define source offsets and raws ownership; use parsed block boundaries rather than searching selector or value text for braces. Existing vue-styles-require-indentation-P3.js owns general indentation and vue-styles-require-blank-line-between-css-rules-P3.js owns between-rule padding.
- **Fix policy and boundaries:** Autofix whitespace-only boundary ranges using the existing newline style and four-space nesting. Preserve comments and line-sensitive directives. Custom-property value whitespace stays intact; require a semicolon boundary before adding closing-brace layout after an unterminated custom property. Unsupported preprocessors are skipped and malformed CSS is reported by the existing helper.
- **User extensions/unresolved questions:** None. Use individual default-exported meta/create implementations and existing discovery. Preserve the established naming authorities.

**Before**
```css
.rule-sandbox

            { min-height: 600px;

}
```

**After**
```css
.rule-sandbox {
    min-height: 600px;
}
```

### CSS003. Separate CSS declarations

- **Approval:** Explicit user instruction “approved all” following the five style-rule proposals on 2026-11-11.
- **Custom filename:** `vue-styles-require-one-declaration-per-line-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Implementation status:** Written as [vue-styles-require-one-declaration-per-line-P3.js](rules/general/vue-styles-require-one-declaration-per-line-P3.js); not executed or tested.
- **Priority/scope:** P3; CSS and PostCSS declarations inside style elements in all app and shared-package Vue files.
- **Behavior:** Start each declaration on its own line. Permit exactly one line break between consecutive declarations, removing intervening blank lines. Preserve multiline value contents. Comments break declaration adjacency; preserve their padding when the declaration already starts on its own line.
- **Source/helpers and overlap:** Reuse forEachVueStyle and PostCSS declaration raws.before/source offsets. Block-brace layout owns the first child of a block; existing CSS rule spacing continues to own boundaries between nested rules and at-rules. Use four spaces per existing nesting level when inserting a line.
- **Fix policy and boundaries:** Autofix only whitespace-only declaration boundaries. Preserve comments, declaration order, value text, newline style, and directive targets. Unsupported preprocessors and invalid CSS follow the existing helper behavior.
- **User extensions/unresolved questions:** None. Use individual default-exported meta/create implementations and existing discovery. Preserve the established naming authorities.

**Before**
```css
.demo-controls {
    padding: 7px 31px 3px 11px; margin-bottom: 19px;


    display: flex;
}
```

**After**
```css
.demo-controls {
    padding: 7px 31px 3px 11px;
    margin-bottom: 19px;
    display: flex;
}
```

### CSS004. Format CSS declaration colons

- **Approval:** Explicit user instruction “approved all” following the five style-rule proposals on 2026-11-11.
- **Custom filename:** `vue-styles-require-declaration-colon-spacing-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Implementation status:** Written as [vue-styles-require-declaration-colon-spacing-P3.js](rules/general/vue-styles-require-declaration-colon-spacing-P3.js); not executed or tested.
- **Priority/scope:** P3; CSS and PostCSS declaration property/value boundaries inside all app and shared-package Vue style blocks.
- **Behavior:** Require property: value, with no whitespace before the declaration colon and one space before the first value token. Remove line breaks at that boundary. Do not normalize whitespace inside the value, including strings, functions, and multiline values.
- **Source/helpers and overlap:** Reuse forEachVueStyle and the installed PostCSS parser raws.between/source offsets. This applies to CSS declaration colons only; existing JavaScript property-colon and TypeScript annotation rules own different syntax.
- **Fix policy and boundaries:** Autofix only reliable property boundaries containing whitespace and one colon. Comment-separated boundaries and changes affecting nearby line directives remain manual. Preserve empty custom-property values whose whitespace is the value itself. Preserve CSS hacks when the parsed property text differs from the raw source. Unsupported preprocessors and invalid CSS follow existing helper behavior.
- **User extensions/unresolved questions:** None. Use individual default-exported meta/create implementations and existing discovery. Preserve the established naming authorities.

**Before**
```css
padding      :

 7px 31px 3px 11px;
```

**After**
```css
padding: 7px 31px 3px 11px;
```

### CSS005. Terminate CSS declarations

- **Approval:** Explicit user instruction “approved all” following the five style-rule proposals on 2026-11-11.
- **Custom filename:** `vue-styles-require-declaration-semicolons-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Implementation status:** Written as [vue-styles-require-declaration-semicolons-P1.js](rules/general/vue-styles-require-declaration-semicolons-P1.js); not executed or tested.
- **Priority/scope:** P1; parsed CSS and PostCSS declarations inside all app and shared-package Vue style blocks.
- **Behavior:** Require a terminating semicolon on every declaration, including the final declaration in a block. Do not duplicate existing semicolons or add semicolons to selectors or block at-rules.
- **Source/helpers and overlap:** Reuse forEachVueStyle and installed PostCSS parser declaration source.end.offset, which is exclusive and includes an existing terminating semicolon. Existing JavaScript semicolon rules do not inspect CSS declarations.
- **Fix policy and boundaries:** Insert only at the parsed declaration end. Preserve raw values, comments, custom-property tokens, order, and line endings. Missing separators that make CSS unparsable require manual correction through the existing invalidCss report; do not guess declaration boundaries.
- **User extensions/unresolved questions:** None. Use individual default-exported meta/create implementations and existing discovery. Preserve the established naming authorities.

**Before**
```css
.demo-row {
    display: flex
}
```

**After**
```css
.demo-row {
    display: flex;
}
```

### Custom: Ban multiple ternaries per expression

- **Approval:** User approved allowing only one ternary level, then extended the policy to at most one ternary per expression, including sibling ternaries.
- **Custom filename:** `js-statements-ban-multiple-ternaries-per-expression-P1.js`.
- **Destination:** `rules/general/`; JavaScript/TypeScript and Vue script/template expressions.
- **Behavior:** Retain the nesting ban and also report every additional ternary in a shared enclosing expression, including sibling ternaries in arithmetic, call arguments, arrays, and objects. Parentheses and transparent type wrappers do not create an exception. Separate statement expressions, declaration initializers, and independent function bodies are separate expression contexts. TypeScript conditional types are not JavaScript ternary expressions.
- **Fix policy:** Report-only. Use explicit if statements, guard returns, or appropriately named intermediate values while preserving evaluation order, short-circuit behavior, and side effects. No new helper or dependency.
- **Source/overlap:** Native ESLint `no-nested-ternary` informed the policy; this implementation extends detection beyond direct consequent/alternate nodes. Existing ternary line formatting remains applicable to permitted single-level expressions.
- **Implementation status:** Written; no tests or checks run.

**Before**
```ts
return count === keys.length ? true : count === 0 ? false : "indeterminate";
```

**After**
```ts
if (count === keys.length) return true;
if (count === 0) return false;

return "indeterminate";
```

### Custom: Ban static inline styles

- **Approval:** User narrowed the inline-style ban to static styles; styles with dynamic values are allowed. Reports only, no autofixes.
- **Custom filename:** `vue-templates-ban-static-inline-styles-P1.js`.
- **Destination:** `rules/general/`; native elements and components in app and shared-package Vue templates.
- **Behavior:** Report static `style` attributes (including empty/valueless attributes) and wholly static values supplied through `:style`, `v-bind:style`, statically identifiable computed style arguments, or inline `v-bind` style properties. Recognize literals, literal objects/arrays/spreads, static template strings, and expressions composed entirely of static operands. Runtime identifiers, member accesses, calls, and dynamic conditions remain allowed. Mixed static/dynamic styles are allowed as a whole. Do not infer values of referenced objects or unknown spreads. Inspect conditional/logical `v-bind` result branches only when their controlling expression is static, and do not inspect unrelated nested properties as element styles.
- **Message:** Move this static inline style into CSS classes in the component’s style block or use existing utility classes. Literal bindings are still static. Preserve the styling when correcting manually; style bindings with runtime-dependent values are allowed.
- **Fix policy:** Report-only. Class naming and style placement require manual decisions. Reuse existing property-name and expression-unwrapping helpers; no new shared helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<div class="flex min-h-0 w-full overflow-auto" style="padding: 3px 11px 19px 2px">
```

**After**
```vue
<div class="library-layout flex min-h-0 w-full overflow-auto">
```

```vue
<style scoped>
.library-layout {
    padding: 3px 11px 19px 2px;
}
</style>
```

### Custom: Named object parameter types

- **Approval:** User approved banning inline object parameter types in favor of named types or interfaces.
- **Custom filename:** `js-functions-ban-inline-object-parameter-types-P1.js`.
- **Destination:** `rules/general/`; TypeScript syntax, including Vue script parameter annotations.
- **Behavior:** Report inline object literal and mapped object types within parameter annotations, including array/tuple elements, unions/intersections, and generic arguments. Cover ordinary functions, methods, arrows, overloads, constructors/parameter properties, callable type signatures, destructured parameters, defaults, and rest parameters. Nested callbacks receive parameter checks separately. Named type references remain allowed.
- **Boundaries:** Do not inspect object values passed as arguments, default initializer values, return types, or generic constraints as parameter types. Named type/interface bodies are permitted; their own callable signatures still follow the parameter rule. Report an outer inline object once instead of separately reporting every nested member shape.
- **Fix policy:** Report-only. Reuse a suitable existing type or choose a meaningful name and declaration scope manually, preserving generic references, optional/readonly members, and semantics. No helper or dependency added.
- **Implementation status:** Written; no tests or checks run.

**Before**
```ts
function openFolder(node: {
    id: string
    label: string
}) {
    currentFolder.value = node.id;
}
```

**After**
```ts
interface FolderNode {
    id: string
    label: string
}

function openFolder(node: FolderNode) {
    currentFolder.value = node.id;
}
```

### Custom: Method chain layout

- **Approval:** User approved breaking before every method in chains of two or more, including the first, and separating the enclosing call's closing parenthesis.
- **Custom filenames:** `js-functions-require-newlines-before-chained-method-calls-P3.js` and `js-functions-require-separate-closing-parentheses-after-multiline-chains-P3.js`.
- **Destination:** `rules/general/`; JavaScript/TypeScript and Vue script expressions.
- **Behavior:** Follow the receiver chain rather than calls inside arguments. Count called members only; plain receiver properties such as `allItems.value` stay together. Break before each method when the chain contains two or more method calls. Single-method expressions stay unchanged. Handle optional/computed access and transparent TypeScript wrappers without changing tokens. When the final argument is a multiline chain, including a concise arrow/await expression yielding that chain, put the enclosing call's closing parenthesis on a separate line. Block callback bodies are outside the closing-parenthesis rule.
- **Fix policy:** Edit whitespace only; preserve call order, arguments, optional-chain tokens, comments, and line endings. Comment-sensitive boundaries and line-sensitive directives remain manual. Existing indentation and trailing-comma rules own final alignment/commas, including a trailing comma before the separated enclosing parenthesis.
- **Sources/overlap:** Installed Stylistic `newline-per-chained-call` informed receiver traversal and access-prefix handling, extended to include the first method. Upstream notices remain in `UPSTREAM-LICENSES.md`. Existing dot-placement agrees with the newlines. Reuse expression-unwrapping and comment helpers; no new shared helper, dependency, or native adapter.
- **Implementation status:** Written; no tests or checks run.

**Before**
```js
const items = computed(() => allItems.value.filter(matchesType)
    .sort(compareItems));
```

**After**
```js
const items = computed(() => allItems.value
    .filter(matchesType)
    .sort(compareItems),
);
```

### Custom: Blank lines around standalone call groups

- **Approval:** User approved blank lines before and after continuous standalone function/method call groups, without padding at block boundaries.
- **Custom filename:** `js-statements-require-blank-lines-around-call-groups-P3.js`.
- **Destination:** `rules/general/`; JavaScript/TypeScript statement lists, including Vue scripts.
- **Behavior:** Consecutive standalone call expression statements form a group. Include awaited calls, optional/chained calls, and transparent TypeScript/parenthesis wrappers. Require separation where a call group meets a non-call statement. Assignments, declarations, returns, and conditional expressions are not call statements even when they contain calls. Do not add blank lines between consecutive calls, at file/block edges, or across separate Vue script blocks. Preserve existing blank lines.
- **Fix policy:** Insert whitespace only. Keep trailing comments attached to the previous statement and leading documentation attached to the next. Preserve line endings; line-sensitive ambiguities remain manual. Reuse existing expression-unwrapping and comment helpers, and existing statement-spacing conventions. No new shared helper or dependency.
- **Overlap:** Existing variable, loop, if, function, interface, and comment spacing can require the same blank line and agree with this rule.
- **Implementation status:** Written; no tests or checks run.

**Before**
```js
async function toggleTrash() {
    isTrash.value = !isTrash.value;
    clearSelection();
    refreshItems();
    await saveState();
    return 44;
}
```

**After**
```js
async function toggleTrash() {
    isTrash.value = !isTrash.value;

    clearSelection();
    refreshItems();
    await saveState();

    return 44;
}
```

### Custom: If layout and single-line group spacing

- **Approval:** User approved grouping consecutive single-line if statements, separating groups, requiring braces for multiline if statements, omitting safe single-line braces, and retaining the existing 60-character expansion limit.
- **Custom filenames:** `js-ifs-require-layout-based-braces-P1.js` and `js-ifs-require-blank-line-after-single-line-groups-P3.js`.
- **Destination:** `rules/general/`; use the existing if-formatting visitor for script and supported Vue template statement contexts.
- **Behavior:** Multiline if-chain branches use braces with separate body/closing-brace lines. Single-line chains at or below 60 characters omit removable block braces. Expand blocks containing multiple statements, lexical declarations, nested control flow, or comments rather than deleting their scope/grouping. Preserve existing if/else relationships. Consecutive single-line if statements remain a group; insert a blank line before the next non-if statement without padding file/block edges.
- **Existing coverage:** Reuse `js-ifs-require-multiline-when-over-60-characters-P1.js` for the 60-character threshold including indentation, and `js-ifs-require-blank-lines-around-them-when-multiline-P3.js` for separation around multiline if statements. Do not split an if from its else or introduce a condition-wrapping limit.
- **Fix policy:** Reuse `createIfFormatting` and `isLineDirective`. Only unwrap one simple expression/return/throw/break/continue/debugger/empty statement with no internal comments, preserving an explicit semicolon where the closing brace previously supplied ASI. Line-sensitive or otherwise ambiguous changes remain manual. Keep documentation/trailing comments attached and preserve line endings. No new shared helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```js
if (!name) { return; }
if (busy) return;
ready = true;
if (enabled)
    value = 1;
finished = true;
```

**After**
```js
if (!name) return;
if (busy) return;

ready = true;

if (enabled) {
    value = 1;
}

finished = true;
```

### Custom: Blank line after for loops

- **Approval:** User approved blank lines after every JavaScript for-loop variation.
- **Custom filename:** `js-statements-require-blank-line-after-for-loops-P3.js`.
- **Destination:** `rules/general/`; JavaScript/TypeScript statement lists, including Vue scripts.
- **Behavior:** Require a blank line after `for`, `for...in`, `for...of`, and `for await...of` before the next sibling statement. Include braced, unbraced, empty-body, and labeled loops. Cover top-level statements, blocks, static blocks, TypeScript module bodies, and switch-case statement lists. Do not add padding at file/block edges, inside loop headers, or across separate Vue script blocks.
- **Fix policy:** Insert whitespace only. Preserve loop bodies, labels, existing blank lines, line endings, trailing comments, and leading documentation. Line-sensitive ambiguities remain manual. Follow the existing declaration-group spacing pattern and reuse `isLineDirective`; no new helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```js
for (const file of files) {
    addFile(file);
}
notice.value = "Files added";
```

**After**
```js
for (const file of files) {
    addFile(file);
}

notice.value = "Files added";
```

### Custom: Blank line after variable declaration groups

- **Approval:** User approved a blank line after consecutive `const`/`let` declarations.
- **Custom filename:** `js-statements-require-blank-line-after-variable-groups-P3.js`.
- **Destination:** `rules/general/`; JavaScript/TypeScript statement lists, including Vue scripts.
- **Behavior:** Require a blank line between the last consecutive `const`/`let` declaration and the next non-declaration statement. Include exported declarations, function/block bodies, static blocks, TypeScript module bodies, and switch-case statement lists. Do not add spacing between declarations, inside loop headers, at block/file edges, or across separate Vue script blocks. Preserve existing blank lines.
- **Fix policy:** Reuse existing comment directive detection and the interface-spacing rule's boundary pattern. Keep trailing comments with declarations and leading comments/documentation with the next statement. Insert whitespace only, preserving line endings. Line-sensitive ambiguities remain manual.
- **Overlap:** Existing import/interface/function/if/comment spacing rules may require the same blank line and agree with this rule. No new helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```ts
const input = event.target as HTMLInputElement;
const files = Array.from(input.files ?? []);
let received = 0;
for (const file of files) {
    received++;
}
```

**After**
```ts
const input = event.target as HTMLInputElement;
const files = Array.from(input.files ?? []);
let received = 0;

for (const file of files) {
    received++;
}
```

### Custom: Consistent array and object literal layout

- **Approval:** User approved the two-rule proposal to expand nested data literals consistently.
- **Custom filenames:** `js-arrays-require-multiline-structured-literals-P3.js` and `js-objects-require-multiline-literals-P3.js`.
- **Destination:** `rules/general/`; JavaScript/TypeScript literals, including Vue scripts. Destructuring, import/export specifiers, template expressions, and type bodies are outside these visitors.
- **Behavior:** Arrays containing object/array literals (including wrapped or spread literal values), or already spanning multiple lines, put opening brackets, each non-hole element, and closing brackets on separate lines. Compact primitive arrays stay compact. Every nonempty object literal puts braces and each property/spread on separate lines. Rules recurse through normal AST traversal; empty literals are not expanded.
- **Fix policy:** Edit whitespace between tokens only; preserve values, holes, spreads, methods, comments, and line endings. Comment-sensitive boundaries and line-sensitive directives remain manual. Existing four-space indentation supplies final alignment. Existing trailing-comma policy was moved from P1 to P3 so it follows final layout during iterative fixing without a second runner invocation.
- **Sources:** Installed Stylistic `array-bracket-newline`, `array-element-newline`, `object-curly-newline`, and `object-property-newline` informed the token-gap implementations. Upstream notices remain in `UPSTREAM-LICENSES.md`. Each custom rule owns its own implementation; no native adapter or new shared helper.
- **Implementation status:** Written; no tests or checks run.

**Before**
```js
const groups = [{ type: "image", formats: [{ key: "image", label: "Images" }] }];
```

**After**
```js
const groups = [
    {
        type: "image",
        formats: [
            {
                key: "image",
                label: "Images",
            },
        ],
    },
];
```

### Custom: Redundant icon span wrappers

- **Approval:** User approved banning redundant spans around a lone imported icon across Vue templates.
- **Custom filename:** `vue-templates-ban-redundant-icon-span-wrappers-P1.js`.
- **Destination:** `rules/general/`; app and shared-package Vue templates.
- **Behavior:** Report spans whose sole meaningful child is an imported icon. Icon-plus-text and multiple-child wrappers are excluded. Use existing import-aware icon detection, including aliases, namespace imports, and scope resolution.
- **Fix policy:** Unwrap plain spans and transfer a single valid `v-if` or `v-else` to the icon, preserving icon source and neighboring branch order. Wrappers with other attributes, conflicting icon structural directives, meaningful child content, comments in discarded gaps, sensitive contexts, or nearby line-sensitive directives remain manual. No new helper or dependency.
- **Overlap:** Existing label placement keeps the first icon's conditional chain together. The label helper does not autofix icon wrapping, so it does not recreate these spans.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<span v-if="libraryView === 'grid'">
    <Grid2X2 />
</span>
<span v-else>
    <List />
</span>
```

**After**
```vue
<Grid2X2 v-if="libraryView === 'grid'" />
<List v-else />
```

### Custom: Separate content after multiline opening tags

- **Approval:** User approved generic separate content lines for multiline opening tags, regardless of native element or component.
- **Custom filename:** `html-elements-require-separate-content-lines-with-multiline-opening-tags-P3.js`.
- **Destination:** `rules/general/`; app and shared-package Vue templates.
- **Behavior:** A multiline opening tag requires nonempty content to begin on the following line and the closing tag on a separate line. Compact opening tags are unaffected. Keep interpolation internals governed by the single-line interpolation rule.
- **Fix policy:** Insert newlines/indentation at outer content boundaries only. Preserve existing content, spaces, entities, attribute values, and expressions. Preformatted content, SVG text, and affected line-sensitive comments remain manual; empty elements are unaffected.
- **Overlap:** Existing child-element layout handles elements containing child elements, so this rule covers text/interpolation/comment content without duplicating that reporting. The UI single-line helper now defers for multiline opening tags and explicit `multi-liner-attributes` flags. No new shared helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<DropdownMenuCheckboxItem
    v-for="format in group.formats"
    :key="format.key">{{ format.label }}
</DropdownMenuCheckboxItem>
```

**After**
```vue
<DropdownMenuCheckboxItem
    v-for="format in group.formats"
    :key="format.key">
    {{ format.label }}
</DropdownMenuCheckboxItem>
```

### Custom: Single-line Vue interpolations

- **Approval:** User approved requiring `{{ expression }}` to stay together on one line.
- **Custom filename:** `vue-templates-require-single-line-interpolations-P3.js`.
- **Destination:** `rules/general/`; interpolations in app and shared-package Vue templates, independently of UI layout flags.
- **Behavior:** Report multiline mustache interpolations and join safe whitespace gaps between tokens. Keep one space inside each brace pair when fixing. Preserve expression tokens and surrounding tag/content layout.
- **Fix boundaries:** Comments, multiline literal tokens, multiline statement/class/type-member bodies, unknown AST nodes, and affected line-sensitive directives remain manual. Never remove separators or alter string/template-literal values. Attribute expressions are excluded by the mustache-token guards.
- **Overlap:** Complements `vue-templates-require-mustache-spacing-P3.js`; existing component single-line fixes already agree for simple interpolations. No new shared helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
{{
    format.label
}}
```

**After**
```vue
{{ format.label }}
```

### Custom: Require label spans in DropdownMenuCheckboxItem

- **Approval:** User approved applying Button's label conventions to checkbox menu items and adjusting shared label handling for named indicator slots.
- **Owning rule:** `rules/consumer/ui-dropdown-menus-require-conventions-P2.js`; add `label-required`, `label-after-first-icon`, `label-sr-only-when-dynamic`, and `no-blank-line-between-children` to `dropdownMenuCheckboxItemFlags`, reused at every declared checkbox-item position.
- **Behavior:** Require the first direct span to contain a nonempty static label. Default-slot text belongs in spans. Keep dynamic display text in a separate visible span and hide the static label with exactly `class="sr-only"` when dynamic display content exists. Static wording is never invented. Additional bare static text is reported and safely wrapped when a valid label already exists, including for other label-required components.
- **Named slots:** Extend existing `helpers/ui-labels.js` to exclude direct template slots with a static non-default name from label placement and dynamic detection, and permit static-label wrapping beside them. Preserve named slots and their content. Default or unknown dynamic slot names do not receive this exemption. Position the label after leading named slots when there is no direct icon.
- **Fix policy:** Wrap unambiguous static text while retaining entities and surrounding whitespace. Existing bare-interpolation wrapping applies once a valid static label exists. Mixed content, missing static wording, and unsafe/preformatted content remain manual. Existing visibility and conditional-icon-chain handling remain in force. No new rule architecture or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<DropdownMenuCheckboxItem>
    <template #indicator-icon>
        <Minus />
    </template>
    All file types
</DropdownMenuCheckboxItem>
```

**After**
```vue
<DropdownMenuCheckboxItem>
    <template #indicator-icon>
        <Minus />
    </template>
    <span>All file types</span>
</DropdownMenuCheckboxItem>
```

### Custom: Synchronize Button label attributes silently

- **Approval:** User requested automatic `aria-label` and `title` derived from the static label span, without missing-attribute violations. Subsequently clarified that visible and sr-only spans both qualify; sr-only is not a prerequisite.
- **Owning rule:** `rules/consumer/ui-buttons-require-conventions-P2.js`.
- **Behavior:** During the runner's autofix passes, add missing static `aria-label` and `title` attributes or update stale static values to match the existing stable static label span. Its visibility and classes do not control synchronization: visible, sr-only, and classless spans qualify. Decode and normalize label text through `uiLabel`, then escape it for quoted attributes. Label fixes can establish the source span on an earlier ESLint fix iteration.
- **Reporting:** Internal fix reports exist only while the runner sets `ESLINT_PASS`. Final reports and ordinary editor linting do not report missing `aria-label` or `title`. Direct ESLint runs without the runner's pass environment do not perform this synchronization.
- **Boundaries:** Do not invent label text, use dynamic display text, change existing bound/spread attribute values, rewrite multiline attributes, or resolve ambiguous duplicate attributes. Existing label/visibility rules remain responsible for correcting the source span. The first direct span remains the label source; Buttons without a valid static label are skipped.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<Button size="icon">
    <X />
    <span class="sr-only">Clear selection</span>
</Button>
```

**After**
```vue
<Button aria-label="Clear selection" title="Clear selection" size="icon">
    <X />
    <span class="sr-only">Clear selection</span>
</Button>
```

### Custom: Static and dynamic label visibility

- **Approval:** User approved exact `class="sr-only"` for hidden static labels and removal of `sr-only` from dynamic display spans.
- **Owning rule:** `rules/consumer/ui-buttons-require-conventions-P2.js`, through the existing `helpers/ui-labels.js` helper.
- **Behavior:** Button sizes `icon` and `icon-*` hide the stable static label. Separate dynamic display content also hides the static label. Hidden labels have exactly `class="sr-only"`, with other static classes removed. Dynamic direct-child spans remain visible and retain their other classes when `sr-only` is removed. Ordinary static labels on non-icon Buttons remain visible.
- **Shared scope:** Exact hidden-label classes and visible dynamic spans apply to existing users of `label-sr-only-when-dynamic`, including dropdown items. Icon-size handling is Button-specific. Existing label creation, placement, and comment inference remain in place.
- **Fix policy:** Autofix unambiguous static class attributes only. Unknown Button sizes and uncertain/bound classes are manual; preserve bindings, comments, and multiline attribute source. Literal bound size values can be recognized by the existing attribute reader.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<Button size="default">
    <Check />
    <span class="font-medium">Selected count</span>
    <span class="sr-only font-medium">{{ value.selected }}</span>
</Button>
```

**After**
```vue
<Button size="default">
    <Check />
    <span class="sr-only">Selected count</span>
    <span class="font-medium">{{ value.selected }}</span>
</Button>
```

### Custom: Single-line native opening tags below four attributes

- **Approval:** User approved the proposal, then set the minimum attribute count for allowing wrapped opening tags to four. Text length does not affect this rule.
- **Custom filename:** `html-opening-tags-require-single-line-below-four-attributes-P3.js`.
- **Destination:** `rules/general/`; native elements and `<template>` tags in app and shared-package Vue templates.
- **Implementation status:** Written; no tests or checks run.
- **Behavior:** Join a multiline opening tag when it has zero to three attributes. Four or more attributes may remain wrapped; this rule does not force them to wrap. Do not wrap or join child text. Skip multiline attribute values/expressions. Component layouts remain owned by UI rules.
- **Fix policy:** Edit only whitespace around the attribute, preserving its source and all child content. Keep `>` adjacent to the attribute and one space before `/>`. Boundaries affected by line-sensitive comments remain report-only.
- **Overlap:** Complements `html-opening-tags-require-inline-closing-markers-P3.js` with matching closing-marker spacing. Does not compete with component `multi-liner-attributes` flags. Uses the installed Vue utilities and existing parser services; no new shared helper.

**Before**
```vue
<p
    v-else>Select a file to inspect it.</p>
```

**After**
```vue
<p v-else>Select a file to inspect it.</p>
```

### Custom: Remove empty static class attributes

- **Approval:** User approved the proposal with “go”.
- **Custom filename:** `vue-templates-ban-empty-class-attributes-P1.js`.
- **Destination:** `rules/general/`; all app and shared-package Vue templates.
- **Implementation status:** Written; no tests or checks run.
- **Behavior:** Delete static `class=""`, `class=''`, and class attributes containing only HTML whitespace from native elements and components. Leave dynamic `:class` expressions, valueless attributes, and nonempty classes untouched.
- **Fix policy:** Remove the attribute and preceding horizontal whitespace; preserve physical line breaks and all other attributes. Removing the attribute intentionally changes attribute-presence selectors such as `[class]`.
- **Source/helpers and overlap:** Existing Vue template visitor utility; standalone default-exported rule. No duplicate empty-class coverage found. No new helper or dependency.

**Before**
```vue
<Button class="" @click="toggleTrash">
```

**After**
```vue
<Button @click="toggleTrash">
```

### Custom: Central approved attribute vocabulary and ordering

- **Approval:** User approved `html-opening-tags-require-attribute-order-P2.js`, full unknown-attribute reports, and developer approval for additions. Subsequently approved consolidating each ordinary attribute name into one list entry that covers its static and shorthand-bound forms, always static first.
- **Destination/scope:** `rules/general/`; native and component opening tags within Vue templates across apps and shared packages.
- **Authority:** The rule's current `attributeOrder` list is authoritative. Preserve the developer's expanded list and name order; remove redundant bound entries paired with listed ordinary names. Do not infer approvals from existing component usage or former local order lists. Missing attributes are skipped rather than added.
- **Static/bound ordering:** Each ordinary entry, such as `class`, permits `class` then `:class` within its list position. The next listed name follows both forms; absent forms are skipped. Actual attributes and values remain distinct. Every new ordinary name still needs developer approval regardless of whether authored statically or with `:`.
- **Other exact matching:** Directives/events, longhand bindings, case, dynamic arguments, and modifiers keep exact approval entries. `class` does not automatically approve `v-bind:class` or `:class.prop`; `@click` does not approve `@click.exact`. No wildcard approval for data or ARIA attributes. Dynamic keys/spreads are recognized by their written key only; this does not infer their runtime properties.
- **Unknown keys:** Report every unlisted key in full without truncation and identify its element/location. Tell agents to stop and ask the developer how to proceed and where to place an approved addition. No automatic addition, removal, renaming, suppression, or order fix on that element. README records the mandatory agent instruction; the linter cannot enforce authorship or conversation behavior.
- **Order fixes:** Stable ordering of approved existing attributes, with static before shorthand-bound forms. Move complete attribute source tokens after checking only pairs whose relative order reverses. Structural directives such as `v-if` may cross ordinary props; distinct static props may cross dynamic props/events. Unchanged relative order never creates a barrier merely because an event or expression exists elsewhere on the tag. Block crossings that reverse competing runtime keys, two evaluated expressions, spreads, dynamic arguments, or unknown runtime directives; keep line-sensitive comments manual. Never merge or remove the source attributes.
- **Autofix correction:** The reported Button case now permits moving static `key` before `v-if` while retaining its `@click.exact` handler. The previous whole-tag static/literal-only guard was unnecessarily restrictive and has been replaced with pairwise crossing checks. No tests or checks run.
- **Previous coverage:** Remove the per-component `attributeOrder` option and generated ordering checks, along with the old `ui-attribute-order.js` helper and declarations in archived Input/Dialog/AlertDialog rules. One central owner prevents conflicting orders.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<div title="Selected items" class="selection" id="selection"></div>
```

**After**
```vue
<div id="selection" class="selection" title="Selected items"></div>
```

**Unknown attribute: report only**
```vue
<div data-this-and-that="selection"></div>
```

The full `data-this-and-that` name is reported for developer direction. Leave the source unchanged until that decision.

### Custom: Blank line after multiline template elements

- **Approval:** User approved a general rule after multiline elements, preserving compact single-liner siblings and explicit UI parent spacing.
- **Custom filename:** `html-elements-require-blank-line-after-multiline-elements-P3.js` in `rules/general/`.
- **Scope/behavior:** Native elements and components in Vue templates across apps and shared packages. Require exactly one blank line after an element spanning multiple source lines when another content sibling follows. A multiline self-closing opening tag also qualifies. Elements, interpolations, and non-whitespace text count as following content; trailing comments alone do not. No padding before a parent's closing tag and no change after single-liner elements.
- **UI precedence:** Extend existing `ui-blank-lines.js` with declaration registration from `create-ui-rules.js` and a cached parent-policy lookup. Register before priority filtering. Explicit parent `blank-line-between-children`, `no-blank-line-between-children`, `single-liner`, and `single-liner:unless-child-elements` policies own their child spacing. Keep the component `blank-line-after-if-next-sibling` flag available for explicit spacing after single-liner components.
- **Fix policy:** Preserve leading comments with the following sibling, line endings, indentation, content, and bindings. Autofix only whitespace at already line-separated markup boundaries. Text/interpolation boundaries, inline adjacency, and line-sensitive directives remain reported for manual correction. Skip preformatted contexts, `v-pre`, and SVG text contexts entirely.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<div>
    <DropdownMenu>
        ...
    </DropdownMenu>
    <span>Continue</span>
</div>
```

**After**
```vue
<div>
    <DropdownMenu>
        ...
    </DropdownMenu>

    <span>Continue</span>
</div>
```

### Custom: Strict attribute layout switching at a declared count

- **Approval:** User approved creating `single-liner-attributes-otherwise-multi-liner-at-4`, explicitly without applying it anywhere.
- **Threshold correction:** User requires a dynamic threshold, including every value 1 through 9. Accept `single-liner-attributes-otherwise-multi-liner-at-N` with a positive safe integer `N`; compile the count once and use it for layout selection. Reject zero, negatives, fractions, leading zeros, and unsafe integers. Below `N` requires single-liner; at `N` or above requires multi-liner. The four-attribute examples below illustrate one threshold, not a fixed limit.
- **Implementation:** Existing `helpers/ui-structure.js` validates the flag and `helpers/ui-line-layout.js` selects and enforces its layout. No new rule file or shared extraction.
- **Behavior:** Fewer than `N` written attributes require a single-liner opening tag. `N` or more require a multi-liner opening tag with each attribute on its own indented line below the tag name and the closing marker on the last attribute line. No character-length decision or unrestricted state. All authored attributes/directives count, including bare directives, bindings, event listeners, and spread-style `v-bind` (one written attribute).
- **Validation:** At most one attribute-layout flag per component. Existing unconditional `single-liner-attributes` and `multi-liner-attributes` remain available. Reject combinations with entire-element `single-liner` or `single-liner:unless-child-elements`, because the multi-liner branch would contradict them. Existing checks reject attribute layouts on special entries and Group.
- **Fix policy:** Reuse existing opening-tag whitespace and safe expression compaction. Preserve values and child content. Unsafe multiline values, preserved-whitespace contexts, and line-sensitive directives remain report-only. Below the threshold, multiline class arrays are reported manually instead of inheriting the older unconditional flag's exception or fighting their dedicated formatting rule.
- **Activation:** No component definitions changed; the flag is available only.
- **Implementation status:** Written; no tests or checks run.

**Three attributes: before**
```vue
<DropdownMenuCheckboxItem
    :model-value="selected"
    @select.prevent
    @update:model-value="setSelected">
```

**Three attributes: after**
```vue
<DropdownMenuCheckboxItem :model-value="selected" @select.prevent @update:model-value="setSelected">
```

**Four attributes: before**
```vue
<DropdownMenuCheckboxItem :model-value="selected" class="ml-4" @select.prevent @update:model-value="setSelected">
```

**Four attributes: after**
```vue
<DropdownMenuCheckboxItem
    :model-value="selected"
    class="ml-4"
    @select.prevent
    @update:model-value="setSelected">
```

### Custom: Component spacing only when sibling content follows

- **Approval:** User approved the component flag `blank-line-after-if-next-sibling` instead of a conditional `BlankLine` entry.
- **Owning rules:** `rules/consumer/ui-sidebars-require-conventions-P2.js` and `rules/consumer/ui-dropdown-menus-require-conventions-P2.js`. Enable on Sidebar and DropdownMenu; remove Sidebar's trailing required `BlankLine`.
- **Implementation:** Extend existing `helpers/ui-structure.js`, `helpers/ui-blank-lines.js`, and the spacing message catalog in `helpers/create-ui-rules.js`. No new rule file, shared extraction, or dependency.
- **Behavior:** On each matching root or nested component, require exactly one blank line before its next actual content sibling, even under a native parent. Elements, interpolations, and non-whitespace text count. Whitespace and comments alone do not count. Keep leading standalone comments with the following content. Works for self-closing elements too.
- **Parent boundary:** If no content sibling follows, do not report or edit. In particular, do not add a blank line before the parent's closing tag. Existing padding is not removed by this flag. Explicit `BlankLine` entries keep their existing unconditional edge behavior.
- **Validation:** Only component entries support this flag; reject it on Comment, BlankLine, and Group. Reject declared child use beneath `no-blank-line-between-children`. Independent parent layout requirements must also agree.
- **Fix policy:** Reuse existing safe whitespace fixes, comment anchoring, line endings, preserved-whitespace guards, and directive guards. Text/interpolation boundaries remain manual. Do not alter content or bindings.
- **Implementation status:** Written; no tests or checks run.

**Before**
```vue
<div>
    <DropdownMenu>
        ...
    </DropdownMenu>
    <span>Continue</span>
</div>
```

**After**
```vue
<div>
    <DropdownMenu>
        ...
    </DropdownMenu>

    <span>Continue</span>
</div>
```

**Last child remains unchanged**
```vue
<div>
    <DropdownMenu>
        ...
    </DropdownMenu>
</div>
```

### Custom: Isolate private Vue script domains

- **Approval:** User explicitly requested creation of the rule, allowing access to declarations outside regions and to developer-designated public regions only.
- **Custom filename:** `vue-scripts-ban-private-cross-region-references-P1.js` in `rules/general/`.
- **Scope/behavior:** All Vue scripts across apps and shared packages. Resolve identifier references through the parser's scope manager. Report reads, writes, calls, aliases, closures, and type references from a named, matched region to a binding declared in a different private region. Property operations are caught through their root binding reference. Lexical shadowing and destructured declarations retain their actual binding ownership. Multiple declarations of the same binding do not hide a private owner.
- **Ownership:** The innermost named, matched region owns each declaration/reference. Identical titles do not merge regions. Markers in separate script blocks cannot pair. References originating outside regions are outside this rule; the containment rule governs non-exempt script statements there. Templates remain outside script isolation.
- **Exceptions:** Bindings outside all regions are accessible. A target region whose title contains the exact, case-sensitive standalone token `#PUBLIC` is accessible. Public visibility is directional: a public region still cannot reference another private region. A public parent does not expose a private nested region.
- **Developer-only decision:** Only the developer may add `#PUBLIC` to region titles. LLMs, agents, and automated fixes must never add it, including to resolve violations. Leave unresolved dependencies reported for the developer. ESLint cannot determine authorship from source text.
- **Fix policy:** Report-only. Keep operations in their owning domain or remove the dependency while preserving behavior, scope, and initialization order. Do not silently move declarations outside regions or change visibility to bypass isolation.
- **Limits/overlap:** Enforces static binding references, not transitive runtime data flow through shared containers or dynamic properties. Existing region rules handle malformed markers and containment. Reuses `createCodeRegionVisitor`; no shared extraction or native adapter.
- **Implementation status:** Written; no tests or checks run.

**Before** (private cross-domain access)
```ts
// region --- Selected Items ---
const selectedItems = reactive({
    ids: [] as string[],
});
// endregion

// region --- Selection Summary ---
const selectedCount = computed(() => selectedItems.ids.length);
// endregion
```

**After** (keep the computed value with its owning domain; opening padding is handled by existing formatting)
```ts
// region --- Selected Items ---
const selectedItems = reactive({
    ids: [] as string[],
});

const selectedCount = computed(() => selectedItems.ids.length);
// endregion
```

### Custom: Require domain regions around Vue script code

- **Approval:** User explicitly requested creation of the rule.
- **Custom filename:** `vue-scripts-require-domain-code-regions-P1.js` in `rules/general/`.
- **Scope:** All Vue script blocks across apps and shared packages.
- **Behavior:** Each non-exempt top-level statement must be completely enclosed by a standalone, titled opening region and its matched standalone closing marker within the same script block. Nested statements are covered by their enclosing statement. Regions inside a statement cannot satisfy containment of that statement. Nested regions use stack pairing; an unclosed opening alone provides no coverage.
- **Exceptions:** Imports (including TypeScript import-equals declarations), interfaces, and a single top-level `const props` declarator initialized by recognized `defineProps` or `withDefaults(defineProps(...))` in script setup. Exported interfaces retain their exception. A declaration mixing props and other bindings is not exempt. Type aliases, computed values, helper forms, exports, and other executable statements need regions. Ordinary comments are not independently reported.
- **Domain guidance:** Keep related reactive objects, methods, computed values, and supporting declarations together under a meaningful domain name. A domain may own several related reactive objects. Domain identity, appropriate grouping, and whether an object is needed require manual judgment; containment does not establish semantic ownership.
- **Fix policy:** Report-only. Do not invent domain names or move code automatically. Preserve initialization order, scope, comments, and behavior.
- **Existing coverage:** Reuse `createCodeRegionVisitor` from `rules/shared/code-regions.js` and existing import/props helpers. Existing region rules retain ownership of marker syntax, 120-character opening padding, closing format, pairing diagnostics, and blank lines. No shared extraction.
- **Implementation status:** Written; no tests or checks run.

**Before**
```ts
const selectedItems = reactive({
    ids: [] as string[],
});
```

**After** (opening padding is handled by the existing formatting rule)
```ts
// region --- Selected Items ---
const selectedItems = reactive({
    ids: [] as string[],
});
// endregion
```

### Custom: Nonempty reactive domains and spacing after declarations

- **Approval:** User requested banning empty reactive objects and a blank line after every reactive const/let declaration.
- **Custom filename:** `vue-scripts-ban-empty-reactive-objects-P1.js` in `rules/general/`.
- **Empty-domain behavior:** Report empty object literals passed to the imported Vue `reactive` function anywhere in Vue scripts. Comments alone do not count as content; properties and methods do. Use existing import resolution for aliases, namespace imports, and shadowing, and unwrap TypeScript assertions. Unknown arguments and spreads are not assumed empty. Report-only: initialize meaningful domain state/behavior or remove the unused placeholder; never invent dummy fields.
- **Spacing owner:** Extend `js-statements-require-blank-line-after-variable-groups-P3.js`. Each const/let declaration with a direct Vue `reactive(...)` initializer ends its own group, including before another variable declaration. Applies in supported JS/TS files and Vue scripts, at top level and in nested statement lists. Multiple declarators in one statement remain one declaration; do not split them.
- **Fix policy:** Autofix missing spacing using existing comment/directive and line-ending handling. Preserve comments and existing blank lines. No padding at file/block/script boundaries, no loop-header edits, and no separation across Vue script blocks. Line-sensitive cases remain manual.
- **Implementation status:** Written; no tests or checks run. No shared extraction or dependency.

**Before**
```ts
const uploads = reactive({});
const selectedItems = reactive({
    ids: [] as string[],
});
const preferences = reactive({
    view: "grid",
});
```

**After** (initialize actual domain content manually; spacing is automatic)
```ts
const uploads = reactive({
    files: [] as File[],
});

const selectedItems = reactive({
    ids: [] as string[],
});

const preferences = reactive({
    view: "grid",
});
```

### Custom: Keep Vue behavior with its owning domain

- **Approval:** User approved banning top-level functions and clarified English-style domain and method naming.
- **Custom filename:** `vue-scripts-ban-top-level-functions-P1.js`.
- **Destination:** `rules/general/`; script blocks in all app and shared-package Vue files.
- **Behavior:** Report direct top-level function declarations, including async/generator declarations, TypeScript overload/declare signatures, exported declarations, and default-exported function expressions/arrows. Imported functions, nested helpers, callbacks, and object methods remain allowed. Function-valued top-level variables remain covered by `vue-scripts-require-reactive-object-storage-P1.js` rather than receiving duplicate reports here.
- **Domain policy:** Related state and behavior belong together in an object with one coherent feature or responsibility. Never dump unrelated page state into a generic `state` object. A domain may contain one field. Domain boundaries require human judgment.
- **Naming policy:** Names should read naturally in English. The object supplies the subject (`selectedItems`), and its methods supply the action (`selectedItems.clear()` or `selectedItems.delete()`), without repeating the subject (`selectedItems.deleteSelectedItems()`). Standalone actions use action plus subject, such as `deleteSelectedItems`, rather than vague wording such as `deleteSelection`. These semantic naming choices are guidance, not automatically inferred lint violations.
- **Server actions:** Actual server delete/update/insert operations belong to `useInertiaHelperForm`, not an ordinary reactive object. The storage rule allows calls resolved to the `useInertiaHelperForm` export from `workspace-packages/inertia-helper`, including aliases/namespace imports through the existing import resolver. Do not exempt arbitrary composables or unrelated same-named functions. Existing reactive, computed, props, and HTML element exceptions remain.
- **Fix policy:** Report-only. Choose the owner and update references manually, preserving hoisting, initialization order, closures, and `this` behavior. No new shared helper or dependency.
- **Implementation status:** Written; no tests or checks run.

**Before**
```ts
const selectedItems = reactive({
    ids: [] as string[],
});

function clearSelectedItems() {
    selectedItems.ids = [];
}

clearSelectedItems();
```

**After**
```ts
const selectedItems = reactive({
    ids: [] as string[],
    clear() {
        selectedItems.ids = [];
    },
});

selectedItems.clear();
```

### CSS006. Remove blank lines at style tag boundaries

- **Approval:** Explicit user instruction “go” following the boundary-padding proposal on 2026-11-11.
- **Custom filename:** `vue-styles-ban-blank-lines-at-tag-boundaries-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Implementation status:** Written as [vue-styles-ban-blank-lines-at-tag-boundaries-P3.js](rules/general/vue-styles-ban-blank-lines-at-tag-boundaries-P3.js); not executed or tested.
- **Priority/scope:** P3; leading and trailing padding inside parsed CSS/PostCSS style blocks in Vue files across apps and shared packages. Follow the existing CSS helper's language selection and invalid-CSS reporting.
- **Behavior:** Remove blank lines immediately after the opening style tag and before the closing style tag. Reduce two or more boundary line breaks to one, preserving the retained line ending and indentation. Preserve inline blocks and boundaries already containing one line break. Empty whitespace-only blocks receive a single edit rather than overlapping opening/closing edits.
- **Source/helpers:** Reuse forEachVueStyle from rules/consumer/shared/vue-styles.js. Use PostCSS root trailing padding so whitespace inside comments, literal values, or an unterminated custom-property value is not mistaken for closing-tag padding. Preserve the helper's BOM offset adjustment. No new shared helper or dependency.
- **Fix policy:** Autofix boundary whitespace only. Preserve comments, stylesheet contents, line-ending style, and the indentation of content and closing tags. Padding after a trailing line-sensitive comment directive is reported for manual correction. Unsupported preprocessors are skipped; malformed CSS remains manual through the existing helper.
- **Overlap:** vue-styles-require-blank-line-between-css-rules-P3.js retains one blank line between CSS rules. vue-styles-require-block-brace-layout-P3.js owns CSS brace padding, not style-tag padding. Do not remove blank lines from the stylesheet interior or normalize value whitespace.
- **User extensions/unresolved questions:** None. Use the existing standalone meta/create rule architecture and naming conventions.

**Before**
```vue
<style scoped>

.rule-sandbox {
    min-height: 600px;
}

.demo-controls {
    margin-bottom: 19px;
}


</style>
```

**After**
```vue
<style scoped>
.rule-sandbox {
    min-height: 600px;
}

.demo-controls {
    margin-bottom: 19px;
}
</style>
```
