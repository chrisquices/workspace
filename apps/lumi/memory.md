# Lumi handoff

Updated: 2026-11-03 (America/Asuncion).

## Purpose and current state

Read `apps/lumi/readme.md` for the user's vision. Lumi is an expressive AI companion made of particles whose body can continuously transform into characters, scenes, explanations, notifications, and interactive interfaces. Breathing, blinking, sleeping, playful reactions, and movement should make it feel present. The visual capabilities must remain independent of particular applications or industries.

Workspace: `/Users/christopher/Projects/workspace`.

- The first milestone is implemented in `shared/packages/js/ui-engines/src/lumi/index.ts` and `types.ts`. `tests/` remains empty.
- `createLumi({element, config})` is exported through `workspace-packages/ui-engines/lumi`. `config.renderer` is now a required construction-only renderer factory. It returns `config`, `getState`, `subscribe`, and `destroy`; renderer initialization is asynchronous and reported through state (`loading`, `ready`, `error`, `destroyed`).
- Lumi now has a smooth, opaque body and clean eyes, gentle breathing, irregular blinking, and occasional double blinks. Its 7,000 persistent grains remain as plain data in the core. The silhouette and grains share the same rounded body geometry. There is no locomotion, morph animation, or AI integration yet.
- `index.ts` and `types.ts` have no PixiJS/Three.js imports. Core owns geometry, particle positions, expressions, timing, and lifecycle. The backend receives plain `LumiRenderFrame` data and implements `resize`, `render`, and `destroy`.
- All PixiJS code lives in `lumi/pixi.ts`; the preview explicitly injects `loadLumiPixiRenderer` from `workspace-packages/ui-engines/lumi/pixi`. This adapter renders an antialiased contour in solid mode, with a separate particle layer for dispersed presentation. Particle GPU resources are created lazily when needed. `solidity` is currently fixed at 1 by the core; no public morphing control exists yet. A future renderer can implement the same neutral contract without importing PixiJS.
- `apps/lumi/` now contains a minimal vanilla TypeScript/Vite preview: `index.html`, `main.ts`, `style.css`, `vite.config.mjs`, `tsconfig.json`, and npm manifests/lockfile. Run `npm run dev` from this directory. No development server was left running.
- The two palette variables are at the top of `apps/lumi/style.css`: `--lumi-background: #000000` and `--lumi-character: #ffffff`. Vite updates synchronize these to the engine. Consumers can also assign `lumi.config.backgroundColor` and `lumi.config.characterColor`; colors must be six-digit hex strings. Eye cutouts use the background color.
- The engine uses its host document/window, responds to host resizing, caps resolution at 2x, suspends animation in hidden documents/zero-sized hosts, and renders a static pose for reduced motion. Destruction releases listeners, animation frames, particles, textures, and the renderer, including late initialization results.
- No tests were created or run.

## User constraints and authorization

- Lumi must follow the same conventions as the other UI engines.
- The user explicitly prohibited creating test files or running any tests for this working session. Preserve that constraint when continuing this work; it is not a general change to workspace testing policy. An empty `tests/` directory is intentional.
- The user approved the first implementation and adding PixiJS/Vite. Their latest direction was a solid idle body that can become particles during future transformations, plus a core independent of rendering libraries. Solid idle and renderer separation are implemented; morphing animations remain a future milestone.
- The user wants Astra Max retained and is concerned about token cost and context consumption. Work in small visible milestones, keep outputs short, reuse loaded information, and avoid broad repeated documentation reads.
- The loaded agent protocol prohibits Git commands/metadata/Git-backed tools and computer-control access. Follow current controlling instructions when resuming.

## Visual direction and next milestone

The user requested a literal black background and white Lumi, with two centrally controlled, easily changeable colors. They asked about blinking and moving by bouncing.

The first milestone and the color configuration described above are implemented. The user should inspect the appearance in their browser; no visual browser inspection was performed because computer-control access is prohibited by the protocol.

Suggested later sequence: bounce in place with squash/stretch and settling; then short hops with pauses; then pointer attention and click reactions; then more elaborate expressions and transformations. These remain proposals. AI integration is unnecessary for the initial local animation behaviors.

## Dependencies

- PixiJS `8.22.0` is installed and pinned in `shared/packages/js/package.json`; the shared npm lockfile was updated. Vite `8.3.5` is pinned in the preview's devDependencies. The preview links `workspace-packages` with `file:../../shared/packages/js` and `--install-links=false`.
- The preview uses the existing shared TypeScript installation. `npm run quality:check` in the preview runs its type check and production build. No Vue, Laravel, or AI service is required for this preview.
- PixiJS is the only implemented backend; Three.js is not installed. Idle behavior is implemented in the independent core; morph targets and transformation choreography remain future work.
- AI provider integration should remain in the consuming application, with an engine interface for visual behavior. No provider or command format has been selected.
- Existing shared `speech-to-text` and `text-to-speech` engines may be reused later, subject to browser support. Tauri was mentioned only as a possible future desktop host.

## Required guidance and engine conventions

Paths below are relative to the workspace root. Read mandatory instructions; use targeted additional reads rather than repeating the previous exhaustive scan.

- `AGENTS.md` requires `shared/skills/load-agent-protocol/SKILL.md` and `shared/docs/laravel-boost-guidelines.md`. The protocol reference is `shared/skills/load-agent-protocol/references/agent-protocol.md`. Apply framework guidance only to technologies actually used.
- `shared/skills/using-the-workspace/SKILL.md`, its `references/setting-up-the-workspace.md`, and `shared/packages/README.md` describe shared package integration and structure.
- `shared/packages/js/ui-engines/rules/provider/MORE_RULES.md` contains the generated human-readable rules. Automated structural requirements also live in that folder's individual `.js` files; the Markdown alone is not the whole contract.
- `shared/tooling/eslint/packages.config.js` applies general JS rules and engine provider rules. `shared/packages/js/package.json` owns public exports and shared JS dependencies.

Important conventions already read:

- Engine entry point `index.ts`; all types in `types.ts`; factory takes one `{element, config}` options object.
- Framework-independent functions and instance-local mutable state; no classes, `this`, or framework imports. Use package import paths and explicit property mappings.
- Required initial regions: Configuration, Init, Event Listeners, State, Reactive Configuration, Error Handling. Domain regions follow; Destroy is last. Opening region markers are 120 characters excluding indentation.
- Configuration order: `validateOptions()`, destructure options, destructure config once with defaults, `validateConfig()`, then the two validation function declarations.
- Finish with one `init()` call, one blank line, and a flat returned handle referencing existing identifiers, outside regions.
- Track listeners and cleanup; use the host element's `ownerDocument`/`defaultView`; validate DOM capabilities rather than constructor identity.
- Expose complete, defensive state snapshots; notify only on meaningful changes. The shared notifier's revision tracking alone does not provide value deduplication.
- Reuse shared callback isolation, error reporting, and reactive configuration helpers. Runtime errors use stable kebab-case IDs and `{id, message, metadata}` notifications, not retained error payloads. Reject malformed configuration without silent correction.
- Destruction must be idempotent and guard later mutations/async continuations while releasing owned resources.
- Follow the protocol's applicable quality checks after actual code edits. Keep tests excluded and do not fix unrelated findings.

## Validation and continuation

- Lumi's engine and renderer files pass the existing provider ESLint rules. The complete UI-engine TypeScript check passes. The preview's TypeScript check and Vite production build pass.
- The required `composer quality:check` from `shared/` was attempted again after the solid-rendering change. It reports 289 unrelated existing lint errors in `canvas/index.ts`, `canvas/types.ts`, and `shared/types.ts`, and stops before later checks. Log: `/private/tmp/lumi-solid-shared-quality.log`. Unrelated files were not changed.
- No tests, test files, browser automation, or Git operations were used. Visual behavior still needs the user's browser review.
- Next: review the first appearance, then implement the authorized next motion milestone (suggested: a bounce in place). Keep work bounded and update this handoff after milestones.
