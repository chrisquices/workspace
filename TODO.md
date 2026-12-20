# TODO

## ESLint review 096: consistent content line breaks

- Proposed rule: `vue-templates-require-consistent-content-line-breaks-P3.js` in `rules/general/`. Specification only; do not implement during the approval review.
- Allow inline content or fully expanded content. Ban mixed content such as `<div>Hello\n    world</div>`; multiline content must start on a new line after the opening tag and end on a new line before the closing tag.
- Determine multiline content from the content between tags, excluding opening-tag attribute newlines. Do not force content onto separate lines merely because attributes span lines.
- Preserve compatibility with `helpers/ui-line-layout.js`: UI `single-liner` chooses inline content, and UI `multi-liner` chooses expanded content. The helper permits multiline `:class` arrays in otherwise single-line layouts. Counting those attribute newlines would make the new fixer expand content while the UI fixer collapses it.
- Preserve whitespace-sensitive content and rendered behavior; autofix only when safe. Resolve remaining native exclusions when finalizing the approved specification.

```vue
<!-- Before: mixed content layout -->
<div>Hello
    world</div>

<!-- Valid inline layout -->
<div>Hello world</div>

<!-- Valid expanded layout -->
<div>
    Hello
    world
</div>

<!-- Valid UI attribute exception -->
<DropdownMenuShortcut :class="[
    'text-muted',
    shortcutClass,
]">⌘K</DropdownMenuShortcut>
```

## ESLint review 111: larger custom attribute-order rule

- Deferred by user: this will become a larger custom rule, not a direct implementation of `vue/attributes-order`. Do not implement during this review or treat the native policy as approved.
- Native reference: `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/attributes-order.js` (eslint-plugin-vue 10.12.0).
- Original candidate: `vue-templates-require-native-attribute-group-order-P2.js`, general. Final name and expanded policy remain to be defined with the user.
- Native groups for reference: is → v-for → conditionals → v-once/v-pre → id → refs/keys/slots → v-model → other directives (including v-memo) → ordinary attributes → events → v-html/v-text. Alphabetical and line-length sorting are disabled by default.
- Reconcile the future policy with `/Users/christopher/Projects/workspace/shared/tooling/eslint/helpers/ui-attribute-order.js` and component-specific attributeOrder declarations. Explicit declarations found during review were under consumer/ui/trash; do not assume archived declarations are active.
- Preserve values, bindings, modifiers, comments, and formatting. Reordering object v-bind, dynamic names, overlapping prop bindings, or v-model-generated props/listeners can change precedence or handler order. Autofix only when behavior is preserved; otherwise report for manual correction.

**Illustration of native ordering, not an approved final policy**

```vue
<!-- Before -->
<Button @click.stop="save" variant="primary" v-if="canSave">
    Save
</Button>

<!-- After -->
<Button v-if="canSave" variant="primary" @click.stop="save">
    Save
</Button>
```

## Other tasks

- [ ] Paragon Spaces #12 — When no collection is selected, search all collections and folders in the current space, excluding Trash. Show matching items in the grid and restore the existing empty state when the search is cleared.
- [ ] Paragon Spaces #14 — Let users know when active file-type filters hide newly uploaded items or a newly created folder. Keep the filters in place and only notify users when the new items are hidden in the current location.
- After finishing all ESLint rules, remove `quality:custom:fix` from `apps/paragon/package.json`.
- After finishing all ESLint rules, remove every mention of `trash` and all temporary implementations, exclusions, bypasses, and workarounds for it throughout the ESLint tooling. Remove this TODO entry as part of that cleanup.
- 7. @stylistic/curly-newline

## SneakPeek

- [ ] Check direct SneakPeek commands in the interactive zsh editor before Enter runs them. Use the shared CLI standard to validate the original typed or pasted text, including quotes, indentation and line continuations. Keep invalid commands editable and show the offending line. Leave other commands alone.
