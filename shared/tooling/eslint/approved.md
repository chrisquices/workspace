# Approved Vue rules — independent implementation specification

## Review contract

- Workspace: `/Users/christopher/Projects/workspace`.
- Reviewed source: `eslint-plugin-vue` **10.12.0**, preset `flat/recommended`, including its base, essential, and strongly-recommended layers: **118 items**.
- This document contains only rules explicitly approved during the new review started on 2026-11-10. Historical approvals and existing custom files do not constitute approval here.
- **Phase: review. No implementation is authorized yet.** After every one of the 118 source items has an approval/rejection decision, implement the approved specifications. Do not implement rules as individual approvals arrive.
- Intended custom rule directory: `shared/tooling/eslint/rules/general/`. Vue scope includes both apps and shared packages; apply each rule only to its relevant syntax. Infrastructure rules may need parser/processor support, recorded explicitly per approval.
- Filenames follow `category-subject-require/ban-description-P<number>.js`. P1: code/token rules. P2: ordering/placement. P3: whitespace. Reuse the existing custom-rule discovery and architecture.
- Do not run tests, lint, syntax checks, builds, or quality commands. Do not use Git or browser control. Discuss any shared-helper extraction before implementing it.
- Before future implementation, reconcile approved overlapping rules and active presets so that fixes do not fight or reports duplicate unnecessarily. Do not silently drop approved behavior or revive rejected behavior. Keep intentional scope changes explicit.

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

## Approved rules

None yet. Reviewed items: 0 of 118. Implementation remains deferred until the entire review is complete.
