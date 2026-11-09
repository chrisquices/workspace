---
name: quality-fix
description: "Use when explicitly asked to run quality fixes. Run the target’s quality scripts and fix both reported tool violations and applicable LLM-rule violations."
---

## Required Docs

- None

## Instructions

Read and apply only the reference matching the resolved target.

- If the request targets the workspace's shared code:
    - Read and apply [Shared](references/shared.md) completely.

- If the request targets an app:
    - Read and apply [App Quality Fix](references/app.md) completely.

- If the request targets one shared package:
    - Read and apply [Package Quality Fix](references/package.md) completely.
