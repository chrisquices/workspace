# Pending approved rules

These specifications were approved during review, then deferred under the user's instruction: “any rule that you couldnt make due to conflicts or whatever, move them into a pending.md and skip it.” Their complete requirements and examples are retained below. No rule file has been added for these items. Resolve the stated issue before implementation.

Follow [README.md](README.md), the naming authorities, and the existing per-file custom-rule structure. Native presets remain disabled. No tests or checks were run.

| Item | Proposed filename | Reason deferred |
| --- | --- | --- |
| 022 | `vue-templates-ban-deprecated-slot-attributes-P1.js` | The approved policy exempts genuine web-component slot assignment, while the native detector does not. No authoritative custom-element registration/configuration source is available in the current rule architecture; broad hyphenated-tag exemptions would also hide Vue violations. |
| 089 | `html-opening-tags-require-closing-marker-line-breaks-P3.js` | Conflicts with active html-opening-tags-require-inline-closing-markers-P3.js, which keeps the marker on the final attribute line even for multiline tags. The approved new rule requires a separate marker line. |
| 103 | `vue-props-require-defaults-for-optional-nonboolean-props-P1.js` | Conflicts with active vue-props-ban-with-defaults-P1.js and direct-defineProps initializer conventions when optional typed props require defaults. Resolve default declaration ownership before enabling. |
| S027 | `general-files-ban-excess-empty-lines-P3.js` | maxBOF=0 conflicts with the active standalone-comment blank-line rule, which inserts a blank line before a comment at the beginning of a file. Resolve boundary ownership before enabling. |
| S033 | `js-statements-ban-inner-block-blank-lines-P3.js` | The active comment/region spacing rules can insert padding after opening block braces, while this rule removes it. Resolve boundary ownership before enabling. |
| T004 | `js-types-ban-empty-object-types-P1.js` | Conflicts with the required Vue Props interface when it is empty and extends one base. The user instructed that conflicted rules be moved to pending instead of choosing an exception. |

### 022. vue/no-deprecated-slot-attribute

- **Implementation status:** Pending; no active custom implementation.
- **Reason deferred:** The approved policy exempts genuine web-component slot assignment, while the native detector does not. No authoritative custom-element registration/configuration source is available in the current rule architecture; broad hyphenated-tag exemptions would also hide Vue violations.

- **Approval:** Authorized by the user's blanket instruction: “auto approve any deprecated rule”.
- **Native source:** eslint-plugin-vue 10.12.0, flat/recommended; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/no-deprecated-slot-attribute.js`.
- **Custom filename:** `vue-templates-ban-deprecated-slot-attributes-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; all Vue files across apps and shared packages, restricted to the script/template syntax described here.
- **Behavior:** Rejects the deprecated slot attribute used for Vue named-slot distribution. Replace it with a child <template #name>. The native rule has web-component exclusions; preserve genuine native/custom-element slot assignment rather than treating every HTML slot attribute as a Vue directive.
- **Exact defaults, exceptions, source helpers, and fix policy:** Detect static slot and v-bind:slot. Native defaults ignore=[] and ignoreParents=[]; native does NOT automatically exempt web components. For this approved proposal preserve genuine native/custom-element slot assignment, as described below; determine it from reliable project/parser evidence, otherwise leave uncertain cases manual. Source helpers: syntaxes/slot-attribute.js and syntaxes/utils/can-convert-to-v-slot.js. Native safe fixes constrain slot-name syntax, dynamic identifier arguments, nesting, and binding scope; retain these guards. Rewrite to v-slot templates only when ownership is known; otherwise report for manual migration. Coordinate with scope/slot-scope rules to avoid conflicting fixes.
- **Implementation constraints:** Use existing custom architecture. Discuss any shared-helper extraction before implementing. Preserve comments, bindings, evaluation behavior, and unrelated code. No implementation until all 118 decisions are complete; no tests/checks or Git/browser operations.
- **Overlap:** Inspect existing custom implementations before coding and consolidate duplicate coverage. No existing rule selected for extension during this review.
- **User instructions:** Retain `deprecated` immediately after `ban` as a descriptive filename keyword. No JSX rules. Blanket approval applies to this specification; no new compatibility support.
- **Unresolved implementation work:** Coverage reconciliation and safe-fix feasibility; no additional behavior beyond this specification is authorized.

**Before**
```vue
<Card><h2 slot="header">Title</h2></Card>
```

**After**
```vue
<Card><template #header><h2>Title</h2></template></Card>
```

### 089. Require closing marker line breaks

- **Implementation status:** Pending; no active custom implementation.
- **Reason deferred:** Conflicts with active html-opening-tags-require-inline-closing-markers-P3.js, which keeps the marker on the final attribute line even for multiline tags. The approved new rule requires a separate marker line.

- **Approval:** Explicitly approved with “go” following proposal 089. No user modifications.
- **Native source:** `vue/html-closing-bracket-newline`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/html-closing-bracket-newline.js`.
- **Custom filename:** `html-opening-tags-require-closing-marker-line-breaks-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; parser-recognized start/end tags throughout Vue documents across apps and shared packages, including supported top-level SFC tags. Despite the proposed subject, behavior includes closing tags.
- **Behavior/defaults:** Adopt singleline=never and multiline=always, with no selfClosingTag override. Classify a tag by whether its starting line equals the previous token's ending line before the closing marker. Require exactly zero line breaks before > or /> for single-line preceding tag content and exactly one for multiline content.
- **Exceptions/boundaries:** Ignore nodes without the expected HTMLTagClose/HTMLSelfClosingTagClose token. This does not control attribute count, first-attribute placement, indentation, or require rejected rule 088. A newline only before the closing marker does not itself make preceding content multiline.
- **Source/helpers:** Native uses defineDocumentVisitor, template token store, closing-token classification and previous-token locations. Reuse fitting architecture; discuss any shared-helper extraction before implementation.
- **Fix policy:** Whitespace autofix only between the preceding token and closing marker. Preserve comments/non-whitespace, valid syntax, line endings, and unrelated code; do not delete intervening non-whitespace. Coordinate indentation/spacing rather than introducing conflicting fix cycles.
- **Overlap:** Reconcile existing inline-closing-marker conventions and bracket-spacing/indentation rules with this newly approved multiline policy. Inspect actual custom coverage before coding; do not silently retain contradictory fixes.
- **User extensions:** None.
- **Unresolved questions:** None about behavior; implementation-time coverage and formatting conflict reconciliation remain required.

**Before**
```vue
<UserCard
  name="Ada"
  role="admin" />
```

**After**
```vue
<UserCard
  name="Ada"
  role="admin"
/>
```

### 103. Require defaults for optional nonboolean props

- **Implementation status:** Pending; no active custom implementation.
- **Reason deferred:** Conflicts with active vue-props-ban-with-defaults-P1.js and direct-defineProps initializer conventions when optional typed props require defaults. Resolve default declaration ownership before enabling.

- **Approval:** Explicitly approved with “go” following the Maybe proposal and its intentional-undefined caveat.
- **Native source:** `vue/require-default-prop`, eslint-plugin-vue 10.12.0; `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/require-default-prop.js`.
- **Custom filename:** `vue-props-require-defaults-for-optional-nonboolean-props-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; recognized Vue props across apps and shared packages, through runtime Options API/defineProps and supported typed defineProps defaults.
- **Behavior:** Require a default for recognizable optional non-Boolean props. Required props and Boolean-only props are exempt. Boolean unions with other types are not automatically exempt. A default property satisfies the rule, including explicit default: undefined when absence is intentional; do not invent a non-undefined fallback.
- **Native boundaries:** Skip runtime shorthand properties and unresolved runtime call/member references or non-native identifier types. Recognized native constructor identifiers are String, Number, Boolean, Function, Object, Array, Symbol. Runtime object required:true must be statically recognized. Skip plain typed defineProps without withDefaults or props destructuring; skip typed cases with unknown withDefaults maps. Honor recognized withDefaults entries and destructuring assignment defaults. Preserve source helper limitations instead of claiming universal type inference.
- **Fix policy:** Report only. Defaults are semantic choices; do not insert empty strings, zeroes, containers, or withDefaults automatically. Explicit undefined is an available native-compatible way to preserve intentional absence, not an inferred exemption for every missing default.
- **Source guidance:** Inspect native prop extraction, hasWithDefaults/getWithDefaultsPropExpressions, isUsingPropsDestructure/getDefaultPropExpressionsForPropsDestructure. Reuse existing parsing and scope architecture; discuss shared-helper extraction before implementation.
- **Overlap:** Existing /Users/christopher/Projects/workspace/shared/tooling/eslint/rules/consumer/vue-props-ban-with-defaults-P1.js restricts withDefaults in consumer files. Do not introduce opposing rewrite suggestions or silently change that rule. Resolve applicable declaration-style coverage during implementation. Native plain-type-only omission remains exempt.
- **User extensions / unresolved questions:** Intentional undefined must remain expressible. No general inferred exemption was specified. Reconcile the existing withDefaults restriction before implementation; no rule code during review.

**Before**
```javascript
defineProps({
    label: String,
    disabled: Boolean,
})
```

**After**
```javascript
defineProps({
    label: { type: String, default: '' },
    disabled: Boolean,
})
```

**Intentional absence remains valid**
```javascript
defineProps({ label: { type: String, default: undefined } })
```

### S027. Ban excess empty lines

- **Implementation status:** Pending; no active custom implementation.
- **Reason deferred:** maxBOF=0 conflicts with the active standalone-comment blank-line rule, which inserts a blank line before a comment at the beginning of a file. Resolve boundary ownership before enabling.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/no-multiple-empty-lines`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-multiple-empty-lines.js`.
- **Custom filename:** `general-files-ban-excess-empty-lines-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Naming prerequisite:** Reuse general/files subject addition approved under S011; do not create a second naming authority.
- **Priority/scope:** P3; nonsemantic blank-line runs in text files actually handled by ESLint. Whole Vue SFC handling must preserve significant template/style/literal content rather than blindly applying script-only detection to all source text.
- **Behavior/defaults:** max=1, maxBOF=0, maxEOF=0. Allow one blank line between content; remove leading/trailing blank lines. Whitespace-only lines count as blank. The final line terminator is not an extra blank line and must remain compatible with S011.
- **Exceptions:** Preserve literal contents. Native excludes template-literal quasi lines; custom integration must also avoid altering other significant source content such as Vue preformatted text. Respect line-sensitive directive targets and comment ownership; uncertain removals stay manual.
- **Source guidance:** Native gathers template-literal lines, counts blank runs using sourceCode.lines while excluding the terminal empty entry, and removes excess line ranges. Reuse existing source and semantic-region helpers; discuss shared-helper extraction before implementation.
- **Fix policy:** Remove only safe excess blank-line ranges. Preserve remaining line endings, literal values, comments/directive meaning, and the required final newline. Do not add blank lines where none are required.
- **Overlap:** Existing import/function/interface/comment/region spacing rules require separation; retain one required blank line. They must not demand conflicting extra leading/trailing blank lines. Coordinate S011 final newline and future padded-block policy. No dedicated existing general maximum-empty-line rule found during review.
- **User extensions / unresolved questions:** None. No implementation during review.

**Before**
```javascript
load()


save()
```

**After**
```javascript
load()

save()
```

### S033. Ban inner block blank lines

- **Implementation status:** Pending; no active custom implementation.
- **Reason deferred:** The active comment/region spacing rules can insert padding after opening block braces, while this rule removes it. Resolve boundary ownership before enabling.

- **Approval:** Explicitly approved with “go”.
- **Native source:** `@stylistic/padded-blocks`, @stylistic/eslint-plugin 5.10.0; `/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/padded-blocks.js`.
- **Custom filename:** `js-statements-ban-inner-block-blank-lines-P3.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P3; native-supported executable blocks/static blocks, class bodies, and switches in applicable JS/TS and Vue scripts. Not arbitrary object/type braces or template markup.
- **Behavior/defaults:** blocks=never, classes=never, switches=never. Remove blank-line padding at opening/closing block edges, respecting native comment-aware first/last-content boundaries. Interior blank lines between statements/members are outside scope. Do not force single-line or multiline block shape.
- **Source guidance:** Native identifies opening braces by node kind and treats adjacent comments as part of boundary content before detecting padding. Read full traversal/empty-block guards before implementing; reuse fitting spacing helpers. Discuss shared-helper extraction before implementation.
- **Fix policy:** Safely remove excess boundary blank-line whitespace only, retaining required line separation, line endings, comments, and directive meaning. Never delete body content or significant literal whitespace; ambiguous boundaries remain manual.
- **Overlap:** Existing function/interface blank-line rules explicitly avoid enclosing-brace padding. S027 permits at most one interior blank line generally; this more specific rule requires zero padding at block edges. Reconcile comment/region spacing rules that might request a boundary blank line so fixes do not fight; preserve required interior separation.
- **User extensions / unresolved questions:** None about behavior. Resolve boundary ownership with comment/region rules during implementation. No implementation during review.

**Before**
```javascript
function save() {

    persist()

}
```

**After**
```javascript
function save() {
    persist()
}
```

### T004. @typescript-eslint/no-empty-object-type

- **Implementation status:** Pending; no active custom implementation.
- **Reason deferred:** Conflicts with the required Vue Props interface when it is empty and extends one base. The user instructed that conflicted rules be moved to pending instead of choosing an exception.

- **Approval:** User bulk-approved the sensible defaults, excluding the six specifically flagged for individual review. This records policy only; no code implementation authorized in this review phase.
- **Native source/version:** `@typescript-eslint/no-empty-object-type`, @typescript-eslint/eslint-plugin 8.72.1; `/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-empty-object-type.js`.
- **Custom filename:** `js-types-ban-empty-object-types-P1.js`.
- **Destination:** `/Users/christopher/Projects/workspace/shared/tooling/eslint/rules/general/`.
- **Priority/scope:** P1; relevant JS/TS syntax and Vue scripts across app/shared source files. Type-only checks apply only to their supported TypeScript AST nodes; do not inspect template markup or require type-checker services.
- **Naming:** Reuse approved js/types or js/arrays subjects where used; add naming-authority entries only at implementation. Other subjects already exist.
- **Behavior/defaults/exceptions:** Defaults: allowInterfaces=never, allowObjectTypes=never, no allowWithName regex. Reject empty interfaces with zero or one base; interfaces with multiple bases are exempt. Reject empty object type literals except direct intersection members. Declaration merging/default exports suppress unsafe suggestions, not reports.
- **Fix policy:** Report-only; choosing object, unknown, a real shape, or a base alias requires judgment. Preserve declaration-merging intent.
- **Overlap/constraints:** No equivalent found. Potential conflict with the user-required named Props interface when it only extends a base: do not force a type alias or fabricate fields. Resolve this case explicitly before implementation; bulk approval does not override the established Props convention.
- **Implementation guidance:** Use the installed native implementation and fitting existing bindings/token helpers. Preserve comments, scope, syntax and behavior except the expressly approved policy change. Discuss shared-helper extraction before implementation. Do not introduce legacy compatibility work or enable native presets.
- **User extensions:** None beyond bulk approval and established workspace conventions. Any explicitly noted conflict remains to resolve before implementing that case.

**Before**
```typescript
type Input = {};
```

**After**
```typescript
type Input = unknown;
```
