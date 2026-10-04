---
name: using-the-workspace
description: "Use when setting up apps in the workspace monorepo, integrating shared packages and tooling, or working on shared ESLint rules. Also covers workspace-packages UI components, interaction engines, and Vue/Inertia helpers."
---

## Required Docs

- None

## Instructions

Read and apply only the files relevant to the current task in hand, do not read all of them.

Match guidance to the project’s actual dependencies and runtime. Using shared packages does not imply Laravel or Inertia; use the project’s existing state, routing, and request patterns when Inertia is absent.

- If the current task involves setting up an app in the workspace or integrating shared packages and tooling:
    - Read and apply [Setting Up the Workspace](references/setting-up-the-workspace.md) completely.

- If the current task involves adding, editing, refactoring, or reading shared ESLint tooling files (`shared/tooling/eslint/`) to work on the tooling itself:
    - Read and apply [ESLint](references/tooling/eslint.md) completely.

- If the current task involves building or editing UI using shared components:
    - Read and apply the relevant `<family>.js` under [Component Families](../../tooling/eslint/rules/template/components/) when present. This does not require loading the ESLint tooling reference or unrelated families.

- If the current task involves using or editing the shared framework-independent interaction engines:
    - Read and apply [UI Interactions](../../packages-js/ui-interactions/README.md).

- If the current task involves implementing reactive state, Inertia forms, reload actions, or toast feedback in a Vue/Inertia project using
  `workspace-packages`:
    - Read and apply [Using Inertia Plus](references/packages/using-inertia-plus.md) completely.
