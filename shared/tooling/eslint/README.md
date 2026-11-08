# ESLint rule authoring

## Naming

Use `category-subject-policy-constraint-P<number>.js`.

Example `vue-props-require-const-declarations-P1.js`.

- Categories and subjects can contain multiple hyphenated words. Match the longest allowed category, then its longest allowed subject.
- Maintain allowed categories in `rules/meta/eslint-rules-require-category-prefix-P1.js`.
- Maintain subjects per category in `rules/meta/eslint-rules-require-subject-P1.js`.
- Use exactly one `require` or `ban` policy keyword, immediately after the subject.
- Describe the constraint in lowercase kebab case.
- Set priority through the numeric filename suffix. Remove named `pass` exports.
- The loader discovers rules recursively. Put reusable helpers under a `shared/` directory.

## Scope

Consumer rules live in `rules/consumer/`. Their filename category determines language scope.

| Category | Current scope |
|---|---|
| `js` | JavaScript and TypeScript variants, JSX, TSX, and Vue files. |
| `vue` | Vue files. |
| `general` | Every supported source type. |
| `html` | Available category with an empty subject list. Configure a parser, file scope, and approved subjects when adding HTML support. |
| `eslint` | Meta rules in `rules/meta/` target discovered rule files, including themselves. |

Consumer rules exclude `packages/js` provider source. Provider rules live in `rules/provider/` and target package source paths corresponding to their directories. Check `eslint.config.js` when changing file scope.

## Priority

Lower numbers run first. Numeric gaps allow intermediate priorities.

| Priority | Responsibility |
|---|---|
| P0 | Baseline cleanup. |
| P1 | Code transformations and token-level formatting. |
| P2 | Code organization and placement. |
| P3 | Final whitespace, spacing, and indentation. |

Rules at the same priority run together. Later priorities can refine earlier cleanup. Avoid contradictory fixes within one priority. Every fix must leave valid syntax.

## Atomicity and reuse

Each rule owns one independently enforceable constraint. Give separate constraints separate rule files, even when they target the same subject.

Reuse existing parsers, bindings, and helpers. Explain proposed shared extractions before implementing them. Keep shared factories compatible with the same metadata requirements as directly exported rule objects.

## Descriptions and reports

Every resolved rule requires a nonempty `meta.docs.description` describing its constraint.

Use `messageId` in `context.report` descriptors and declare every possible ID in `meta.messages`. Use literal IDs, constant aliases, or conditional choices between known IDs. Keep report descriptors statically identifiable.

Write messages for agents. Identify the violation, describe the expected result, and give a concrete corrective action. Include relevant context, such as preserving conditional behavior during a manual move.

Use ESLint's existing checks for rule exports, message catalogs, schemas, and fixer metadata. Declare `meta.fixable` when providing fixes and `meta.hasSuggestions` when providing suggestions.

## Autofix and examples

Preserve behavior, comments, line endings, and unrelated code except for changes explicitly required by the rule. Account for aliases, shadowing, nested syntax, and repeated fix runs where relevant.

When a safe rewrite requires judgment, report the required manual correction. Keep changes scoped to the requested rule and its integration.

Include concise valid, violating, and expected fixed examples when proposing a rule. For report-only violations, show the intended manual correction.

Verify syntax, config loading, category scope, and priority selection through the existing entry points. Exercise the intended lint command with focused targets.

Atomicity, message clarity, and behavior preservation require review in addition to deterministic checks.
