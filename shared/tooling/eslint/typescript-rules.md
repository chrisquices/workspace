# TypeScript recommended — review queue

Implementation was subsequently authorized. Current specifications and implementation paths are in [approved.md](approved.md); unresolved implementation items are in [pending.md](pending.md). Review decisions below are retained as history. Native presets remain disabled.

Source: installed `@typescript-eslint/eslint-plugin` **8.72.1**. The preset enables **24 rules**: 20 TypeScript plugin rules and four inherited ESLint core rules. Disabled core rules are not review items. This is `recommended`, not `recommended-type-checked`, `strict`, or `stylistic`.

**Decided: 24/24. Review complete: 23 approved, 1 skipped (T019).**

## Review contract

- Review one item at a time. Approval records an independent specification in approved.md; rejection marks the item here. Immediately propose the next item.
- No rule implementation, native-preset activation, tests/checks, Git, or browser control during review.
- Read native implementation and existing custom coverage before each proposal. Names below are provisional until approved; before/after examples illustrate one concern, not every workspace convention. Manual examples require judgment and are not promises of automatic fixes.
- Preserve Vue and Stylistic approvals. Approved TypeScript entries use T-prefixed identifiers and include source/version, filename, destination, scope, options, exceptions, fix safety, overlap, and user extensions.
- Naming additions such as js/types and js/arrays remain pending implementation from prior approvals. Do not change naming authorities during review.

## Preset sources

- [recommended.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/configs/flat/recommended.js)
- [eslint-recommended-raw.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/configs/eslint-recommended-raw.js)

## Rules

### T001. @typescript-eslint/ban-ts-comment

**Implementation:** Written: [general-comments-require-explained-typescript-error-suppressions-P1.js](rules/general/general-comments-require-explained-typescript-error-suppressions-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T001 in [approved.md](approved.md).

**Proposed custom filename (draft):** `general-comments-require-explained-typescript-error-suppressions-P1.js`

**Folder:** `general`.

**Description:** Ban @ts-ignore and effective @ts-nocheck directives. Allow @ts-check. Allow @ts-expect-error only with a trimmed description of at least three characters. Manual correction; no automatic suppression removal or invented explanation.

**Source:** [ban-ts-comment.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/ban-ts-comment.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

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

**Implementation:** Written: [js-arrays-ban-array-constructor-P1.js](rules/general/js-arrays-ban-array-constructor-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T002 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-arrays-ban-array-constructor-P1.js`

**Folder:** `general`.

**Description:** Prefer array literals over Array constructors, except a single possibly numeric argument (length semantics) and explicit type arguments.

**Source:** [no-array-constructor.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-array-constructor.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const values = new Array(1, 2);
```

**After**
```typescript
const values = [1, 2];
```

### T003. @typescript-eslint/no-duplicate-enum-values

**Implementation:** Written: [js-types-ban-duplicate-enum-values-P1.js](rules/general/js-types-ban-duplicate-enum-values-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T003 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-duplicate-enum-values-P1.js`

**Folder:** `general`.

**Description:** Report duplicate literal string or numeric enum member values; does not evaluate arbitrary expressions. Manual correction depends on intended values.

**Source:** [no-duplicate-enum-values.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-duplicate-enum-values.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
enum Status { Ready = 1, Done = 1 }
```

**After**
```typescript
enum Status { Ready = 1, Done = 2 }
```

### T004. @typescript-eslint/no-empty-object-type

**Implementation:** Deferred: complete specification moved to [pending.md](pending.md). Conflicts with the required Vue Props interface when it is empty and extends one base. The user instructed that conflicted rules be moved to pending instead of choosing an exception.

**Decision:** Approved (bulk sensible defaults). Independent specification: T004 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-empty-object-types-P1.js`

**Folder:** `general`.

**Description:** Ban empty object type literals and empty interfaces; default rejects interfaces extending one base; multiple-base interfaces and empty object types within intersections are exempt. Choose a meaningful type manually.

**Source:** [no-empty-object-type.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-empty-object-type.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
type Input = {};
```

**After**
```typescript
type Input = unknown;
```

### T005. @typescript-eslint/no-explicit-any

**Implementation:** Written: [js-types-ban-explicit-any-P1.js](rules/general/js-types-ban-explicit-any-P1.js).

**Decision:** Approved. Independent specification: T005 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-explicit-any-P1.js`

**Folder:** `general`.

**Description:** Ban explicit any annotations, including rest arguments by default. Prefer an accurate type or unknown with narrowing.

**Source:** [no-explicit-any.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-explicit-any.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
function consume(value: any) {}
```

**After**
```typescript
function consume(value: unknown) {}
```

### T006. @typescript-eslint/no-extra-non-null-assertion

**Implementation:** Written: [js-types-ban-redundant-non-null-assertions-P1.js](rules/general/js-types-ban-redundant-non-null-assertions-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T006 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-redundant-non-null-assertions-P1.js`

**Folder:** `general`.

**Description:** Ban redundant consecutive non-null assertions and redundant assertions before optional access.

**Source:** [no-extra-non-null-assertion.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-extra-non-null-assertion.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const name = user!!.name;
```

**After**
```typescript
const name = user!.name;
```

### T007. @typescript-eslint/no-misused-new

**Implementation:** Written: [js-types-ban-misused-constructor-signatures-P1.js](rules/general/js-types-ban-misused-constructor-signatures-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T007 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-misused-constructor-signatures-P1.js`

**Folder:** `general`.

**Description:** Report misleading constructor methods in interfaces and new methods in classes where a construct signature or actual constructor is intended.

**Source:** [no-misused-new.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-misused-new.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
interface Factory { constructor(): Factory; }
```

**After**
```typescript
interface Instance { name: string; }
interface Factory { new (): Instance; }
```

### T008. @typescript-eslint/no-namespace

**Implementation:** Written: [js-types-ban-namespaces-P1.js](rules/general/js-types-ban-namespaces-P1.js).

**Decision:** Approved. Independent specification: T008 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-namespaces-P1.js`

**Folder:** `general`.

**Description:** Prefer ES modules to TypeScript namespaces. Recommended defaults allow namespaces in declaration files, but reject declare namespaces in ordinary source files. Global augmentations and string-named external module declarations remain valid.

**Source:** [no-namespace.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-namespace.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
namespace Utilities { export const size = 1; }
```

**After**
```typescript
export const size = 1;
```

### T009. @typescript-eslint/no-non-null-asserted-optional-chain

**Implementation:** Written: [js-types-ban-non-null-asserted-optional-chains-P1.js](rules/general/js-types-ban-non-null-asserted-optional-chains-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T009 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-non-null-asserted-optional-chains-P1.js`

**Folder:** `general`.

**Description:** Ban assertions that discard the possible undefined result of optional chaining.

**Source:** [no-non-null-asserted-optional-chain.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-non-null-asserted-optional-chain.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const name = user?.name!;
```

**After**
```typescript
const name = user?.name;
```

### T010. @typescript-eslint/no-require-imports

**Implementation:** Written: [js-imports-ban-commonjs-imports-P1.js](rules/general/js-imports-ban-commonjs-imports-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T010 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-imports-ban-commonjs-imports-P1.js`

**Folder:** `general`.

**Description:** Ban CommonJS require imports in favor of ES imports, including TypeScript import-equals require by default; no allowlist by default.

**Source:** [no-require-imports.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-require-imports.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const fs = require("node:fs");
```

**After**
```typescript
import * as fs from "node:fs";
```

### T011. @typescript-eslint/no-this-alias

**Implementation:** Written: [js-statements-ban-this-aliases-P1.js](rules/general/js-statements-ban-this-aliases-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T011 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-statements-ban-this-aliases-P1.js`

**Folder:** `general`.

**Description:** Ban assigning this to a local alias; destructuring this is allowed by default.

**Source:** [no-this-alias.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-this-alias.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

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

**Implementation:** Written: [js-types-ban-unnecessary-generic-constraints-P1.js](rules/general/js-types-ban-unnecessary-generic-constraints-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T012 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-unnecessary-generic-constraints-P1.js`

**Folder:** `general`.

**Description:** Ban generic constraints to any or unknown because they do not restrict the type parameter.

**Source:** [no-unnecessary-type-constraint.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unnecessary-type-constraint.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
function identity<T extends unknown>(value: T): T { return value; }
```

**After**
```typescript
function identity<T>(value: T): T { return value; }
```

### T013. @typescript-eslint/no-unsafe-declaration-merging

**Implementation:** Written: [js-types-ban-unsafe-class-interface-merging-P1.js](rules/general/js-types-ban-unsafe-class-interface-merging-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T013 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-unsafe-class-interface-merging-P1.js`

**Folder:** `general`.

**Description:** Ban merging a class and an interface with the same name, which can claim runtime members that the class does not implement. Manual correction.

**Source:** [no-unsafe-declaration-merging.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unsafe-declaration-merging.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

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

**Implementation:** Written: [js-types-ban-unsafe-function-type-P1.js](rules/general/js-types-ban-unsafe-function-type-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T014 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-unsafe-function-type-P1.js`

**Folder:** `general`.

**Description:** Ban the broad built-in Function type; use a concrete call signature.

**Source:** [no-unsafe-function-type.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unsafe-function-type.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
let callback: Function;
```

**After**
```typescript
let callback: () => void;
```

### T015. @typescript-eslint/no-unused-expressions

**Implementation:** Written: [js-statements-ban-unused-expressions-P1.js](rules/general/js-statements-ban-unused-expressions-P1.js).

**Decision:** Approved with overrides: allowShortCircuit=true, allowTernary=true, allowTaggedTemplates=true. Independent specification: T015 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-statements-ban-unused-expressions-P1.js`

**Folder:** `general`.

**Description:** Ban standalone expressions with no useful effect, including TypeScript assertions/non-null assertions around unused values. Native defaults disallow short-circuit and ternary expression statements and standalone tagged templates; directives remain allowed.

**Source:** [no-unused-expressions.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unused-expressions.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
ready;
```

**After**
```typescript
consume(ready);
```

### T016. @typescript-eslint/no-unused-vars

**Implementation:** Written: [js-statements-ban-unused-bindings-P1.js](rules/general/js-statements-ban-unused-bindings-P1.js).

**Decision:** Approved with argsIgnorePattern="^_" and caughtErrorsIgnorePattern="^_"; report-only. Independent specification: T016 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-statements-ban-unused-bindings-P1.js`

**Folder:** `general`.

**Description:** Report unused bindings with TypeScript-aware reference handling. Defaults check all variables, arguments after the last used argument, and all caught errors; no underscore exemptions by default. Type-only usage does not justify a value declaration.

**Source:** [no-unused-vars.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-unused-vars.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const unused = 1;
consume(2);
```

**After**
```typescript
consume(2);
```

### T017. @typescript-eslint/no-wrapper-object-types

**Implementation:** Written: [js-types-ban-wrapper-object-types-P1.js](rules/general/js-types-ban-wrapper-object-types-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T017 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-ban-wrapper-object-types-P1.js`

**Folder:** `general`.

**Description:** Ban broad built-in wrapper types such as String, Number, Boolean, Symbol, BigInt and Object in favor of primitive counterparts.

**Source:** [no-wrapper-object-types.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/no-wrapper-object-types.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const label: String = "Ready";
```

**After**
```typescript
const label: string = "Ready";
```

### T018. @typescript-eslint/prefer-as-const

**Implementation:** Written: [js-types-require-const-literal-assertions-P1.js](rules/general/js-types-require-const-literal-assertions-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T018 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-types-require-const-literal-assertions-P1.js`

**Folder:** `general`.

**Description:** Prefer as const to an assertion of the same literal type; also detects eligible redundant literal annotations.

**Source:** [prefer-as-const.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/prefer-as-const.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
const direction = "up" as "up";
```

**After**
```typescript
const direction = "up" as const;
```

### T019. @typescript-eslint/prefer-namespace-keyword

**Decision:** Skipped. User accepted the recommendation to skip with “go”. T008 already bans internal modules/namespaces in ordinary source; a separate declaration-file keyword style rule is not warranted. No approved.md entry or implementation.

**Proposed custom filename (draft):** `js-types-require-namespace-keyword-P1.js`

**Folder:** `general`.

**Description:** Use namespace rather than the legacy module keyword for internal TypeScript modules. String-named external modules are exempt. Only relevant where namespaces are allowed by no-namespace.

**Source:** [prefer-namespace-keyword.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/prefer-namespace-keyword.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
declare module Utilities {}
```

**After**
```typescript
declare namespace Utilities {}
```

### T020. @typescript-eslint/triple-slash-reference

**Implementation:** Written: [js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js](rules/general/js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js).

**Decision:** Approved. Independent specification: T020 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-imports-ban-triple-slash-path-and-redundant-type-references-P1.js`

**Folder:** `general`.

**Description:** Adopt native defaults lib="always", path="never", types="prefer-import". Ban leading triple-slash path references; report leading types references only when an import declaration or external import-equals declaration uses the exact same module string. Allow lib references and types references without a matching import. Report-only: converting path references can change global/module scope or add runtime loading.

**Source:** [triple-slash-reference.js](/Users/christopher/Projects/workspace/shared/node_modules/@typescript-eslint/eslint-plugin/dist/rules/triple-slash-reference.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
/// <reference path="./types.d.ts" />
```

**After**
```typescript
import "./types";
```

### T021. no-var

**Implementation:** Written: [js-statements-ban-var-declarations-P1.js](rules/general/js-statements-ban-var-declarations-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T021 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-statements-ban-var-declarations-P1.js`

**Folder:** `general`.

**Description:** Require let or const rather than var. Autofix only when scope and semantics are preserved.

**Source:** [no-var.js](/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/no-var.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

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

**Implementation:** Written: [js-statements-require-const-for-unreassigned-bindings-P1.js](rules/general/js-statements-require-const-for-unreassigned-bindings-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T022 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-statements-require-const-for-unreassigned-bindings-P1.js`

**Folder:** `general`.

**Description:** Require const when a let binding is never reassigned. Default destructuring mode is any; reads before assignment are not ignored.

**Source:** [prefer-const.js](/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/prefer-const.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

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

**Implementation:** Written: [js-functions-require-rest-parameters-P1.js](rules/general/js-functions-require-rest-parameters-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T023 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-functions-require-rest-parameters-P1.js`

**Folder:** `general`.

**Description:** Prefer explicit rest parameters to arguments where appropriate. Manual migration must preserve argument and parameter behavior.

**Source:** [prefer-rest-params.js](/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/prefer-rest-params.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
function log() { consume(arguments); }
```

**After**
```typescript
function log(...values: unknown[]) { consume(values); }
```

### T024. prefer-spread

**Implementation:** Written: [js-functions-require-spread-call-arguments-P1.js](rules/general/js-functions-require-spread-call-arguments-P1.js).

**Decision:** Approved (bulk sensible defaults). Independent specification: T024 in [approved.md](approved.md).

**Proposed custom filename (draft):** `js-functions-require-spread-call-arguments-P1.js`

**Folder:** `general`.

**Description:** Prefer spread to eligible apply calls when the receiver semantics can be preserved. Not every apply call is equivalent to a spread call.

**Source:** [prefer-spread.js](/Users/christopher/Projects/workspace/shared/node_modules/eslint/lib/rules/prefer-spread.js)

**Recommended setting:** `"error"` with native defaults. Full edge cases and custom changes are recorded upon individual review/approval.

**Before**
```typescript
Math.max.apply(Math, values);
```

**After**
```typescript
Math.max(...values);
```
