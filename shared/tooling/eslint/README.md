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

Only custom rules are enabled. Vue, Stylistic, and TypeScript presets are disabled. TypeScript parsing remains enabled for TypeScript files and Vue scripts; Vue files retain `vue-eslint-parser` with TypeScript script parsing.

Run these commands from the workspace root. Each run validates rule definitions and applies custom autofixes in priority order. The final report revisits unresolved custom rule/file pairs. The config determines which general, meta, provider, and consumer rules apply to each source file.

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

- When banning a deprecated API, syntax, option, or behavior, use `deprecated` in the filename's descriptive portion immediately after `ban`: `category-subject-ban-deprecated-description-P<number>.js`. For example: `vue-scripts-ban-deprecated-dollar-listeners-P1.js`. It is a descriptive keyword, not a category, subject, group, prefix, or replacement for the `ban` policy keyword.
- Treat each UI component as one atomic rule file containing its helper-generated checks and custom checks. Use [create-ui-rules.js](helpers/create-ui-rules.js) to generate and combine its checks. Give other independently enforceable constraints their own rule files.
- Reuse existing parsers, bindings, and helpers. Explain proposed shared extractions before implementing them.
- Standalone rules default-export their own `meta` and `create(context)` implementation. Use installed rule source as a foundation and reuse suitable utilities; keep detection and reporting in the custom rule instead of delegating to a native rule through an adapter. Preserve source notices for adapted code in [UPSTREAM-LICENSES.md](UPSTREAM-LICENSES.md).
- Autofixes must preserve valid syntax, behavior, comments, line endings, and unrelated code except for changes explicitly required by the rule. Account for aliases, shadowing, nested syntax, and repeated runs. Report a manual correction when a safe rewrite requires judgment.
- Reuse ESLint's native checks for exports, message catalogs, schemas, and fixer metadata.

## Domains and code regions

A domain is a coherent feature, responsibility, or thing the component manages: selected items, a details sidebar, creating a folder, uploads, or display preferences. Organize code around these responsibilities. Unrelated state must not be collected in a generic `state` object merely to satisfy the reactive-storage rule.

Each domain belongs in its own named code region. Keep the domain's reactive objects, methods, related computed values, and other supporting declarations together inside that region. Name the region for the responsibility it contains, rather than technical categories such as “Variables” or “Functions”. Preserve initialization order and dependencies when arranging regions.

Each domain region should contain its reactive object or objects. A domain may need several reactive objects when they represent distinct, related parts of the same responsibility; a region is not limited to one object. Conversely, do not merge unrelated responsibilities just because they each have little state. A reactive object may have one meaningful field, but must not be empty.

Reactive objects own both state and behavior. Keep methods with the state they operate on, rather than leaving component functions at the top level. Names should read naturally in English: an object supplies the subject and its methods supply the action. Use `selectedItems.clear()`, not `selectedItems.clearSelectedItems()`. Standalone actions should name both action and subject, such as `deleteSelectedItems`.

Actual server operations belong to `useInertiaHelperForm` objects within the relevant domain region. Keep broader domain state in its reactive objects; do not replace the form helper with ordinary reactive methods for server delete, update, or insert operations. Computed values, props, and HTML element references retain their existing storage exceptions.

Region markers use the existing code-region conventions: a titled `region` opening, padded to 120 characters, a matching `endregion`, and the required surrounding blank lines. [vue-scripts-require-domain-code-regions-P1.js](rules/general/vue-scripts-require-domain-code-regions-P1.js) requires complete Vue script statements inside named, matched regions. Imports, interfaces, and top-level `const props` initialized with `defineProps` or `withDefaults(defineProps(...))` in script setup may remain outside. Other declarations, including type aliases, computed values, and Inertia helper forms, belong inside their domain regions. Ordinary comments are not independently required to be enclosed; preserve their attachment to the code they describe.

The containment rule reports manual corrections. Domain boundaries, meaningful names, and which related objects share a region still require human judgment; the rule cannot determine whether code belongs to the correct business domain. Existing region rules own marker syntax, formatting, and pairing.

### Domain isolation and developer-controlled visibility

Each domain is private by default. Code in one region must not read, call, change, alias, or otherwise reference bindings declared in another private region. Keep operations with the domain that owns them. Bindings declared outside all regions, including imports, interfaces, and `const props`, remain accessible.

A region becomes accessible to other regions only when its title contains the exact, case-sensitive standalone token `#PUBLIC`. This exposes the target region; it does not permit that region to access other private regions. Nested regions have their own ownership and visibility: a public parent does not automatically expose a private child. Regions with identical titles are still separate domains.

**Only the developer may add `#PUBLIC` to a region title. LLMs, agents, and automated fixes must never add this marker, including to silence an isolation violation.** If a dependency cannot be resolved within the private-domain policy, leave it reported for the developer's decision. ESLint can recognize the marker but cannot establish who authored it.

[vue-scripts-ban-private-cross-region-references-P1.js](rules/general/vue-scripts-ban-private-cross-region-references-P1.js) reports resolved cross-region binding references in Vue scripts, including reads, writes, closures, and type references. It respects lexical shadowing and performs no autofixes. This is static binding enforcement, not runtime data-flow analysis of values passed through shared objects or dynamic property access. Existing region rules handle malformed markers; template access is outside this script-only isolation rule.

## UI blank-line entries

Use the component flag `blank-line-after-if-next-sibling` to separate a component from following sibling content without adding padding before its parent's closing tag:

```js
Sidebar: {
    flags: ['required', 'blank-line-between-children', 'blank-line-after-if-next-sibling'],
}
```

This flag works on root and nested declared components, including under native parents. It requires exactly one blank line before the next element, interpolation, or non-whitespace text sibling. Leading comments stay attached to that sibling; comments alone at the end do not trigger spacing. When no content sibling follows, the flag makes no change, including to existing padding. Self-closing components are supported too. Safe markup gaps are autofixed; text-sensitive content, preserved whitespace, and line-sensitive directives remain manual.

This is a component flag, not a `BlankLine` flag. Remove a trailing required `BlankLine` entry when replacing unconditional boundary padding with this behavior. Do not combine it on declared children with their parent's `no-blank-line-between-children` flag. Existing independent parent layout policies must agree with the requested sibling spacing.

`BlankLine` supports leading, interior, and trailing positions. Required entries enforce exactly one blank line. Around a root component, spacing belongs outside that component; at the edges of a `children` list, spacing belongs inside the parent's tags.

```js
export const structure = [
    {BlankLine: {flags: ['required']}},
    {Comment: {flags: ['required']}},
    {Sidebar: {flags: ['required']}},
    {BlankLine: {flags: ['required']}},
];
```

Leading comments stay attached to the following component, with the blank line before the comment. `Comment` still immediately precedes its component declaration. Interior blank lines do not create edge padding when optional neighboring components are absent. In unordered children, a blank line before a component applies to each occurrence; a trailing entry applies after each occurrence of the preceding component. A list containing only blank-line entries has no component to anchor and is invalid.

Autofixes preserve line endings and comments. Text-sensitive boundaries, preformatted content, and line-sensitive directives remain manual. Required child `BlankLine` entries conflict with `no-blank-line-between-children` and remain invalid together.
