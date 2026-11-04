# Lumi handoff

Updated: 2026-11-04 (America/Asuncion).

## Purpose and current state

Read `apps/lumi/readme.md` for the user's vision. Lumi is an expressive AI companion made of particles whose body can continuously transform into characters, scenes, explanations, notifications, and interactive interfaces. Breathing, blinking, sleeping, playful reactions, and movement should make it feel present. The visual capabilities must remain independent of particular applications or industries.

Workspace: `/Users/christopher/Projects/workspace`.

- The first milestone is implemented in `shared/packages/js/ui-engines/src/lumi/index.ts` and `types.ts`. `tests/` remains empty.
- `createLumi({element, config})` is exported through `workspace-packages/ui-engines/lumi`. `config.renderer` is a required construction-only renderer factory. It returns `config`, `getState`, `subscribe`, `bounce`, `moveTo`, `lookAt`, `clearAttention`, `setExpression`, and `destroy`; renderer initialization is asynchronous and reported through state (`loading`, `ready`, `error`, `destroyed`).
- Lumi has a smooth, opaque body and clean eyes, gentle breathing, irregular blinking, and occasional double blinks. Its 7,000 persistent grains remain as plain data in the core. The silhouette and grains share the same rounded body geometry. Morph animation and AI integration remain unimplemented.
- `lumi.bounce()` now starts one 1.3-second bounce in place: anticipation, takeoff stretch, a parabolic arc, landing compression, and damped settling. The core controls all motion; the Pixi adapter is unchanged. The body stays solid, feet share a fixed baseline during deformation, and jump height adapts to viewport headroom.
- `bounce()` returns true when admitted and false while already bouncing, before readiness, after destruction, in hidden/zero-sized hosts, or with reduced motion. Requests are never queued. Active motion pauses when hidden/zero-sized and cancels on reduced-motion activation, rendering failure, or destruction. State includes `bouncing`, with change notifications at admission/completion/cancellation rather than each frame.
- `lumi.moveTo(x, y)` moves in any direction, including downward and diagonally, toward a host-local CSS-pixel point. Both coordinates are required finite numbers. Targets specify the body's resting center; the bounce arc is an offset above the path. Steps are capped at 120 scaled pixels of Euclidean distance, with 0.24-second pauses. New targets take effect after the current hop. Positions persist after landing, scale with both host dimensions on resize, and stay inside body-safe boundaries. Hop headroom uses the highest endpoint of the current path. Hidden/zero-sized hosts pause travel; reduced motion, destruction, and rendering failure cancel it. `bounce()` is ignored during a journey, including pauses.
- State exposes `moving`, `x`, `y`, `targetX`, and `targetY`. Current coordinates are the resting center along the path, excluding lift/breathing. Notifications cover commands and hop boundaries, not each frame; `getState()` returns the live path position.
- The preview's canvas host is a native button. Click/tap any point to move there. All four arrow keys move in their corresponding directions; Enter/Space bounce in place. Pointer input maps both coordinates into host CSS pixels. Input wiring belongs to the preview and is removed during HMR/disposal. No autonomous wandering or bouncing yet.
- Pointer attention is implemented: `lumi.lookAt(x, y)` supplies finite host-local CSS-pixel coordinates; `lumi.clearAttention()` eases back to neutral. The core bounds gaze to 7/5 local pixels, adds a nearby foot-anchored lean, and smooths both using elapsed time. Attention is attenuated to 25% during bounces/hops. Reduced motion updates eyes immediately with no lean. State includes `attentionX`/`attentionY`; animation offsets are internal.
- The preview tracks primary pointer enter/move/down, clearing on exit, cancellation, touch release, window blur, or document hiding. All input handlers are removed on disposal. Core attention state resets on destruction and rendering failure.
- The neutral render frame now includes clockwise `rotation` in radians. The core computes rotation and pivot compensation; the Pixi adapter only applies `character.rotation`. Other future adapters must apply this field too.
- Expressions are implemented through `lumi.setExpression('neutral' | 'curious' | 'happy')`; state includes the selected `expression`. Curious widens eyes and tilts the body; happy creates smiling eye contours and a slight stretch. Core weights blend over time and compose with attention/blinks/hops. Reduced motion changes the face immediately without body tilt/stretch. The frame's `eyes` field now contains closed numeric contours, not ellipses; the renderer draws these polygons without knowing expression names.
- `apps/lumi/Playground.vue` is a draggable control card mounted separately from the canvas through Vue. Its structure follows Vantage's `resources/js/pages/Overworld/Index.vue`: shared Card/Header/Title/Content, header drag handle, shared `createDraggable`, parent bounds. Sections use shared Caption above three-column grids of text-only `Button size="sm"` controls, with wrapping rows. Groups cover expressions, all movement directions/centering/bounce, and attention. No icons. The panel scrolls on small screens, stays within bounds, and supports header arrow-key repositioning.
- Each playground section uses the shared Collapsible components with its Caption as the trigger. The user removed the Show/Hide labels: keep the headers caption-only and do not restore those labels. Sections expand independently and default open. Their boolean states persist in localStorage under `lumi.playground.sections`; unavailable storage or invalid saved data leaves the controls usable. Existing panel resize handling keeps it within bounds as sections change height.
- `index.ts` and `types.ts` have no PixiJS/Three.js imports. Core owns geometry, particle positions, expressions, timing, and lifecycle. The backend receives plain `LumiRenderFrame` data and implements `resize`, `render`, and `destroy`.
- All PixiJS code lives in `lumi/pixi.ts`; the preview explicitly injects `loadLumiPixiRenderer` from `workspace-packages/ui-engines/lumi/pixi`. This adapter renders an antialiased contour in solid mode, with a separate particle layer for dispersed presentation. Particle GPU resources are created lazily when needed. `solidity` is currently fixed at 1 by the core; no public morphing control exists yet. A future renderer can implement the same neutral contract without importing PixiJS.
- `apps/lumi/` contains the TypeScript/Vite scene plus the Vue playground, `theme.css` importing the shared UI theme, and the existing scene-specific `style.css`. Root `data-theme="vantage"` supplies shared component tokens; the scene remains controlled by its black/white palette. Vite now enables Vue and Tailwind and deduplicates Vue. Run `npm run dev` from this directory. No development server was left running.
- The two palette variables are at the top of `apps/lumi/style.css`: `--lumi-background: #000000` and `--lumi-character: #ffffff`. Vite updates synchronize these to the engine. Consumers can also assign `lumi.config.backgroundColor` and `lumi.config.characterColor`; colors must be six-digit hex strings. Eye cutouts use the background color.
- The engine uses its host document/window, responds to host resizing, caps resolution at 2x, suspends animation in hidden documents/zero-sized hosts, and renders a static pose for reduced motion. Destruction releases listeners, animation frames, particles, textures, and the renderer, including late initialization results.
- No tests were created or run.

## User constraints and authorization

- Lumi must follow the same conventions as the other UI engines.
- The user explicitly prohibited creating test files or running any tests for this working session. Preserve that constraint when continuing this work; it is not a general change to workspace testing policy. An empty `tests/` directory is intentional.
- The user approved PixiJS/Vite, solid idle rendering, renderer independence, bouncing, and targeted hopping. The initial horizontal-only movement was an unjustified narrowing of scope; after the user challenged it, they explicitly approved full two-dimensional movement with “do it.” That correction is implemented. Do not silently narrow movement or other requirements again.
- The user asked to explain each next milestone before implementing it. They approved pointer attention, then neutral/curious/happy expressions and a draggable playground card matching Vantage's editor-tools pattern. These are implemented. Morphing, additional expressions, and autonomous behaviors remain future milestones.
- The user wants Astra Max retained and is concerned about token cost and context consumption. Work in small visible milestones, keep outputs short, reuse loaded information, and avoid broad repeated documentation reads.
- The loaded agent protocol prohibits Git commands/metadata/Git-backed tools and computer-control access. Follow current controlling instructions when resuming.

## Visual direction and next milestone

The user requested a literal black background and white Lumi, with two centrally controlled, easily changeable colors. They asked about blinking and moving by bouncing.

The first milestone and the color configuration described above are implemented. The user should inspect the appearance in their browser; no visual browser inspection was performed because computer-control access is prohibited by the protocol.

Bounce in place, targeted two-dimensional hopping, pointer attention, three expressions, and the control card are implemented. Automatic personality reactions and transformations remain proposals. AI integration is unnecessary for the initial local animation behaviors.

## Dependencies

- PixiJS `8.22.0` is installed and pinned in `shared/packages/js/package.json`; the shared npm lockfile was updated. Vite `8.3.5` is pinned in the preview's devDependencies. The preview links `workspace-packages` with `file:../../shared/packages/js` and `--install-links=false`.
- The playground adds app dependencies Vue `3.5.44`, Tailwind `4.3.3`, and shared UI peer `vue-sonner 2.0.9`; build tooling adds `@vitejs/plugin-vue 6.0.10`, `@tailwindcss/vite 4.3.4`, and `vue-tsc 3.3.14`. App quality runs Vue type checking and the Vite build. No Laravel or AI service is required. Vue was patched after the install audit identified a server-renderer advisory in 3.5.40; the final app install audit reports zero vulnerabilities. Shared dependencies were not upgraded.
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

- Lumi's engine and renderer files pass provider ESLint. The complete UI-engine TypeScript check and preview Vue type check/production build pass. The playground/main files also passed a targeted ESLint API check using shared general JS rules plus Card/Caption/Button consumer rules (no tests).
- The required `composer quality:check` from `shared/` was attempted after expressions/playground. It found 289 unrelated existing lint errors in `canvas/index.ts`, `canvas/types.ts`, and `shared/types.ts`, plus two Lumi formatting findings subsequently corrected. Log: `/private/tmp/lumi-playground-shared-quality.log`. The aggregate stops before later checks. Unrelated files were not changed.
- No tests, test files, browser automation, or Git operations were used. Visual behavior still needs the user's browser review.
- Next: the user should visually review expressions and the draggable control card. Explain the next suggested milestone before implementing it. Keep work bounded and update this handoff after milestones.
