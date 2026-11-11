# Stylistic recommended — review queue

Implementation was subsequently authorized. Current specifications and implementation paths are in [approved.md](approved.md); unresolved implementation items are in [pending.md](pending.md). Review decisions below are retained as history. Native presets remain disabled.

Source: installed `@stylistic/eslint-plugin` **5.10.0**, `configs.recommended` in [configs.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/configs.js:205). Scope is the **65 recommended rules**, not every rule exported by the package. Includes 51 non-JSX and 14 JSX rules. Experimental rules are disabled.

**Decided: 65/65 (S001–S017, S019–S024, S026–S027, and S029–S051 approved; S018, S025, S028, and 14 JSX rejected/skipped). Review complete: 48 approved, 17 rejected/skipped.**

## Review contract

- Follow the same one-at-a-time approval/rejection process as the Vue review. Preserve existing Vue specifications in approved.md; append approved Stylistic specifications there with S-prefixed identifiers.
- No rule implementation during this review. Do not enable native presets, run tests/checks, or use Git/browser control.
- Every approved entry must be independent: native source/version, agreed custom filename, scope, complete behavior/options, exceptions, safe fixing policy, conflicts, user extensions, and before/after examples.
- Native descriptions/settings below are source inventory. Examples illustrate isolated constraints, not compliance with every workspace rule. Read the owning native implementation and current custom coverage before each proposal; correct or refine the draft before approval.
- Proposed names below are provisional. Existing subject authority has no arrays/classes/types/JSX/general-formatting subject. Where new subjects are needed, explicitly settle that naming extension before implementation; do not silently edit the allowlist or misclassify syntax.
- JSX items are rejected under the user's standing instruction, retained for full preset accounting. No JSX custom implementation names are needed.
- Defaults used by the source settings below: severity=error, arrowParens=false, blockSpacing=true, braceStyle=stroustrup, commaDangle=always-multiline, indentLevel=2, jsx=true, quoteProps=consistent-as-needed, quotes=single, semi=false. `indentOptions` is the native default object at configs.js:208; preserve the source as authority until reviewed. A scalar severity entry uses that rule's native default options.
- Native indentation two is a proposal, not a decision overriding the user's existing four-space conventions. Existing custom formatting rules may duplicate or oppose preset choices.

### S001. @stylistic/array-bracket-spacing

**Implementation:** Written: [js-arrays-ban-inner-bracket-spacing-P3.js](rules/general/js-arrays-ban-inner-bracket-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-arrays-ban-inner-bracket-spacing-P3.js (proposed new subject: arrays)`

**Description:** Enforce consistent spacing inside array brackets.

**Source:** [array-bracket-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/array-bracket-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/array-bracket-spacing": [severity, "never"]
```

**Before**
```typescript
const items = [ 1, 2 ]
```

**After**
```typescript
const items = [1, 2]
```

### S002. @stylistic/arrow-parens

**Implementation:** Written: [js-functions-require-as-needed-arrow-parentheses-P1.js](rules/general/js-functions-require-as-needed-arrow-parentheses-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-functions-require-as-needed-arrow-parentheses-P1.js`

**Description:** Require parentheses around arrow function arguments.

**Source:** [arrow-parens.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/arrow-parens.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/arrow-parens": [
			severity,
			arrowParens ? "always" : "as-needed",
			{ requireForBlockBody: true }
		]
```

**Before**
```typescript
const double = (value) => value * 2
```

**After**
```typescript
const double = value => value * 2
```

### S003. @stylistic/arrow-spacing

**Implementation:** Written: [js-functions-require-arrow-spacing-P3.js](rules/general/js-functions-require-arrow-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-functions-require-arrow-spacing-P3.js`

**Description:** Enforce consistent spacing before and after the arrow in arrow functions.

**Source:** [arrow-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/arrow-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/arrow-spacing": [severity, {
			after: true,
			before: true
		}]
```

**Before**
```typescript
const double = value=>value * 2
```

**After**
```typescript
const double = value => value * 2
```

### S004. @stylistic/block-spacing

**Implementation:** Written: [js-statements-require-inner-block-spacing-P3.js](rules/general/js-statements-require-inner-block-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-inner-block-spacing-P3.js`

**Description:** Disallow or enforce spaces inside of blocks after opening block and before closing block.

**Source:** [block-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/block-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/block-spacing": [severity, blockSpacing ? "always" : "never"]
```

**Before**
```typescript
if (ready) {run()}
```

**After**
```typescript
if (ready) { run() }
```

### S005. @stylistic/brace-style

**Implementation:** Written: [js-statements-require-same-line-block-continuations-P3.js](rules/general/js-statements-require-same-line-block-continuations-P3.js).

**Decision:** Approved with user override: 1tbs, allowSingleLine=true, instead of recommended stroustrup. Independent specification recorded in approved.md. Native settings/examples below remain reference only.

**Proposed custom filename (draft):** `js-statements-require-same-line-block-continuations-P3.js`

**Description:** Enforce consistent brace style for blocks.

**Source:** [brace-style.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/brace-style.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/brace-style": [
			severity,
			braceStyle,
			{ allowSingleLine: true }
		]
```

**Before**
```typescript
if (ready) {
  run()
} else {
  stop()
}
```

**After**
```typescript
if (ready) {
  run()
}
else {
  stop()
}
```

### S006. @stylistic/comma-dangle

**Implementation:** Written: [js-statements-require-multiline-trailing-commas-P1.js](rules/general/js-statements-require-multiline-trailing-commas-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-multiline-trailing-commas-P1.js`

**Description:** Require or disallow trailing commas.

**Source:** [comma-dangle.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/comma-dangle.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/comma-dangle": [severity, commaDangle]
```

**Before**
```typescript
const items = [
  first,
  second
]
```

**After**
```typescript
const items = [
  first,
  second,
]
```

### S007. @stylistic/comma-spacing

**Implementation:** Written: [js-statements-require-comma-spacing-P3.js](rules/general/js-statements-require-comma-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-comma-spacing-P3.js`

**Description:** Enforce consistent spacing before and after commas.

**Source:** [comma-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/comma-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/comma-spacing": [severity, {
			after: true,
			before: false
		}]
```

**Before**
```typescript
const items = [first ,second]
```

**After**
```typescript
const items = [first, second]
```

### S008. @stylistic/comma-style

**Implementation:** Written: [js-statements-require-line-ending-commas-P2.js](rules/general/js-statements-require-line-ending-commas-P2.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-line-ending-commas-P2.js`

**Description:** Enforce consistent comma style.

**Source:** [comma-style.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/comma-style.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/comma-style": [severity, "last"]
```

**Before**
```typescript
const items = [first
  , second]
```

**After**
```typescript
const items = [first,
  second]
```

### S009. @stylistic/computed-property-spacing

**Implementation:** Written: [js-objects-ban-inner-computed-property-spacing-P3.js](rules/general/js-objects-ban-inner-computed-property-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-objects-ban-inner-computed-property-spacing-P3.js`

**Description:** Enforce consistent spacing inside computed property brackets.

**Source:** [computed-property-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/computed-property-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/computed-property-spacing": [
			severity,
			"never",
			{ enforceForClassMembers: true }
		]
```

**Before**
```typescript
const value = record[ key ]
```

**After**
```typescript
const value = record[key]
```

### S010. @stylistic/dot-location

**Implementation:** Written: [js-objects-require-dots-before-property-names-P2.js](rules/general/js-objects-require-dots-before-property-names-P2.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-objects-require-dots-before-property-names-P2.js`

**Description:** Enforce consistent newlines before and after dots.

**Source:** [dot-location.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/dot-location.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/dot-location": [severity, "property"]
```

**Before**
```typescript
const value = record.
  name
```

**After**
```typescript
const value = record
  .name
```

### S011. @stylistic/eol-last

**Implementation:** Written: [general-files-require-final-newline-P3.js](rules/general/general-files-require-final-newline-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `general-files-require-final-newline-P3.js`

**Description:** Require or disallow newline at the end of files.

**Source:** [eol-last.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/eol-last.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/eol-last": severity
```

**Before**
```typescript
const ready = true /* file ends immediately after this comment */
```

**After**
```typescript
const ready = true /* file ends with a newline after this comment */

```

### S012. @stylistic/generator-star-spacing

**Implementation:** Written: [js-functions-require-generator-star-spacing-P3.js](rules/general/js-functions-require-generator-star-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-functions-require-generator-star-spacing-P3.js`

**Description:** Enforce consistent spacing around `*` operators in generator functions.

**Source:** [generator-star-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/generator-star-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/generator-star-spacing": [severity, {
			after: true,
			before: false
		}]
```

**Before**
```typescript
function *items() {}
```

**After**
```typescript
function* items() {}
```

### S013. @stylistic/indent

**Implementation:** Written: [js-statements-require-four-space-indentation-P3.js](rules/general/js-statements-require-four-space-indentation-P3.js).

**Decision:** Approved with four spaces instead of the preset's two. Independent specification recorded in approved.md. Native settings/examples below remain reference only.

**Proposed custom filename (draft):** `js-statements-require-four-space-indentation-P3.js`

**Description:** Enforce consistent indentation.

**Source:** [indent.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/indent.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/indent": [
			severity,
			indentLevel,
			indentOptions
		]
```

**Before**
```typescript
if (ready) {
    run()
}
```

**After**
```typescript
if (ready) {
  run()
}
```

### S014. @stylistic/indent-binary-ops

**Implementation:** Written: [js-statements-require-four-space-operator-continuation-indentation-P3.js](rules/general/js-statements-require-four-space-operator-continuation-indentation-P3.js).

**Decision:** Approved with four-space steps instead of two. Independent specification recorded in approved.md. Native settings/examples below remain reference only.

**Proposed custom filename (draft):** `js-statements-require-four-space-operator-continuation-indentation-P3.js`

**Description:** Indentation for binary operators.

**Source:** [indent-binary-ops.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/indent-binary-ops.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/indent-binary-ops": [severity, indentLevel]
```

**Before**
```typescript
const total = first
+ second
```

**After**
```typescript
const total = first
  + second
```

### S015. @stylistic/key-spacing

**Implementation:** Written: [js-objects-require-property-colon-spacing-P3.js](rules/general/js-objects-require-property-colon-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-objects-require-property-colon-spacing-P3.js`

**Description:** Enforce consistent spacing between property names and type annotations in types and interfaces.

**Source:** [key-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/key-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/key-spacing": [severity, {
			afterColon: true,
			beforeColon: false
		}]
```

**Before**
```typescript
const options = { name : 'Ada' }
```

**After**
```typescript
const options = { name: 'Ada' }
```

### S016. @stylistic/keyword-spacing

**Implementation:** Written: [js-statements-require-keyword-spacing-P3.js](rules/general/js-statements-require-keyword-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-keyword-spacing-P3.js`

**Description:** Enforce consistent spacing before and after keywords.

**Source:** [keyword-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/keyword-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/keyword-spacing": [severity, {
			after: true,
			before: true
		}]
```

**Before**
```typescript
if(ready) run()
```

**After**
```typescript
if (ready) run()
```

### S017. @stylistic/lines-between-class-members

**Implementation:** Written: [js-classes-require-blank-lines-after-multiline-members-P3.js](rules/general/js-classes-require-blank-lines-after-multiline-members-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-classes-require-blank-lines-after-multiline-members-P3.js`

**Description:** Require or disallow an empty line between class members.

**Source:** [lines-between-class-members.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/lines-between-class-members.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/lines-between-class-members": [
			severity,
			"always",
			{ exceptAfterSingleLine: true }
		]
```

**Before**
```typescript
class Store {
  load() {
    return data
  }
  save() {
    persist()
  }
}
```

**After**
```typescript
class Store {
  load() {
    return data
  }

  save() {
    persist()
  }
}
```

### S018. @stylistic/max-statements-per-line

**Decision:** Rejected. User answered “no”. Retain existing js-statements-require-one-per-line-P3.js; do not add the native broader statement-counting rule.

**Proposed custom filename (draft):** `js-statements-require-max-statements-per-line-P3.js`

**Description:** Enforce a maximum number of statements allowed per line.

**Source:** [max-statements-per-line.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/max-statements-per-line.js)

**Native fix support:** No automatic fix declared; manual correction.

**Recommended setting (source expression):**
```javascript
"@stylistic/max-statements-per-line": [severity, { max: 1 }]
```

**Before**
```typescript
load(); save()
```

**After**
```typescript
load()
save()
```

### S019. @stylistic/member-delimiter-style

**Implementation:** Written: [js-interfaces-require-layout-based-member-delimiters-P1.js](rules/general/js-interfaces-require-layout-based-member-delimiters-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-interfaces-require-layout-based-member-delimiters-P1.js`

**Description:** Require a specific member delimiter style for interfaces and type literals.

**Source:** [member-delimiter-style.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/member-delimiter-style.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/member-delimiter-style": [severity, {
			multiline: {
				delimiter: semi ? "semi" : "none",
				requireLast: semi
			},
			multilineDetection: "brackets",
			overrides: { interface: { multiline: {
				delimiter: semi ? "semi" : "none",
				requireLast: semi
			} } },
			singleline: { delimiter: semi ? "semi" : "comma" }
		}]
```

**Before**
```typescript
interface Item {
  name: string;
  count: number;
}
```

**After**
```typescript
interface Item {
  name: string
  count: number
}
```

### S020. @stylistic/multiline-ternary

**Implementation:** Written: [js-statements-require-consistent-ternary-line-breaks-P3.js](rules/general/js-statements-require-consistent-ternary-line-breaks-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-consistent-ternary-line-breaks-P3.js`

**Description:** Enforce newlines between operands of ternary expressions.

**Source:** [multiline-ternary.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/multiline-ternary.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/multiline-ternary": [severity, "always-multiline"]
```

**Before**
```typescript
const value = ready ?
  first : second
```

**After**
```typescript
const value = ready
  ? first
  : second
```

### S021. @stylistic/new-parens

**Implementation:** Written: [js-functions-require-empty-constructor-parentheses-P1.js](rules/general/js-functions-require-empty-constructor-parentheses-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-functions-require-empty-constructor-parentheses-P1.js`

**Description:** Enforce or disallow parentheses when invoking a constructor with no arguments.

**Source:** [new-parens.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/new-parens.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/new-parens": severity
```

**Before**
```typescript
const store = new Store
```

**After**
```typescript
const store = new Store()
```

### S022. @stylistic/no-extra-parens

**Implementation:** Written: [js-functions-ban-redundant-expression-parentheses-P1.js](rules/general/js-functions-ban-redundant-expression-parentheses-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-functions-ban-redundant-expression-parentheses-P1.js`

**Description:** Disallow unnecessary parentheses.

**Source:** [no-extra-parens.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-extra-parens.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/no-extra-parens": [severity, "functions"]
```

**Before**
```typescript
const run = (function () {})
```

**After**
```typescript
const run = function () {}
```

### S023. @stylistic/no-floating-decimal

**Implementation:** Written: [js-numbers-require-digits-around-decimal-points-P1.js](rules/general/js-numbers-require-digits-around-decimal-points-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-numbers-require-digits-around-decimal-points-P1.js`

**Description:** Disallow leading or trailing decimal points in numeric literals.

**Source:** [no-floating-decimal.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-floating-decimal.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/no-floating-decimal": severity
```

**Before**
```typescript
const ratio = .5
```

**After**
```typescript
const ratio = 0.5
```

### S024. @stylistic/no-mixed-operators

**Implementation:** Written: [js-statements-require-explicit-mixed-operator-grouping-P1.js](rules/general/js-statements-require-explicit-mixed-operator-grouping-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-explicit-mixed-operator-grouping-P1.js`

**Description:** Disallow mixed binary operators.

**Source:** [no-mixed-operators.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-mixed-operators.js)

**Native fix support:** No automatic fix declared; manual correction.

**Recommended setting (source expression):**
```javascript
"@stylistic/no-mixed-operators": [severity, {
			allowSamePrecedence: true,
			groups: [
				[
					"==",
					"!=",
					"===",
					"!==",
					">",
					">=",
					"<",
					"<="
				],
				["&&", "||"],
				["in", "instanceof"]
			]
		}]
```

**Before**
```typescript
const ready = first && second || third
```

**After**
```typescript
const ready = (first && second) || third
```

### S025. @stylistic/no-mixed-spaces-and-tabs

**Decision:** Skipped by user. Rely on approved four-space indentation rather than adding this separate mixed-indentation diagnostic.

**Proposed custom filename (draft):** `js-statements-require-no-mixed-spaces-and-tabs-P3.js`

**Description:** Disallow mixed spaces and tabs for indentation.

**Source:** [no-mixed-spaces-and-tabs.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-mixed-spaces-and-tabs.js)

**Native fix support:** No automatic fix declared; manual correction.

**Recommended setting (source expression):**
```javascript
"@stylistic/no-mixed-spaces-and-tabs": severity
```

**Before**
```typescript
if (ready) {
 	run()
}
```

**After**
```typescript
if (ready) {
  run()
}
```

### S026. @stylistic/no-multi-spaces

**Implementation:** Written: [js-statements-ban-repeated-token-spacing-P3.js](rules/general/js-statements-ban-repeated-token-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-ban-repeated-token-spacing-P3.js`

**Description:** Disallow multiple spaces.

**Source:** [no-multi-spaces.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-multi-spaces.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/no-multi-spaces": severity
```

**Before**
```typescript
const value =  1
```

**After**
```typescript
const value = 1
```

### S027. @stylistic/no-multiple-empty-lines

**Implementation:** Deferred: complete specification moved to [pending.md](pending.md). maxBOF=0 conflicts with the active standalone-comment blank-line rule, which inserts a blank line before a comment at the beginning of a file. Resolve boundary ownership before enabling.

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `general-files-ban-excess-empty-lines-P3.js`

**Description:** Disallow multiple empty lines.

**Source:** [no-multiple-empty-lines.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-multiple-empty-lines.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/no-multiple-empty-lines": [severity, {
			max: 1,
			maxBOF: 0,
			maxEOF: 0
		}]
```

**Before**
```typescript
load()


save()
```

**After**
```typescript
load()

save()
```

### S028. @stylistic/no-tabs

**Decision:** Rejected. User answered “no”. Do not add a blanket tab-character ban covering literals/comments; retain approved four-space code indentation.

**Proposed custom filename (draft):** `js-statements-require-no-tabs-P3.js`

**Description:** Disallow all tabs.

**Source:** [no-tabs.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-tabs.js)

**Native fix support:** No automatic fix declared; manual correction.

**Recommended setting (source expression):**
```javascript
"@stylistic/no-tabs": indentLevel === "tab" ? "off" : severity
```

**Before**
```typescript
	load()
```

**After**
```typescript
  load()
```

### S029. @stylistic/no-trailing-spaces

**Implementation:** Written: [general-files-ban-trailing-whitespace-P3.js](rules/general/general-files-ban-trailing-whitespace-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `general-files-ban-trailing-whitespace-P3.js`

**Description:** Disallow trailing whitespace at the end of lines.

**Source:** [no-trailing-spaces.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-trailing-spaces.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/no-trailing-spaces": severity
```

**Before**
```typescript
load()   

```

**After**
```typescript
load()

```

### S030. @stylistic/no-whitespace-before-property

**Implementation:** Written: [js-objects-ban-property-access-spacing-P3.js](rules/general/js-objects-ban-property-access-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-objects-ban-property-access-spacing-P3.js`

**Description:** Disallow whitespace before properties.

**Source:** [no-whitespace-before-property.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/no-whitespace-before-property.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/no-whitespace-before-property": severity
```

**Before**
```typescript
record .name
```

**After**
```typescript
record.name
```

### S031. @stylistic/object-curly-spacing

**Implementation:** Written: [js-objects-require-inner-brace-spacing-P3.js](rules/general/js-objects-require-inner-brace-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-objects-require-inner-brace-spacing-P3.js`

**Description:** Enforce consistent spacing inside braces.

**Source:** [object-curly-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/object-curly-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/object-curly-spacing": [severity, "always"]
```

**Before**
```typescript
const item = {name: 'Ada'}
```

**After**
```typescript
const item = { name: 'Ada' }
```

### S032. @stylistic/operator-linebreak

**Implementation:** Written: [js-statements-require-line-leading-operators-P2.js](rules/general/js-statements-require-line-leading-operators-P2.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-line-leading-operators-P2.js`

**Description:** Enforce consistent linebreak style for operators.

**Source:** [operator-linebreak.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/operator-linebreak.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/operator-linebreak": [severity, "before"]
```

**Before**
```typescript
const total = first +
  second
```

**After**
```typescript
const total = first
  + second
```

### S033. @stylistic/padded-blocks

**Implementation:** Deferred: complete specification moved to [pending.md](pending.md). The active comment/region spacing rules can insert padding after opening block braces, while this rule removes it. Resolve boundary ownership before enabling.

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-ban-inner-block-blank-lines-P3.js`

**Description:** Require or disallow padding within blocks.

**Source:** [padded-blocks.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/padded-blocks.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/padded-blocks": [severity, {
			blocks: "never",
			classes: "never",
			switches: "never"
		}]
```

**Before**
```typescript
function run() {

  load()

}
```

**After**
```typescript
function run() {
  load()
}
```

### S034. @stylistic/quote-props

**Implementation:** Written: [js-objects-require-consistent-as-needed-property-quotes-P1.js](rules/general/js-objects-require-consistent-as-needed-property-quotes-P1.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-objects-require-consistent-as-needed-property-quotes-P1.js`

**Description:** Require quotes around object literal, type literal, interfaces and enums property names.

**Source:** [quote-props.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/quote-props.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/quote-props": [severity, quoteProps]
```

**Before**
```typescript
const item = { 'name': 'Ada', age: 20 }
```

**After**
```typescript
const item = { name: 'Ada', age: 20 }
```

### S035. @stylistic/quotes

**Implementation:** Written: [js-strings-require-double-quotes-P1.js](rules/general/js-strings-require-double-quotes-P1.js).

**Decision:** Approved with double quotes in JS/TS and Vue scripts, backticks allowed, and Vue template expressions exempt. Overrides recommended single quotes; native settings/examples below remain reference only. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-strings-require-double-quotes-P1.js`

**Description:** doublequote.

**Source:** [quotes.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/quotes.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/quotes": [
			severity,
			quotes,
			{
				allowTemplateLiterals: "always",
				avoidEscape: false
			}
		]
```

**Before**
```typescript
const name = "Ada"
```

**After**
```typescript
const name = 'Ada'
```

### S036. @stylistic/rest-spread-spacing

**Implementation:** Written: [js-statements-ban-spacing-after-rest-and-spread-P3.js](rules/general/js-statements-ban-spacing-after-rest-and-spread-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-ban-spacing-after-rest-and-spread-P3.js`

**Description:** Enforce spacing between rest and spread operators and their expressions.

**Source:** [rest-spread-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/rest-spread-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/rest-spread-spacing": [severity, "never"]
```

**Before**
```typescript
const items = [... values]
```

**After**
```typescript
const items = [...values]
```

### S037. @stylistic/semi

**Implementation:** Written: [js-statements-require-semicolons-P1.js](rules/general/js-statements-require-semicolons-P1.js).

**Decision:** Approved with always instead of recommended never. Require explicit semicolons even when optional. Native settings/examples below remain reference only; approved.md owns the agreed policy.

**Proposed custom filename (draft):** `js-statements-require-semicolons-P1.js`

**Description:** Require or disallow semicolons instead of ASI.

**Source:** [semi.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/semi.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/semi": [severity, semi ? "always" : "never"]
```

**Before**
```typescript
const ready = true;
```

**After**
```typescript
const ready = true
```

### S038. @stylistic/semi-spacing

**Implementation:** Written: [js-statements-require-semicolon-spacing-P3.js](rules/general/js-statements-require-semicolon-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-semicolon-spacing-P3.js`

**Description:** Enforce consistent spacing before and after semicolons.

**Source:** [semi-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/semi-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/semi-spacing": [severity, {
			after: true,
			before: false
		}]
```

**Before**
```typescript
for (let i = 0;i < 3;i++) {}
```

**After**
```typescript
for (let i = 0; i < 3; i++) {}
```

### S039. @stylistic/space-before-blocks

**Implementation:** Written: [js-statements-require-space-before-block-braces-P3.js](rules/general/js-statements-require-space-before-block-braces-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-space-before-block-braces-P3.js`

**Description:** Enforce consistent spacing before blocks.

**Source:** [space-before-blocks.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-before-blocks.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/space-before-blocks": [severity, "always"]
```

**Before**
```typescript
if (ready){ run() }
```

**After**
```typescript
if (ready) { run() }
```

### S040. @stylistic/space-before-function-paren

**Implementation:** Written: [js-functions-require-parameter-parenthesis-spacing-P3.js](rules/general/js-functions-require-parameter-parenthesis-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-functions-require-parameter-parenthesis-spacing-P3.js`

**Description:** Enforce consistent spacing before function parenthesis.

**Source:** [space-before-function-paren.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-before-function-paren.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/space-before-function-paren": [severity, {
			anonymous: "always",
			asyncArrow: "always",
			named: "never"
		}]
```

**Before**
```typescript
function run () {}
```

**After**
```typescript
function run() {}
```

### S041. @stylistic/space-in-parens

**Implementation:** Written: [js-statements-ban-inner-parenthesis-spacing-P3.js](rules/general/js-statements-ban-inner-parenthesis-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-ban-inner-parenthesis-spacing-P3.js`

**Description:** Enforce consistent spacing inside parentheses.

**Source:** [space-in-parens.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-in-parens.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/space-in-parens": [severity, "never"]
```

**Before**
```typescript
run( value )
```

**After**
```typescript
run(value)
```

### S042. @stylistic/space-infix-ops

**Implementation:** Written: [js-statements-require-infix-operator-spacing-P3.js](rules/general/js-statements-require-infix-operator-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-infix-operator-spacing-P3.js`

**Description:** Require spacing around infix operators.

**Source:** [space-infix-ops.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-infix-ops.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/space-infix-ops": severity
```

**Before**
```typescript
const total = first+second
```

**After**
```typescript
const total = first + second
```

### S043. @stylistic/space-unary-ops

**Implementation:** Written: [js-statements-require-unary-operator-spacing-P3.js](rules/general/js-statements-require-unary-operator-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-statements-require-unary-operator-spacing-P3.js`

**Description:** Enforce consistent spacing before or after unary operators.

**Source:** [space-unary-ops.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/space-unary-ops.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/space-unary-ops": [severity, {
			nonwords: false,
			words: true
		}]
```

**Before**
```typescript
const ready = ! value
```

**After**
```typescript
const ready = !value
```

### S044. @stylistic/spaced-comment

**Implementation:** Written: [general-comments-require-delimiter-spacing-P3.js](rules/general/general-comments-require-delimiter-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `general-comments-require-delimiter-spacing-P3.js`

**Description:** Enforce consistent spacing after the `//` or `/*` in a comment.

**Source:** [spaced-comment.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/spaced-comment.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/spaced-comment": [
			severity,
			"always",
			{
				block: {
					balanced: true,
					exceptions: ["*"],
					markers: ["!"]
				},
				line: {
					exceptions: ["/", "#"],
					markers: ["/"]
				}
			}
		]
```

**Before**
```typescript
//message
```

**After**
```typescript
// message
```

### S045. @stylistic/template-curly-spacing

**Implementation:** Written: [js-strings-ban-inner-template-interpolation-spacing-P3.js](rules/general/js-strings-ban-inner-template-interpolation-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-strings-ban-inner-template-interpolation-spacing-P3.js`

**Description:** Require or disallow spacing around embedded expressions of template strings.

**Source:** [template-curly-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/template-curly-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/template-curly-spacing": severity
```

**Before**
```typescript
const text = `${ name }`
```

**After**
```typescript
const text = `${name}`
```

### S046. @stylistic/template-tag-spacing

**Implementation:** Written: [js-strings-ban-spacing-before-tagged-template-literals-P3.js](rules/general/js-strings-ban-spacing-before-tagged-template-literals-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-strings-ban-spacing-before-tagged-template-literals-P3.js`

**Description:** Require or disallow spacing between template tags and their literals.

**Source:** [template-tag-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/template-tag-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/template-tag-spacing": [severity, "never"]
```

**Before**
```typescript
const text = tag `hello`
```

**After**
```typescript
const text = tag`hello`
```

### S047. @stylistic/type-annotation-spacing

**Implementation:** Written: [js-types-require-annotation-spacing-P3.js](rules/general/js-types-require-annotation-spacing-P3.js).

**Decision:** Approved. Independent specification recorded in approved.md.

**Proposed custom filename (draft):** `js-types-require-annotation-spacing-P3.js`

**Description:** Require consistent spacing around type annotations.

**Source:** [type-annotation-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/type-annotation-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/type-annotation-spacing": [severity, {}]
```

**Before**
```typescript
const name :string = 'Ada'
```

**After**
```typescript
const name: string = 'Ada'
```

### S048. @stylistic/type-generic-spacing

**Implementation:** Written: [js-types-require-generic-spacing-P3.js](rules/general/js-types-require-generic-spacing-P3.js).

**Decision:** Approved. Independent specification: S048 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-require-generic-spacing-P3.js`

**Description:** Enforces consistent spacing inside TypeScript type generics.

**Source:** [type-generic-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/type-generic-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/type-generic-spacing": severity
```

**Before**
```typescript
type Box <T> = T
```

**After**
```typescript
type Box<T> = T
```

### S049. @stylistic/type-named-tuple-spacing

**Implementation:** Written: [js-types-require-named-tuple-spacing-P3.js](rules/general/js-types-require-named-tuple-spacing-P3.js).

**Decision:** Approved. Independent specification: S049 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-require-named-tuple-spacing-P3.js`

**Description:** Expect space before the type declaration in the named tuple.

**Source:** [type-named-tuple-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/type-named-tuple-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/type-named-tuple-spacing": severity
```

**Before**
```typescript
type Pair = [name :string]
```

**After**
```typescript
type Pair = [name: string]
```

### S050. @stylistic/wrap-iife

**Implementation:** Written: [js-functions-require-parentheses-around-immediate-invocations-P1.js](rules/general/js-functions-require-parentheses-around-immediate-invocations-P1.js).

**Decision:** Approved. Independent specification: S050 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-functions-require-parentheses-around-immediate-invocations-P1.js`

**Description:** Require parentheses around immediate `function` invocations.

**Source:** [wrap-iife.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/wrap-iife.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/wrap-iife": [
			severity,
			"any",
			{ functionPrototypeMethods: true }
		]
```

**Before**
```typescript
const result = function () { return 1 }()
```

**After**
```typescript
const result = (function () { return 1 })()
```

### S051. @stylistic/yield-star-spacing

**Implementation:** Written: [js-functions-require-yield-star-spacing-P3.js](rules/general/js-functions-require-yield-star-spacing-P3.js).

**Decision:** Approved. Independent specification: S051 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-functions-require-yield-star-spacing-P3.js`

**Description:** Require or disallow spacing around the `*` in `yield*` expressions.

**Source:** [yield-star-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/yield-star-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/yield-star-spacing": [severity, {
			after: true,
			before: false
		}]
```

**Before**
```typescript
function* items() { yield *values }
```

**After**
```typescript
function* items() { yield* values }
```

### S052. @stylistic/jsx-closing-bracket-location

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce closing bracket location in JSX.

**Source:** [jsx-closing-bracket-location.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-closing-bracket-location.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-closing-bracket-location": severity
```

**Before**
```tsx
const view = <Card
  name="Ada" />
```

**After**
```tsx
const view = <Card
  name="Ada"
/>
```

### S053. @stylistic/jsx-closing-tag-location

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce closing tag location for multiline JSX.

**Source:** [jsx-closing-tag-location.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-closing-tag-location.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-closing-tag-location": severity
```

**Before**
```tsx
const view = <Card>
  Hello</Card>
```

**After**
```tsx
const view = <Card>
  Hello
</Card>
```

### S054. @stylistic/jsx-curly-brace-presence

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Disallow unnecessary JSX expressions when literals alone are sufficient or enforce JSX expressions on literals in JSX children or attributes.

**Source:** [jsx-curly-brace-presence.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-curly-brace-presence.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-curly-brace-presence": [severity, { propElementValues: "always" }]
```

**Before**
```tsx
const view = <Card icon=<Icon /> />
```

**After**
```tsx
const view = <Card icon={<Icon />} />
```

### S055. @stylistic/jsx-curly-newline

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce consistent linebreaks in curly braces in JSX attributes and expressions.

**Source:** [jsx-curly-newline.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-curly-newline.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-curly-newline": severity
```

**Before**
```tsx
const view = <Card>{
  name}</Card>
```

**After**
```tsx
const view = <Card>{
  name
}</Card>
```

### S056. @stylistic/jsx-curly-spacing

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce or disallow spaces inside of curly braces in JSX attributes and expressions.

**Source:** [jsx-curly-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-curly-spacing.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-curly-spacing": [severity, "never"]
```

**Before**
```tsx
const view = <Card>{ name }</Card>
```

**After**
```tsx
const view = <Card>{name}</Card>
```

### S057. @stylistic/jsx-equals-spacing

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce or disallow spaces around equal signs in JSX attributes.

**Source:** [jsx-equals-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-equals-spacing.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-equals-spacing": severity
```

**Before**
```tsx
const view = <Card name = "Ada" />
```

**After**
```tsx
const view = <Card name="Ada" />
```

### S058. @stylistic/jsx-first-prop-new-line

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce proper position of the first property in JSX.

**Source:** [jsx-first-prop-new-line.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-first-prop-new-line.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-first-prop-new-line": severity
```

**Before**
```tsx
const view = <Card name="Ada"
  age={20}
/>
```

**After**
```tsx
const view = <Card
  name="Ada"
  age={20}
/>
```

### S059. @stylistic/jsx-function-call-newline

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce line breaks before and after JSX elements when they are used as arguments to a function..

**Source:** [jsx-function-call-newline.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-function-call-newline.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-function-call-newline": [severity, "multiline"]
```

**Before**
```tsx
render(<Card>
  Hello
</Card>)
```

**After**
```tsx
render(
  <Card>
    Hello
  </Card>,
)
```

### S060. @stylistic/jsx-indent-props

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce props indentation in JSX.

**Source:** [jsx-indent-props.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-indent-props.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-indent-props": [severity, indentLevel]
```

**Before**
```tsx
const view = <Card
name="Ada"
/>
```

**After**
```tsx
const view = <Card
  name="Ada"
/>
```

### S061. @stylistic/jsx-max-props-per-line

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce maximum of props on a single line in JSX.

**Source:** [jsx-max-props-per-line.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-max-props-per-line.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-max-props-per-line": [severity, {
				maximum: 1,
				when: "multiline"
			}]
```

**Before**
```tsx
const view = <Card
  name="Ada" age={20}
/>
```

**After**
```tsx
const view = <Card
  name="Ada"
  age={20}
/>
```

### S062. @stylistic/jsx-one-expression-per-line

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Require one JSX element per line.

**Source:** [jsx-one-expression-per-line.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-one-expression-per-line.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-one-expression-per-line": [severity, { allow: "single-child" }]
```

**Before**
```tsx
const view = <Card><First /><Second /></Card>
```

**After**
```tsx
const view = (
  <Card>
    <First />
    <Second />
  </Card>
)
```

### S063. @stylistic/jsx-quotes

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** singlequote.

**Source:** [jsx-quotes.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-quotes.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-quotes": severity
```

**Before**
```tsx
const view = <Card name='Ada' />
```

**After**
```tsx
const view = <Card name="Ada" />
```

### S064. @stylistic/jsx-tag-spacing

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Enforce whitespace in and around the JSX opening and closing brackets.

**Source:** [jsx-tag-spacing.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-tag-spacing.js)

**Native fix support:** whitespace

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-tag-spacing": [severity, {
				afterOpening: "never",
				beforeClosing: "never",
				beforeSelfClosing: "always",
				closingSlash: "never"
			}]
```

**Before**
```tsx
const view = <Card/>
```

**After**
```tsx
const view = <Card />
```

### S065. @stylistic/jsx-wrap-multilines

**Decision:** Rejected automatically: JSX.

**Custom filename:** Not applicable; JSX rejected.

**Description:** Disallow missing parentheses around multiline JSX.

**Source:** [jsx-wrap-multilines.js](/Users/christopher/Projects/workspace/shared/node_modules/@stylistic/eslint-plugin/dist/rules/jsx-wrap-multilines.js)

**Native fix support:** code

**Recommended setting (source expression):**
```javascript
"@stylistic/jsx-wrap-multilines": [severity, {
				arrow: "parens-new-line",
				assignment: "parens-new-line",
				condition: "parens-new-line",
				declaration: "parens-new-line",
				logical: "parens-new-line",
				prop: "parens-new-line",
				propertyValue: "parens-new-line",
				return: "parens-new-line"
			}]
```

**Before**
```tsx
const view = <Card>
  Hello
</Card>
```

**After**
```tsx
const view = (
  <Card>
    Hello
  </Card>
)
```

