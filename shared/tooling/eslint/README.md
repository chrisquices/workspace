# ESLint

## Read the owning code

Read the relevant code and its header comments before creating or changing a rule. Keep policy guidance and allowed values beside their implementation.

Before suggesting, explaining, creating, or editing a rule, review existing rule files and enabled ESLint rules for duplicate coverage, overlapping constraints, and conflicting fixes. Mention relevant findings with the proposal.

| Concern | Read |
|---|---|
| Filename structure and parsing | [rule-filename.js](rules/meta/shared/rule-filename.js) |
| Allowed categories | [Category rule](rules/meta/eslint-rules-require-category-prefix-P1.js) |
| Allowed subjects per category | [Subject rule](rules/meta/eslint-rules-require-subject-P1.js) |
| Policy keyword | [Policy rule](rules/meta/eslint-rules-require-policy-keyword-P1.js) |
| Filename casing | [Kebab-case rule](rules/meta/eslint-rules-require-kebab-case-filenames-P1.js) |
| Priority suffix and priority responsibilities | [Priority rule](rules/meta/eslint-rules-require-priority-suffix-P1.js) |
| Exported scheduling values | [Pass-export rule](rules/meta/eslint-rules-ban-exported-pass-values-P1.js) |
| Rule descriptions | [Description rule](rules/meta/eslint-rules-require-descriptions-P1.js) |
| Reports and agent-facing messages | [Message-ID rule](rules/meta/eslint-rules-require-message-ids-P1.js) |
| Discovery, validation, parsers, and file scope | [eslint.config.js](eslint.config.js) |
| Sequential fixing | [run-eslint.js](run-eslint.js) |

## Run ESLint

The base configuration enables `vue.configs['flat/recommended']`, `stylistic.configs.recommended`, and `ts.configs.recommended`. Vue and Stylistic cover JavaScript, TypeScript, and Vue files throughout the workspace, including shared packages. TypeScript's preset covers TypeScript files and Vue scripts without requiring project type information. Vue files retain `vue-eslint-parser` with TypeScript script parsing.

Preset defaults are unchanged, including Stylistic's two-space indentation, single quotes, and no semicolons. Custom rules remain enabled on top; placing them later does not disable a conflicting packaged rule with a different rule ID. For example, `html-opening-tags-require-inline-closing-markers-P3.js` conflicts with Vue's default closing-bracket newline policy for multiline tags.

Run these commands from the workspace root. Each run validates rule definitions, applies the recommended preset fixes once, then applies custom autofixes in priority order. The final report checks all preset rules on every linted file and revisits unresolved custom rule/file pairs. The config determines which general, meta, provider, and consumer rules apply to each source file.

Run against the entire workspace.

```sh
./run-eslint.js
```

Select one file or folder using an absolute path or a path relative to the current working directory. Use one target option per run.

```sh
./run-eslint.js --file=apps/paragon/resources/js/pages/Library/Index2.vue
./run-eslint.js --folder=shared/packages/js
```

The workspace-root entry is a symlink to the runner linked above. Running the underlying script directly also defaults to the entire workspace.

## Agent chat format

Keep chat output brief. When proposing a rule or changing its behavior, use this numbered format.

1. **Verdict** — one word, such as Recommended, Maybe, or Avoid.
2. **Filename** — the complete filename, including its priority suffix.
3. **Folder** — `general`, `consumer`, `provider`, `meta`, or another approved audience.
4. **Description** — the constraint, proposed behavior change, priority, and autofix or manual handling.
5. **Example** — target code showing before → after, or the expected result. For report-only violations, show the intended manual correction.

Use a current → proposed filename table for bulk renames. Keep completion messages brief, naming changed files and relevant verification.

## Rule placement

Place rule files directly in their audience folder under `rules/`. Use the filename category string to group rules until further notice. Categories and subjects follow the allowlists in the owning meta rules.

## General authoring guidance

- Treat each UI component as one atomic rule file containing its helper-generated checks and custom checks. Use [create-ui-rules.js](helpers/create-ui-rules.js) to generate and combine its checks. Give other independently enforceable constraints their own rule files.
- Reuse existing parsers, bindings, and helpers. Explain proposed shared extractions before implementing them.
- Autofixes must preserve valid syntax, behavior, comments, line endings, and unrelated code except for changes explicitly required by the rule. Account for aliases, shadowing, nested syntax, and repeated runs. Report a manual correction when a safe rewrite requires judgment.
- Reuse ESLint's native checks for exports, message catalogs, schemas, and fixer metadata.
