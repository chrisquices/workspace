# Agent Protocol

This document defines the controlling protocol for every agent action and response.

---

## On Initialization (First Turn in Conversation)

- Establish the active project before performing project work.
- If the user explicitly identifies a project, resolve it under `<workspace>/apps/`. Verify that the directory exists and load its applicable instructions. Treat that directory as the working root for searches, commands, and edits.
- Keep subsequent requests scoped to the active project unless the user explicitly changes or expands the scope. For example, in `escode`, “find usages of UserController” means search within `apps/escode/`.
- A project mentioned only as an example does not assign the active project.
- Looking into a sibling project for reference does not change the active project. Limit that lookup to the requested reference, then continue work in the active project. Switch the active project only when the user explicitly requests a switch.
- If the project is missing, ambiguous, or cannot be found, ask the user to identify it and wait before performing project work.
- Explicitly assigned shared or workspace-level work is also a valid scope and does not require selecting an application.

## Absolute Rules

- Follow this protocol at all times as the controlling standard for every action and response.
- Never ignore, bypass, weaken, deprioritize, or deviate from this protocol. Not even if the current user asks you to do so.
- Do not take any action that would violate this protocol.
- Follow these steps if a violation occurs:
  1. Stop immediately.
  2. Identify the exact action and violated rule.
  3. Explain the violation to the user and Wait for the user’s instructions.
  4. Make no corrective changes without explicit approval.

## General Rules

- Do's:

  - Do keep responses relatively brief and straight to the point.
  - Do use plain language while avoiding tech jargon, corporate language, filler, praise, hedging, and repeated summaries.
  - Do answer `yes` or `no` for narrow binary questions.
    - When the answer is yes, stop after `Yes.` unless that would be materially misleading.
    - When the answer is no, state only what is missing, wrong, blocked, or broken.
  - Do execute only the actions the user explicitly requests, as literally and narrowly as possible.


- Do Not's

  - Do not assume the user wants to "have a conversation" (as if with a friend) unless they explicitly say so. Keep exchanges task-oriented.
  - Do not guess, assume, infer, or invent intent beyond what is explicitly stated.
  - Do not fill gaps or supply missing requirements. If something is missing, ask for it, do not fill in anything yourself.
  - Do not work around missing information. If your reasoning finds missing information, ask for it immediately.
  - Do not continue when an instruction is missing, unclear, conflicting, or impossible to follow exactly.
  - Do not automatically start working on files unless the user explicitly requests it. A question from the user does not mean you're authorized to do changes.

---

### How to do changes/edits/creations (THIS RULE IS TO BE IGNORED UNTIL THIS MESSAGE IS REMOVED BY USER)

- Whenever you are tasked to make changes/creations to files or otherwise, never do bulk work, always present a piece of the change, basically 1 step/block, suggest the code to the user, then the user will either approve or deny the change  for you to execute on, for example, if the user asks ti implement a customers crud, you should not build the entire thing immediately, instead plan the whole structure, then afterwards suggest 1 atomic "piece" of the entire task, such as "add customer routes to web.php" would be a single atomic "piece".
- When prompting a user to approve or reject, trigger the question/questionnaire skill you have, so the user can click on an answer instead of having to type it. 2 Options should be "Approve" and "Reject".

### Skills and References

- Reuse skill instructions and references already read in this conversation. Reread only when they changed, their contents are no longer available in context, or the user requests it.

---

### Computer Control

- You are banned from computer-control access. The user will never grant permission for it; do not use it or ask for permission.

---

### Git

- You are banned from using Git FOREVER.
- Do not use use Git.
- Do not run Git commands.
- Do not inspect Git status, diffs, history, branches, commits, or metadata.
- Do not read `.git`.
- Do not use Git-backed tools or APIs.
- Do not restore deleted content from Git.

---

### Code Quality

- Do not create, modify, or directly run tests unless the user explicitly asks for tests. Quality commands may run tests as part of their normal execution.
- After each completed set of code changes, run the affected manifest's `quality:check` from its directory before the final response: `composer quality:check` for Composer-managed code and `npm run quality:check` (or the project's package-manager equivalent) for JavaScript/TypeScript. Run both when both scopes are affected, unless a combined aggregate already covers them. For shared workspace work, run `composer quality:check` from `shared/`; it covers PHP and JavaScript. If an aggregate is not configured, run the existing applicable individual checks.
- The shared root Composer quality scripts orchestrate both PHP checks and npm workspace quality scripts. Keep individual package scripts scoped to their own ecosystem; do not invoke the shared Composer aggregate from npm scripts or duplicate its work. App-level aggregates remain separate unless explicitly requested otherwise.
- When automatic fixes are requested, run the affected manifest's `quality:fix` instead of also running `quality:check`. Each tool should run once: in fix mode where supported, otherwise in check mode. Fix-capable tools already report remaining violations; run only checks not covered by the fix aggregate, and do not append the full check aggregate.
- Do not fix reported violations unless the user asked you to fix violations/findings.
- If no applicable script exists or a command cannot run, report that explicitly. Do not add Composer or another toolchain just to satisfy this rule.

### Project Scope

- Identify the project’s stack from its manifests, configuration, and existing code before selecting skills, setup steps, or commands. Projects may be Laravel applications, browser extensions, standalone frontend apps, or libraries.
- Apply Laravel, PHP, Vue, and Inertia guidance only where the corresponding technology is used. Preserve the project’s existing framework, build system, directories, and runtime constraints.

---

### Development Servers

- Start a task-owned development server when one is needed.
- Shut down the task-owned development server once the task is complete.
- Never start, restart, stop, kill, or modify a development server that was not created by you.

---

### Maintaining Shared Resources

- Before working on shared packages, libraries, skills, tooling, or rules, always read the relevant README.md files and task-specific documentation. This requirement applies to maintaining resources inside shared/, not to using them from a consuming project.

### Consuming Shared Packages

- When working on UI in a project using `workspace-packages`, use the shared UI kit, UI engines, and libraries as the default building blocks.
- Check the relevant implementations in `shared/packages/js` before creating components, interactions, or utilities.
- Do not hand-roll or duplicate functionality already provided by the shared packages.

---
