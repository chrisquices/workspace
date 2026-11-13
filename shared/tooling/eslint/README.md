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

UI rule filename subjects use plural component names: `ui-buttons-require-conventions-P2.js`, `ui-button-groups-require-conventions-P2.js`, `ui-context-menus-require-conventions-P2.js`, `ui-dropdown-menus-require-conventions-P2.js`, and `ui-sidebars-require-conventions-P2.js`. Archived UI filenames also use plural names while retaining their existing shorter format and trash placement. Component names inside structures remain unchanged, such as `Button` and `ButtonGroup`.

## General authoring guidance

- When banning a deprecated API, syntax, option, or behavior, use `deprecated` in the filename's descriptive portion immediately after `ban`: `category-subject-ban-deprecated-description-P<number>.js`. For example: `vue-scripts-ban-deprecated-dollar-listeners-P1.js`. It is a descriptive keyword, not a category, subject, group, prefix, or replacement for the `ban` policy keyword.
- Treat each UI component as one atomic rule file containing its helper-generated checks and custom checks. Use [create-ui-rules.js](helpers/create-ui-rules.js) to generate and combine its checks. Give other independently enforceable constraints their own rule files.
- Reuse existing parsers, bindings, and helpers. Explain proposed shared extractions before implementing them.
- Standalone rules default-export their own `meta` and `create(context)` implementation. Use installed rule source as a foundation and reuse suitable utilities; keep detection and reporting in the custom rule instead of delegating to a native rule through an adapter. Preserve source notices for adapted code in [UPSTREAM-LICENSES.md](UPSTREAM-LICENSES.md).
- Autofixes must preserve valid syntax, behavior, comments, line endings, and unrelated code except for changes explicitly required by the rule. Account for aliases, shadowing, nested syntax, and repeated runs. Report a manual correction when a safe rewrite requires judgment.
- Reuse ESLint's native checks for exports, message catalogs, schemas, and fixer metadata.

## Domains and code regions

### Inertia Helper form names

The `package-inertia-helper` category uses the `forms` subject. Its consumer rules apply to application JavaScript, TypeScript, and Vue scripts using the imported `useInertiaHelperForm`, including import aliases and namespace imports. Unrelated same-named functions are excluded.

[package-inertia-helper-forms-require-supported-action-keywords-P1.js](rules/consumer/package-inertia-helper-forms-require-supported-action-keywords-P1.js) owns the action allowlist: **new, edit, delete, rename, move, upload, search, restore, purge**. This applies whether the form is openable or not. Use **new for creating**, **edit for editing**, **delete for deleting**, **rename for renaming**, **move for moving**, **upload for uploading**, **search for searching**, **restore for restoring**, and **purge for purging**. When the operation clearly matches, correct its name and all references using that standard word, preserving behavior and the required suffix. For example, a folder-creation helper named `createFolder` should become `newFolderDialog` when openable; do not add `create` to the allowlist. Unsupported keywords are still reported. For operations outside these meanings or whose intent is unclear, agents must stop and ask the developer. Do not disguise an unsupported operation with a supported name, add keywords, or suppress diagnostics without explicit developer approval. Existing code is not evidence of approval.

[package-inertia-helper-forms-require-action-subject-suffix-names-P1.js](rules/consumer/package-inertia-helper-forms-require-action-subject-suffix-names-P1.js) requires statically known `config.openable: true` forms to use **action + subject + Dialog or AlertDialog**. Examples: `newFolderDialog`, `newFolderItemDialog`, `deleteFolderAlertDialog`, `deleteFolderItemAlertDialog`. Match AlertDialog as one suffix; `deleteAlertDialog` has no subject and is invalid. Subjects may contain multiple words. Dynamic or unresolved openable values are not assumed true; known static configuration and spreads use the existing binding resolver. Non-openable forms are outside this suffix rule.

Both rules are report-only. Update all references when manually renaming, preserve behavior and initialization order, and title the owning region from the action and subject without Dialog or AlertDialog: `deleteFolderItemAlertDialog` → Delete Folder Item. These rules enforce name structure and action vocabulary, not the business meaning of a subject. Do not migrate existing names or activate older package rules automatically.

Openable helper form names must not contain Selected as a subject word. Use the subject itself, singular for one item and plural for multiple items: `deleteSelectedFileAlertDialog` → `deleteFileAlertDialog`, `deleteSelectedFilesAlertDialog` → `deleteFilesAlertDialog`, `restoreSelectedFilesDialog` → `restoreFilesDialog`. Match words, not arbitrary substrings. Rename manually to preserve references and avoid binding collisions. Ordinary selection-state objects such as `selectedItems` remain valid; this restriction applies to openable helper form names.

### Inertia Helper definition and configuration

These rules were migrated from `shared/packages/js/inertia-helper/rules/consumer/` into the active custom-rule directory. Their old files were removed; other rules remaining in that package directory are not activated by this migration.

| Active consumer rule | Requirement |
| --- | --- |
| [package-inertia-helper-forms-require-explicit-config-booleans-P1.js](rules/consumer/package-inertia-helper-forms-require-explicit-config-booleans-P1.js) | Inline config with explicitly authored boolean literals for openable and minimumLoading; later unknown overrides are not allowed. No automatic default selection. |
| [package-inertia-helper-forms-require-config-before-form-P3.js](rules/consumer/package-inertia-helper-forms-require-config-before-form-P3.js) | One inline argument containing exactly config followed by form, both explicit inline objects. Safe call-opening/closing whitespace autofixes; structural changes remain manual. |
| [package-inertia-helper-forms-require-inline-definitions-P1.js](rules/consumer/package-inertia-helper-forms-require-inline-definitions-P1.js) | Declare fields and methods in the inline form object; reject form-member spreads and unknown computed names. Does not independently enforce method count or method order. |
| [package-inertia-helper-forms-require-openable-dialogs-P1.js](rules/consumer/package-inertia-helper-forms-require-openable-dialogs-P1.js) | Names ending in Dialog or AlertDialog require openable: true. No Sheet or Drawer naming extension. |

Config and form use multiline object layout, supplied by the existing general object-layout and indentation rules. The older single-line config requirement is not migrated. Existing values are preserved; presence of minimumLoading does not require it to be true.

```ts
const newFolderDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        // Existing fields, handleSubmit(), and submit() belong here.
    },
});
```

### Inertia Helper lifecycle callbacks

[package-inertia-helper-forms-require-explicit-lifecycle-functions-P1.js](rules/consumer/package-inertia-helper-forms-require-explicit-lifecycle-functions-P1.js) requires authored `onSuccess`, `onFinish`, and `onError` request callbacks on Inertia Helper forms to use explicit `function (...) { ... }` expressions. Missing callbacks are not required. Function references, arrows, and shorthand methods are rejected; async function expressions are allowed. Unrelated router requests and native Inertia useForm requests are outside this rule.

```ts
// Before
onError: toastFirstValidationError,
onSuccess() {
    deleteFilesAlertDialog.hide();
},

// After
onError: function (errors) {
    return toastFirstValidationError(errors);
},
onSuccess: function () {
    deleteFilesAlertDialog.hide();
},
```

Safe noncomputed shorthand methods autofix without changing their parameters or bodies. Methods using `super`, generator methods, and uncertain async prefixes remain manual. The existing arrow rule owns safe arrow conversion and lexical-binding checks. Callback references require manual wrappers that preserve arguments, receiver behavior, returned values, and promises. The pass-through-wrapper rule exempts these inline callbacks. Known options aliases and object spreads use the existing binding resolver; unresolved callback properties are not guessed.

### Domain ownership

A domain is a coherent feature, responsibility, or thing the component manages: selected items, a details sidebar, creating a folder, uploads, or display preferences. Organize code around these responsibilities. Unrelated state must not be collected in a generic `state` object merely to satisfy the reactive-storage rule.

Each domain belongs in its own named code region. Keep the domain's reactive objects, methods, related computed values, and other supporting declarations together inside that region. Name the region for the responsibility it contains, rather than technical categories such as “Variables” or “Functions”. Preserve initialization order and dependencies when arranging regions.

**Code regions are atomic: each distinct flow owns its own region.** Sharing an entity or action word does not make two flows one domain. Deleting one file and deleting multiple files are separate flows, even though both delete files. Put `deleteFileAlertDialog` and its supporting code in **Delete File**, and `deleteFilesAlertDialog` and its supporting code in **Delete Files**. Never place both in a single Delete File, Delete Files, or Deletion region merely because they are related. Similar methods, shared dependencies, or fewer isolation errors do not justify merging independently initiated flows.

Match the region title to its main reactive object or Inertia form helper, splitting camelCase into Title Case: `newFolderDialog` → New Folder, `selectedItems` → Selected Items, `preferences` → Preferences. Preserve the object's action and subject instead of rephrasing `newFolderDialog` as “Folder creation”. Omit presentation-only suffixes Dialog and AlertDialog: `renameCustomerDialog` → Rename Customer, `deleteCustomerAlertDialog` → Delete Customer. Keep words that identify the responsibility itself: `detailsSidebar` → Details Sidebar. When several related objects share a region, name it for the main owner. See the [domain code-region examples](../../../code-region-examples.md).

Each domain region should contain its reactive object or objects. Multiple objects may share a region only when they support the same atomic flow or responsibility, such as a flow's form and its supporting local state. This is not permission to group separate forms or actions that represent different flows. A region is not limited to one object, but related entities alone do not establish a shared responsibility. Do not merge separate responsibilities just because they each have little state. A reactive object may have one meaningful field, but must not be empty.

Reactive objects own both state and behavior. Keep methods with the state they operate on, rather than leaving component functions at the top level. Names should read naturally in English: an object supplies the subject and its methods supply the action. Use `selectedItems.clear()`, not `selectedItems.clearSelectedItems()`. Standalone actions should name both action and subject, such as `deleteItems`; openable helper forms also require the appropriate suffix, such as `deleteItemsAlertDialog`.

Actual server operations belong to `useInertiaHelperForm` objects within the relevant domain region. Keep broader domain state in its reactive objects; do not replace the form helper with ordinary reactive methods for server delete, update, or insert operations. Computed values, props, HTML element references, and single component template refs are exempt from reactive-object storage. Component refs must match a static template `ref` outside `v-for`; this covers Vue's `ref`, `shallowRef`, and `useTemplateRef`, including import aliases. Ordinary state refs and repeated template refs remain subject to the storage rule.

Region markers use the existing code-region conventions: a titled `region` opening, padded to 120 characters, a matching `endregion`, and the required surrounding blank lines. [vue-scripts-require-domain-code-regions-P1.js](rules/general/vue-scripts-require-domain-code-regions-P1.js) requires complete Vue script statements inside named, matched regions. Imports, type aliases, interfaces, and top-level `const props` initialized with `defineProps` or `withDefaults(defineProps(...))` in script setup are exempt from containment. App type aliases and interfaces must instead follow the types-folder rule below. Other declarations, including computed values and Inertia helper forms, belong inside their domain regions. Ordinary comments are not independently required to be enclosed; preserve their attachment to the code they describe.

The containment rule reports manual corrections. Domain boundaries, meaningful names, and which related objects share a region still require human judgment; the rule cannot determine whether code belongs to the correct business domain. Existing region rules own marker syntax, formatting, and pairing.

### App type placement

[js-types-require-types-folder-P1.js](rules/consumer/js-types-require-types-folder-P1.js) requires every named type alias and interface in apps to live under a directory named exactly `types`, including its subdirectories. The directory may be anywhere; filenames are unrestricted. For example, `resources/js/types/library.ts` and `features/library/types/items.ts` are both valid. The rule also covers nested and exported declarations. It reports manual extraction so exports, imports, generic parameters, and dependencies can be preserved.

Shared packages are outside this consumer rule and may keep declarations in their component files. Ordinary annotations, type references, generic arguments, assertions, and inline `defineProps<{ ... }>()` remain allowed. Enums and classes are outside this named-type placement rule. The general imports/types/props ordering rule retains its existing name and behavior for local declarations; imported app types participate in the imports section. Type-formatting and region-isolation rules remain unchanged.

### Domain isolation and developer-controlled visibility

Each domain is private by default. Code in one region must not read, call, change, alias, or otherwise reference bindings declared in another private region. Keep operations with the domain that owns them. Bindings declared outside all regions, including imports, interfaces, and `const props`, remain accessible.

A region becomes accessible to other regions only when its title contains the exact, case-sensitive standalone token `#PUBLIC`. This exposes the target region; it does not permit that region to access other private regions. Nested regions have their own ownership and visibility: a public parent does not automatically expose a private child. Regions with identical titles are still separate domains.

**Only the developer may add `#PUBLIC` to a region title. LLMs, agents, and automated fixes must never add this marker, including to silence an isolation violation.** If a dependency cannot be resolved within the private-domain policy, leave it reported for the developer's decision. ESLint can recognize the marker but cannot establish who authored it.

[vue-scripts-ban-private-cross-region-references-P1.js](rules/general/vue-scripts-ban-private-cross-region-references-P1.js) reports resolved cross-region binding references in Vue scripts, including reads, writes, closures, and type references. It respects lexical shadowing and performs no autofixes. This is static binding enforcement, not runtime data-flow analysis of values passed through shared objects or dynamic property access. Existing region rules handle malformed markers; template access is outside this script-only isolation rule.

## Central attribute vocabulary and order

[html-opening-tags-require-attribute-order-P2.js](rules/general/html-opening-tags-require-attribute-order-P2.js) owns the ordered `attributeOrder` list for native elements and components in Vue templates across apps and shared packages. Skip absent attributes; never insert them merely because they appear in the list. Component structures no longer accept a separate `attributeOrder` property.

The rule's list is the authoritative vocabulary and order. Only the developer authorizes new names and their positions. Existing attributes elsewhere in the codebase are not automatically approved or imported into the list.

List each ordinary attribute name once. An entry such as `class` approves both `class` and `:class` at the same list position, always ordered static first and bound second. They remain separate attributes with their own values. When either form is absent, skip it; the next attribute name follows both forms of the previous name. This applies equally to approved data and ARIA names. Unknown names are reported whether static or bound; there are no wildcard approvals for `data-*` or `aria-*`.

Other directives and events retain exact entries. Casing, longhand bindings, dynamic arguments, and modifiers are not automatically consolidated: `class` does not implicitly approve `v-bind:class` or `:class.prop`, and `@click` does not approve `@click.exact`. Dynamic directive keys are matched as written; approving a `v-bind` spread key does not statically enumerate or validate its runtime properties.

Every unlisted key is reported in full, without truncation, with its element and location. Unknown attributes are never removed, renamed, or added to the list automatically, and the rule skips reordering that element until its unknown keys are resolved.

**Agents must stop on unknown-attribute reports and ask the developer how to proceed. Do not add support, rename or remove the attribute, or suppress the diagnostic without explicit developer approval.** Approval must also establish the entry's position in the central order. ESLint supplies the diagnostic; this instruction governs agent behavior.

Known attributes autofix by moving whole attribute source tokens while retaining values and surrounding whitespace. Binding expressions, including calls, arrays, objects, comparisons, and conditionals, are reorderable by project convention: rendering must not depend on attribute evaluation order. The rule does not inspect function bodies or getters for side effects; order-dependent expressions can change behavior when reordered and violate this convention. Safety checks apply to pairs whose relative order actually changes, not every attribute on the tag. Competing runtime keys, same-event handlers, spreads, dynamic arguments, unrecognized runtime directives or binding modifiers, intervening non-whitespace content, and line-sensitive comments retain their protections. In particular, a reversed static/bound pair is still reported for the required order but is not automatically swapped when it could change which value wins. Sharing a vocabulary position never merges or removes the actual attributes. When autofix is blocked, the diagnostic identifies the first blocking attribute pair or source/comment boundary instead of implying that the first misplaced attribute caused the block.

## UI rule flag reference

These are the flags supported by [create-ui-rules.js](helpers/create-ui-rules.js), as parsed by [ui-structure.js](helpers/ui-structure.js). Flags belong to the declared structure position; setting a flag on one occurrence does not automatically change every declaration of that component elsewhere. Each entry must select exactly one of `required`, `optional`, or `forbidden`, and flag values cannot be duplicated.

### Shared transparent wrappers

UI structures recognize these wrappers centrally, without per-rule exceptions or extra flags:

| Wrapper | Children checked against the surrounding structure |
|---|---|
| `Transition` | Its direct content |
| `ContextMenu` | The content of its single direct `ContextMenuTrigger`, with `as-child` enabled |
| `Tooltip` | The content of its single direct `TooltipTrigger`, with `as-child` enabled |

```vue
<Grid>
    <ContextMenu>
        <ContextMenuTrigger as-child>
            <GridItem>...</GridItem>
        </ContextMenuTrigger>
        <ContextMenuItems />
    </ContextMenu>
</Grid>
```

The Grid structure sees `GridItem` as its child. GridItem still receives all declared child, prop, label, comment, and layout checks. The surrounding Grid structure does not inspect the menu's other content; independent ContextMenu rules still apply normally.

Direct children, nested wrappers, repeated occurrences, and mixtures of wrapped and direct children are supported. An explicitly declared wrapper at that structure position always takes precedence, including forbidden declarations. Arbitrary wrappers are not transparent. Missing or multiple triggers, empty wrappers, and triggers without proven `as-child` remain visible to ordinary structure diagnostics. Static `as-child`/`as-child=""` and a literal `:as-child="true"` are supported; false, unresolved bindings, binding spreads, and dynamic binding arguments do not establish transparency.

The AST remains unchanged. Parent validation uses the same logical children as structure matching. Comments and spacing at outer boundaries anchor to the enclosing wrapper; boundaries between children within one wrapper remain inside it. Prop and element-layout fixes target the actual child. Safe order fixes move complete wrapper subtrees with their comments, never extract a child from its wrapper. Reordering multiple logical children sharing one wrapper remains manual, as do the existing conditional and directive-sensitive cases.

### Extracted component roots

Components supplied directly through a slot template, such as `<template #context-menu="{ item }">`, are valid for parent-placement checks. The receiving component determines their rendered parent, so the shared helper does not demand a literal family parent at the slot declaration. This applies to named and default `v-slot` templates across all UI rules. It does not flatten slot content into the caller's direct-child structure or exempt ordinary conditional templates. Other checks, including forbidden components and validation of the extracted component's own definition, remain active.

The shared matcher also resolves direct default `.vue` imports exposed through script setup, using the importing file's nearest TypeScript/JavaScript configuration for path aliases. A component with one unconditional template root can satisfy the declaration for that root:

```vue
<!-- Calling component -->
<ContextMenu>
    <ContextMenuTrigger as-child>
        <GridItem />
    </ContextMenuTrigger>
    <ContextMenuItems />
</ContextMenu>
```

```vue
<!-- ContextMenuItems.vue -->
<template>
    <ContextMenuContent>
        <!-- Existing menu content -->
    </ContextMenuContent>
</template>
```

`ContextMenuItems` satisfies the required `ContextMenuContent` position. This applies to all UI structures, without a component-name allowlist or per-rule exception. Direct authored declarations take precedence. Chains of direct `.vue` imports are supported with cycle detection. Missing files, malformed templates, conditional/repeated roots, multiple roots, dynamic components, slots, and unresolved imports do not prove a required child. Barrel exports, async registration, and Options API component registration are not inferred.

The caller retains its real component node for presence, repetition, order, comments, and spacing. Imported implementations are never transplanted into the caller's AST or used as caller fix ranges. The root's internal props, layout, labels, and children are checked in the definition file when that file is linted and its single root matches one unambiguous declaration in the UI structure. Caller-owned placement/comments stay at the call site. Cross-file value forwarding and comment-source inference are not guessed; unresolved references remain manual.

Lint the partial as well as its caller to validate its implementation. Resolving an imported root does not run ESLint on that dependency or modify it. Definitions with multiple possible structure declarations retain their existing diagnostics rather than choosing an arbitrary declaration.

### Presence, structure, and placement

| Flag | Applies to | Meaning |
|---|---|---|
| `required` | Components, `Group`, `Comment`, `BlankLine` | Require the entry at its declared position. A required root describes checks for existing instances; it does not require every file to contain that component. |
| `optional` | Components, `Group`, `Comment`, `BlankLine` | Permit omission. Component checks still apply when present. An optional `BlankLine` does not require spacing. |
| `forbidden` | Component declarations inside a structure | Ban the named component throughout the template. Must be its only flag, with no children; cannot be the root. |
| `repeatable` | Components, sequence `Group` entries | Allow multiple occurrences at this position; repeat a Group's sibling pattern as a unit. |
| `one-of` | `Group` only | Select one component alternative. A required Group needs exactly one; an optional Group allows zero or one. |
| `non-empty` | Components | Require meaningful child content, rather than only whitespace/comments. |
| `unordered` | Components with declared children | Allow declared children in any order. Child names must be unique; use `repeatable` for repetition. Groups are not supported inside unordered children. |
| `first-in-parent` | Components with a declared parent | Place the component before other content in that parent. Repeated instances of the same component can remain together at the start. |
| `top-level` | Root component only | Require the component directly under the Vue root `<template>`. |
| `last-in-template` | Root component only | Place the component in the trailing group of components carrying this flag in active rules, after other root-template content. Order within that trailing group is unrestricted. |
| `once-per-file` | Components | Allow only one occurrence of that component in the file's template. |

`Group`, `Comment`, and `BlankLine` are structure entry names, not rendered components or flags. `Group` describes a sibling pattern without introducing a wrapper element. Group children cannot themselves be Groups, forbidden entries, or repeatable entries. A `one-of` Group contains only required component alternatives and cannot itself be repeatable.

### Element and attribute layout

| Flag | Meaning |
|---|---|
| `single-liner` | Require compact whole-element layout for text-only content when its opening tag is on one line. Nested element layout remains owned by the global template rules; existing multiline class-array exceptions remain. |
| `single-liner:unless-child-elements` | Currently uses the same text-only compaction behavior as `single-liner`; explicitly defers when child elements exist. |
| `multi-liner` | Require child content below the opening tag and the closing tag on a separate line. Does not itself split attributes. |
| `single-liner-attributes` | Require the opening tag's attributes together in single-liner layout, retaining the existing multiline class-array exception. |
| `multi-liner-attributes` | Put each attribute on its own indented line below the tag name; keep the closing marker on the last attribute line. |
| `single-liner-attributes-otherwise-multi-liner-at-N` | Require single-liner below `N` written attributes and multi-liner at `N` or more. `N` is a positive safe integer, including 1 through 9. |
| `self-closing` | Require `/>`; safely remove an empty paired closing tag. Existing meaningful content requires manual correction. |

Layout flags apply to components, not `Comment`, `BlankLine`, or `Group`. Select at most one element layout and one attribute layout. Neither single-liner element layout can be combined with unconditional or count-based multi-liner attributes. `self-closing` cannot be combined with `non-empty`, `multi-liner`, or nonempty child declarations. See [UI attribute layout flags](#ui-attribute-layout-flags) for threshold and autofix details.

### Spacing and comments

| Flag | Applies to | Meaning |
|---|---|---|
| `blank-line-between-children` | Components | Require exactly one blank line between direct child elements. |
| `blank-line-after-if-next-sibling` | Components | Require exactly one blank line before following sibling content. Add nothing when the component is the last content child. |
| `no-blank-line-between-children` | Components | Remove blank lines between direct child elements and at the inner opening/closing boundaries. |
| `no-direct-child-comments` | Components | Ban direct child comments and suppress comment requirements attached at that level. |
| `comment-source` | Components | Supply usable literal child text for the owning comment requirement; do not take text owned by another active comment declaration. |
| `comment-source:<attribute>` | Components | Supply usable static text from the named attribute, for example `comment-source:aria-label`. Dynamic values that cannot be resolved to literal text are not guessed. |
| `text:<content>` | `Comment` only | Require this fixed, nonempty, single-line comment text, for example `text:Separator`. |
| `comment-from:<Component>` | `Comment` only | Copy the comment associated with the referenced component in the resolved structure scope. The target must be declared and cannot itself use `comment-from`. Ambiguous occurrences require a configured comment matcher. |
| `not-within:<Component,...>` | `Comment` only | Disable this comment requirement beneath any listed ancestor component, for example `not-within:Field,FieldContent`. |

A `Comment` entry must immediately precede its component declaration. `text:` and `comment-from:` are mutually exclusive. Each Comment can have at most one `text:`, one `comment-from:`, and one `not-within:` flag. Multiple distinct comment sources may be declared on a component.

`blank-line-between-children` conflicts with `no-blank-line-between-children`, `self-closing`, and whole-element `single-liner`. A parent's `no-blank-line-between-children` conflicts with required child `BlankLine` entries and declared children carrying `blank-line-after-if-next-sibling`. Required direct-child Comments conflict with `no-direct-child-comments` unless their `not-within:` exemption covers that parent. See [UI blank-line entries](#ui-blank-line-entries) for explicit boundary spacing.

### Labels

| Flag | Meaning |
|---|---|
| `label-required` | Require a stable static label in a direct child span. Safe plain-text labels can be wrapped automatically; missing or ambiguous text needs manual correction. |
| `label-after-first-icon` | Place the label after the first direct imported icon, keeping a conditional `v-if`/`v-else` icon chain together. Requires `label-required`. |
| `label-sr-only-when-dynamic` | Hide the static label when separate dynamic content supplies the visible display; keep dynamic spans visible. For Button, `icon` and `icon-*` sizes also hide the static label. Hidden static labels use exactly `class="sr-only"`. Requires `label-required`. |

Label flags apply to components with child content; they cannot be used on self-closing components or special entries.

DropdownMenuCheckboxItem uses the same static-label, icon-placement, and dynamic-label visibility conventions as Button. Its default-slot text belongs in direct spans, with the first span supplying a nonempty static label. Dynamic display text belongs in a separate visible span; the stable label becomes exactly `class="sr-only"` when that display is present. Missing static wording requires a manual decision.

The active ContextMenu rule applies those same label conventions to ContextMenuItem and ContextMenuCheckboxItem, including grouped and submenu occurrences. Their shared item flags require multiline child layout without blank lines between children and use single-liner attributes below four written attributes, multi-liner at four or more. Imported icons stay outside label spans. Safe plain-text labels can be wrapped automatically; missing static wording and mixed conditional content remain manual. The existing ContextMenu structure, shortcuts, and label-icon requirements are retained.

Named slot templates such as `#indicator-icon` are excluded from label wrapping, placement, and dynamic-display detection. A plain-text label can be wrapped safely even beside a named slot; the slot stays intact. Default-slot templates and unknown dynamic slot names are not treated as named-slot exemptions. Checkbox items use `no-blank-line-between-children` to keep indicator slots and label spans together. Label-required components also report additional bare static text after a valid label exists.

### Attribute constraints

These values go inside `attributes`, not the component's `flags` array. Attribute names accept camelCase/kebab-case aliases; listeners use `@event`. Constraints such as `bound`, `value:`, and `non-empty` do not independently require an omitted attribute: add `required` or a conditional requirement when presence is mandatory.

| Constraint | Meaning |
|---|---|
| `required` | Require an explicitly authored attribute or listener. |
| `bound` | Require a binding rather than a static attribute. Not valid for `@event` constraints. |
| `non-empty` | Reject known null/undefined values and blank strings. |
| `required-if-bound:<attribute>` | Require this attribute/listener when the named controlling attribute is bound. |
| `required-if-descendant:<Component>` | Require it when the component contains the named descendant; traversal respects the helper's component/dialog boundaries. |
| `value:<text>` | Require the resolved value to equal the specified nonempty string. Unverifiable values remain reported. |
| `matches:<Component>.<attribute>` | Require the same value/binding as the target component's attribute within the resolved structure scope. Missing or ambiguous matches remain reported. |

Conditional requirements activate the constraint list when any condition matches, or when `required` is also present. Constraint lists must be nonempty with no duplicates; allow at most one `value:` and one `matches:` constraint per attribute. A `matches:` target must be an allowed declaration in the structure.

```js
attributes: {
    id: ['required', 'non-empty'],
    open: ['bound'],
    '@update:open': ['required-if-bound:open'],
    'as-child': ['required-if-descendant:Button'],
    type: ['required', 'value:button'],
    for: ['required', 'matches:Input.id'],
}
```

The other entry properties are `children` (nested structure) and `attributes` (the constraints above). They are not flags. Attribute order is owned by the central HTML rule, not component definitions. The factory's second-argument options are also separate from this flag vocabulary; their authority is [create-ui-rules.js](helpers/create-ui-rules.js).

## UI attribute layout flags

Choose at most one attribute layout per component:

- `single-liner-attributes`: always require the existing single-liner attribute layout.
- `multi-liner-attributes`: always require the existing multi-liner attribute layout.
- `single-liner-attributes-otherwise-multi-liner-at-N`: `N` is a positive integer threshold, including every value from 1 through 9. Below `N`, require a single-liner opening tag; at `N` or more, require each attribute on its own indented line below the tag name. For example, `-at-4` switches at four attributes and `-at-9` switches at nine. There is no unrestricted layout below the threshold. Character length does not affect the decision. Reject zero, negative or fractional values, leading zeros, and numbers outside JavaScript's safe integer range.

The count-based flag counts written attributes and directives, including `v-if`, bindings, event listeners, and a spread-style `v-bind` as one attribute each. Keep the closing `>` or `/>` on the final attribute line in the multi-liner case. The flag controls the opening tag, not child content. It cannot be combined with another attribute-layout flag or an entire-element `single-liner` / `single-liner:unless-child-elements` requirement.

Safe whitespace changes autofix through the existing layout helper. Values that cannot safely collapse, preserved-whitespace contexts, and line-sensitive directives remain reported for manual correction. Unlike the existing unconditional single-liner flag, the count-based flag does not exempt multiline class arrays from the single-liner requirement; those conflicting values remain reported without an automatic rewrite.

## UI blank-line entries

The general [html-elements-require-blank-line-after-multiline-elements-P3.js](rules/general/html-elements-require-blank-line-after-multiline-elements-P3.js) rule requires exactly one blank line after a multiline native element or component when another content sibling follows. Multiline self-closing tags count too. Single-liner siblings remain compact, and the last child receives no extra padding. Leading comments remain attached to the following content.

Explicit UI parent `blank-line-between-children`, `no-blank-line-between-children`, and single-liner element policies take precedence. The UI helper registers those declarations before priority filtering so the general P3 rule can respect them after the UI pass. Preformatted content, `v-pre`, and SVG text contexts are excluded. Existing markup line breaks can be safely expanded or reduced to one blank line; text/interpolation boundaries, same-line adjacency, and line-sensitive directives remain manual.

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
