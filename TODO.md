# UI Interactions: Deterministic ESLint Enforcement Candidates

The active ESLint candidate list is complete. Deferred and LLM-review items remain below.

The remaining review criteria include notification deduplication, complete state snapshots, correct resource cleanup, safe async teardown, meaningful persistence guards, identity versus behavior setters, and appropriate abstraction.

Before encoding rules, we should resolve the README’s inconsistent package-import examples and define the boundaries of its structural exceptions. Otherwise the tooling would enforce an ambiguity.

## Deferred Rules

- [ ] `require-init-call-after-regions.js` — Require the engine's `init();` call after the final region closes. Keep the `init()` declaration inside a region. Deferred for later; not implemented.

## LLM-Enforced Rules

- [ ] Clear validation errors — Review that creation-time validation messages identify the invalid field or value and explain the expected input. ESLint enforces message formatting; clarity requires LLM review.
- [ ] Setters change behavior, not engine identity — Review that creation-time content, identity, and metadata stay fixed for an instance. Changes to sources, item lists, IDs, or other identity-defining inputs require destroying and recreating the engine. Runtime setters should change behavior such as volume, toggles, or selection among configured items.
- [ ] Notify only when state changes — Review that notifications compare the current snapshot with the last emitted snapshot and suppress unchanged-state notifications, including repeated events and no-op mutations. A serialized fingerprint may suffice where appropriate.
- [ ] Complete state snapshots — Review that getState() exposes every persistent condition needed to render the engine's state, with fields kept in their relevant domains. onChange signals changes rather than carrying state that callers must retain. Keep useful convenience fields even when derivable; remove only genuinely useless or duplicate fields. Reserve fire-and-forget callbacks for transient occurrences.
- [ ] Extract repeated logic across separate areas — Apply DRY when the same logic recurs across different areas. Do not extract adjacent repetitive statements merely to save lines or flag them as a DRY defect. Assess whether an extraction serves a concrete purpose.
- [ ] Avoid speculative refactoring and abstraction — Refactor, extract, or split code only for a concrete need. Respect user-directed reorganization; when uncertain, present the option rather than reshaping the library speculatively.
- [ ] Startup work belongs inside init() — Review that the engine's boot sequence stays in init(): wire up subscribers/listeners, restore preferences, apply configuration to the element, and start work. Existing ESLint rules cover init() presence and call placement; this review covers its responsibilities.
- [ ] Audio/video parity — Compare corresponding audio and video regions for unintended differences; distinguish shared behavior from legitimate engine-specific differences. Enforce through LLM review rather than ESLint.
- [ ] Defensive copies of owned collections — Review collections exposed to consumers, including nested references, and ensure callers cannot mutate engine-owned state. Enforce through LLM review rather than ESLint.
- [ ] Destruction guards precede cache returns — Review that engines check destruction before returning cached resources, so destroyed instances cannot expose stale resources. Enforce through LLM review rather than ESLint.
- [ ] Destroyed-state guards — Review that each engine uses one destroyed flag and guards state mutations and asynchronous re-entry after destruction. Check that guarded paths return appropriate neutral values. Enforce through LLM review rather than ESLint.
- [ ] Related logic stays in cohesive domains — Review whether each region groups functions and state belonging to the same responsibility. Enforce through LLM review rather than deterministic ESLint checks.

## Future Workspace-Wide Rules

- [ ] `no-relative-imports.js` — Apply across the entire workspace in the future. Reject relative imports, re-exports, dynamic imports, and `require()` paths in favor of configured aliases or package imports. Establish working aliases/package exports and decide any tooling/configuration exceptions before enabling it. Report-only. Deferred; do not implement now.


