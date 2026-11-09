---
name: using-the-workspace
description: "Use when setting up workspace projects, integrating or maintaining shared packages and tooling, or working on shared UI components, UI engines, and Vue/Inertia helpers."
---

## Required Docs

- None

## Instructions

Read and apply only the files relevant to the current task in hand, do not read all of them.

Match guidance to the project’s actual dependencies and runtime. Using shared packages does not imply Laravel or Inertia; use the project’s existing state, routing, and request patterns when Inertia is absent.

- If the current task involves setting up a workspace project or integrating or maintaining shared packages and tooling:
    - Read and apply [Setting Up the Workspace](references/setting-up-the-workspace.md) completely.

- If the current task involves creating, maintaining, or migrating a UI engine:
    - Read and apply [UI Engines](../../packages/README.md#ui-engines), the shared configuration standard based on Canvas.
    - Use Canvas as the configuration reference. Apply the shared standard even when the engine being worked on has not yet adopted it.

- If the current task involves adding, editing, refactoring, or reading shared ESLint tooling files (`shared/tooling/eslint/`) to work on the tooling itself:
    - Read and apply [ESLint](references/tooling/eslint.md) completely.

- If the current task involves building or editing UI using shared components:
    - Read and apply the relevant `<family>.js` under [Component Families](../../packages/js/ui/rules/consumer/) when present. This does not require loading the ESLint tooling reference or unrelated families.

- If the current task involves implementing Inertia forms or toast feedback in a Vue/Inertia project using
  `workspace-packages`:
    - Read and apply [Using Inertia Helper](references/packages/using-inertia-helper.md) completely.
