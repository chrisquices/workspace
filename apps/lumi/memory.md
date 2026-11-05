# Lumi handoff

Updated: 2026-11-04 (America/Asuncion).

## Active scope and constraints

- Workspace `/Users/christopher/Projects/workspace`; app `apps/lumi`; shared engine `shared/packages/js/ui-engines/src/lumi`.
- Lumi remains an experiment, not a proven POC or MVP. Polished Astra artwork does not establish engine quality. Prioritize fluid particles, liveliness, and reusable interaction foundations.
- **No test files or running tests for this session.** Lint, type checking, builds, production asset validation, and offline visual renders are allowed. No Git commands/metadata/Git-backed tools or computer/browser control. No dev server left running.
- Explain each milestone before implementing. Latest approved work: preserve the void and add companion mode with optional ground, floating, and coordinate targets. Implemented below. No HTML registration, extension packaging, vision, or autonomous behavior is authorized in this slice.
- Live AI/API-key integration remains deferred until the POC is convincing. Terra High is the manual authoring baseline; Astra Max is a quality reference but too expensive/slow. Do not suggest API wiring as the next milestone.
- Preserve the user's vision in `readme.md`; do not rewrite it. Maintain this handoff, `todo.md`, the authoring contract, and saved assets when contracts change.
- No semantic heart/cat/Earth presets in engine code. Lumi and the user-provided Kitdy are explicitly authorized saved character assets. Behavior must be authored explicitly, never inferred from a subject or guessed eye/limb coordinates.
- Playground conventions: draggable cards, caption-only collapsibles (the user removed Show/Hide labels), localStorage expansion state, three-column grids of text-only `Button size="sm"`, no icons.

## Product direction discussed

Lumi represents an intelligent assistant through a living visual presence. She can transform or remain visible beside independent content. The user now sees an in-website companion as useful: a Drive-like workspace with files, RAG, agents, artifacts, and website creation. Lumi is the visual representative of orchestration; backend agent/file orchestration is outside this engine.

Three intended hosts share one engine: a dedicated void with full enabled capabilities; a website companion with optional host context; and a future Chrome overlay. The extension must not register or inspect website elements: it receives viewport coordinates, with possible vision input later. Extension packaging and vision are not implemented or authorized now. Three.js was discussed for actual spheres, depth, and camera angles; it is not installed or approved. Existing geometry, transforms, and particles remain 2D. A renderer swap alone cannot supply back-side geometry. Web technology does not require eventual browser-only hosting.

Longer-term distinction: immediate reuse of prepared characters/abilities versus slower scene/asset authoring for explainers and video production. Proposed subsequent foundations: optional app targets, named actions and interruption rules, per-object hit testing/events, and dialogue. Humanoid rigs and 3D are deferred; base Lumi is the current companion focus. The giant muscular pointing arm/window-climbing examples require explicitly authored parts and abilities; current Kitdy has no arms or rig.

## Latest milestone: void and companion modes

- Reactive scene `config.mode`: `void` (default) or `companion`. `config.ground` is a separate boolean, default false, effective only in companion. The playground sets ground true initially, inactive while in its default void.
- Void retains its opaque palette, free two-dimensional hopping, canvas keyboard/pointer input, morphs, and character controls. Companion uses a transparent canvas above a mock workspace; page clicks and scrolling pass through. No HTML target registry, document scanning, or vision.
- `LumiSceneState` exposes mode/ground. Each object's `LumiState` additionally exposes mode, effective ground, and `locomotion` (`free`, `grounded`, `floating`, `landing`). Existing moving/target coordinates include flights. Notifications still occur at command/boundary changes, not every frame.
- New object API: `floatTo(x,y)` and `land()`. Coordinates are host-local CSS pixels for the resting center, clamped to fit; paths use viewport proportions on resize. Both require companion mode and the existing authored move capability. No character JSON schema changes or invented anatomy.
- `moveTo` is unchanged in void. In companion, it hops horizontally while grounded (ignores y) and floats while airborne. `bounce` requires grounded companion state. `floatTo` can retarget flights or leave a hop at its visible height. Travel uses smooth interpolation; idle floating adds a small vertical bob. No ghost geometry or autonomous wandering.
- The floor is the host's bottom edge; grounded baselines follow viewport/shape size. Land descends to that floor at the current x. Turning ground off cancels movement and leaves the object floating. Turning it back on makes landing available without forcing airborne objects down.
- Entering companion with ground on places objects on the floor; without it they float. Switching modes cancels journeys and attention, preserves definitions/expressions, and restores saved void positions when returning (clamped if the viewport/shape changed). Objects added in companion have no earlier void position to restore.
- Flights pause while hidden or zero-sized; too-small nonzero viewports cancel movement under existing fit rules. Reduced motion skips floating travel and bobbing; enabling it during a flight completes the destination. Void reduced-motion behavior remains unchanged.
- Renderer-neutral scene frames now include `backgroundAlpha`. Pixi initializes an alpha-capable canvas, paints opaque void frames or transparent companion frames. Character cutouts remain transparent within their objects.
- Scene card > Environment: Void, Companion, Ground on/off. Character card > Companion: percent coordinates, Float to point, Look at point (if allowed), Return to ground, Ground left/right, Bounce. Existing three-column text-only small buttons, captions, localStorage accordions, and draggable wrappers remain.
- `CompanionDemo.vue` supplies a scrollable mock workspace with temporary folder controls to review click-through. It mounts below the canvas, independent of engine geometry. The active character's coordinate marker is a pointer-transparent overlay. Actual Chrome installation is a separate future task.

## Independent scene objects

`createLumi({element, config})` now creates a **scene**, not a single character. Its public API intentionally changed; the app and authoring docs were migrated. Character/shape JSON formats did not change and both assets still validate.

Scene API:

- `config`, `getState()`, `subscribe(listener)`.
- `addObject({id, definition, x, y, layer?})` -> object handle or null if unavailable/capacity reached.
- `getObject(id)` -> handle or null; `removeObject(id)` -> boolean; `destroy()`.
- `definition` accepts existing character v1 or shape v1/v2 payloads. Addition validates and fits everything before touching the live collection; creates the base drawing immediately and starts any standalone authored timeline. Applying to an existing object still performs its particle morph first.
- IDs start with a letter and contain 1–64 letters/digits/underscores/hyphens. Instance IDs differ from character asset IDs, so duplicate characters remain independent.
- Positions are host-local CSS pixels; layers are safe integers, default zero. Lower layers draw first; equal layers preserve insertion order. `maxObjects` is construction-only, defaults to 8, and is a positive safe integer. No silently reduced detail/size to admit more objects.

Every `LumiObjectEngine` has `id`, `getState`, `subscribe`, `bounce`, `moveTo`, `floatTo`, `land`, `lookAt`, `clearAttention`, `setExpression`, `blink`, `applyShape`, `resetShape`, `replayAnimation`, `pauseAnimation`, `resumeAnimation`, and `setLayer`. Remove objects through their scene. Old handles reject mutations after removal.

`LumiState` is per-object and now includes `id`, derived character `label` (or Shape), `layer`, and conservative rendered `bounds` in scene pixels, including dispersed particles. Existing state reports expression/abilities, movement, playback, shape/size/particle count, fit, and viewport dimensions. Bounds include current object transform; x/y remain the resting center excluding bounce lift. Snapshots defensively copy metadata/collections.

`LumiSceneState` reports status, viewport, hidden/reduced-motion state, palette, animation status, object limit, and object states in drawing order. Notifications occur on meaningful object/scene changes, not every rendered frame. `getState()` returns live coordinates/bounds when queried.

### Ownership and rendering

- `index.ts`: scene factory, one owned canvas, one renderer, one requestAnimationFrame loop, shared resize/visibility/motion-preference listeners, reactive palette, object collection/order, and teardown.
- `object.ts`: renderer/DOM-independent per-instance simulation extracted from the former factory. `getLumiObjectRuntime` is an internal construction helper with shared environment/clock callbacks. Objects own expressions, motion, morphs, timeline playback, and particles. They do not create canvases, listeners, or frame loops.
- `pixi.ts`: one GPU renderer and one display container per object. Every object composites its ordered paths on a private transparent Canvas2D surface, including legacy body eye holes. Cutouts erase only that object's paint and reveal objects beneath it. Objects have separate lazy particle resources. Layer changes reorder containers.
- Renderer contract: `resize`, `render(LumiSceneFrame)`, `removeObject(id)`, `destroy`. Scene frame contains shared background color/alpha and ordered `{id, frame}` entries. Object frames remain plain data. Removing an object releases GPU resources immediately, including while hidden. Late renderer initialization after destruction is released.
- Hidden/zero-sized hosts pause the shared clock. Reduced motion completes poses/morphs and cancels journeys consistently. Each object retains original size/fit behavior. One object's commands do not reset another.

### Playground

- `main.ts`: creates the scene, initially adds Lumi and Kitdy side by side, routes canvas click/arrow/bounce/pointer attention to the selected instance, and synchronizes the two CSS palette globals. Companion disables canvas input so the underlying app stays usable. Initial population waits for ready, visible, nonzero viewport; hidden-tab creation no longer consumes initialization early.
- `Playground.vue`: Scene card adds characters or arbitrary JSON content, lists instances, tracks canvas target and active panel, and coordinates removal/layers. Scene JSON creation is distinct from object JSON transformation.
- `CharacterCard.vue`: one card per live object. Header follows the character name; duplicate names get stable creation-order numbering while duplicates exist. Each card exposes only its object's capabilities, local JSON Apply/Restore, drawing-order controls, and explicit Remove object. Clicking/focusing a card selects its canvas target. Moving the card moves only the panel.
- `DraggableCard.vue`: reusable shared Card/createDraggable wrapper, header pointer/keyboard dragging, bounds/resize cleanup, active-panel stacking. `sections.ts`: per-panel localStorage. The first object inherits the old `lumi.playground.sections` settings if it has no saved per-object settings.
- Keep the Playground wrapper as a real full-size box (`pointer-events-none absolute inset-0`). Do not use `display: contents`: cards use `bounds: 'parent'`, which measures their immediate parent's bounding rectangle. A boxless parent clamped dragging to a zero-sized area; this was fixed after user feedback.
- New object sections default compact (Object and Expressions open); existing saved preferences win. Headers remain caption-only. Scene/object cards have unique error/status IDs.
- Instances and panel positions are not persisted; accordion state is. Direct canvas object picking, anchors, collisions, event reactions, and dialogue are not implemented.

## Existing character and geometry foundation

`apps/lumi/characters/*.json` uses `lumi-character/1`: `id`, `label`, `model` (complete `lumi-shape/2`), `expressions`, and explicit `abilities`. `characters.ts` discovers JSON eagerly with Vite. Asset IDs are unique; any number up to scene capacity can instantiate an asset.

- `lumi.json`: dango body and two eyes; Curious and Happy. `null` is the base pose; no named Neutral expression. Move/bounce, automatic/manual blink, attention, and breathing are explicitly declared.
- `kitdy.json`: preserved Astra-generated drawing, 12 parts; Happy, Angry, Confused. Its curious-looking original face is its base. Move/bounce only; no blink, attention, or idle inferred. IDs: catEars, longHair, outfit, fluffyCollar, face, partedBangs, hairAccents, shiningEyes, faceDetails, earBow, earStar, neckBow.
- `character.ts` compiles and validates the base and every expression before use. Expression overrides target known parts, preserve IDs/parenting/pivots/path count/paint order, and may replace geometry/transforms. Corresponding contours are resampled once; runtime blends in place and can retarget mid-expression. Authored contour winding/start correspondence matters.
- Capability references identify rendered parts directly, not implicitly descendants. Engine APIs enforce allowed capabilities as well as hiding unsupported buttons.
- Restore returns the active character to its base. Cancelling a morph restores its source character's scale. Restoring an unassigned standalone shape returns to Lumi in the playground.

`lumi-shape/2` supports ordered body/cutout paths, parts with optional earlier parents/pivots/transforms, an optional transform timeline, explicit size, and particle transition parameters. All authoring details are in the self-contained `shape-authoring.md`; do not load it for routine engine work unless needed.

- Absolute 0..100 coordinates/control points, <=3 decimals, closed non-self-intersecting M/L/C/Z paths. One M first, 2–62 drawing commands, Z last.
- 16 parts, 64 paths, 4096 total flattened vertices (2048/path), 128 total animation keyframes. Cutouts erase earlier foreground within the same object; later body paint refills.
- Transforms x/y +/-100, rotation +/-360, scales .01..4; scale and rotation around pivot followed by translation and ancestors.
- Timelines 100..30000ms, 1..20 iterations, total <=120000ms; unique tracks, 2..32 frames/track, endpoints 0/1. First pose matches static; repeated clips end at start. Playback begins after morph (or immediately on new object creation), holds final, supports replay/pause/resume.
- Transition 200..5000ms, linear/smoothstep, dispersion 0...5, dissolveEnd .1...4, assembleEnd .6...9.
- Size defaults to original-Lumi base, never inferred from subject/detail. Small .5/base 1/large 2; base frame 144 units, particles 1750/7000/28000. Capture viewport scale at Add/Apply, retain on resize. Reject insufficient room before mutation; later shrink pauses rather than silently resizing. Hops need extra headroom.
- Legacy shape v1 remains supported. Shape v2 JSON max131072 characters; v1 max32768; character max524288. No live provider and no arbitrary executable scripts.

`geometry.ts`: contour validation, cubic flattening, triangulation, spatial particle matching. `scene.ts`: **shape compiler**, not the new scene owner; hierarchical transforms, timelines/bounds, final-foreground particle sampling. `motion.ts`: typed-array persistent particle velocity, analytical damped springs, two shared flowing currents, fixed120Hz simulation timeline, display interpolation, viewport damping, and smooth quintic final settling. No per-frame particle allocation or quadratic neighbor search.

Movement is two-dimensional hopping, including downward/diagonal travel. Target is the resting center; bounce lift overlays it. Hops <=120 scaled pixels with .24-second pauses; retarget after current hop. Bounce takes1.3s with anticipation/stretch/parabola/landing/settle. Preserve fit, visibility, reduced-motion, gaze, and expression composition when changing it.

## Files, dependencies, and guidance

Standalone Vue/Vite/TypeScript, not Laravel/Inertia. Existing dependencies only: PixiJS8.22.0, Vite8.3.5, Vue3.5.44, Tailwind4.3.3, vue-sonner2.0.9, @vitejs/plugin-vue6.0.10, vue-tsc3.3.14, @tailwindcss/vite4.3.4. Shared workspace package is file-linked. No dependency added for scenes.

Colors remain `--lumi-background: #000000` and `--lumi-character: #ffffff` in `style.css`; reactive scene palette updates all objects. UI uses the shared Vantage theme; do not replace with custom app UI primitives.

Read/reuse applicable guidance:
- Root AGENTS -> `shared/skills/load-agent-protocol/SKILL.md`, its full protocol reference, and `shared/docs/laravel-boost-guidelines.md`.
- `shared/skills/using-the-workspace/SKILL.md`, setup reference, `shared/packages/README.md`.
- UI engine provider `MORE_RULES.md` and individual lint rules; Tailwind skill and Card/Caption/Button/Collapsible/Textarea consumer rules for UI.
- No applicable descendant AGENTS or `.ai/rules` were found. No subagents unless explicitly authorized.

Engine factory conventions: `index.ts`, types in `types.ts`, one `{element, config}` argument, functions/instance-local state, no classes/framework/Pixi in core. Required regions Configuration, Init, Event Listeners, State, Reactive Configuration, Error Handling; domain regions then Destroy last. Configuration validation before mutation. `init()` once before a flat returned handle. Shared notifier/callback isolation/error reporter; kebab-case error IDs, no stored error payload. Factory-like `createX` names trigger structural rules; pure/internal helpers use suitable names such as `getX`.

## Validation and next work

- Scoped Lumi provider lint and complete UI-engine TypeScript checks pass.
- App Vue type check, character compiler validation, Vite production build, shared general JS lint, and selected UI consumer rules pass.
- Required `composer quality:check` from `shared/` still stops at **289 unrelated existing lint errors** in canvas/index.ts, canvas/types.ts, and shared/types.ts. No Lumi findings. Latest log `/private/tmp/lumi-companion-shared-quality.log`. Unrelated files were not changed.
- Offline visual preview `/private/tmp/lumi-scene-preview.png` renders actual per-object runtime frames: base poses, independent expressions, simultaneous move/bounce, an isolated morph, and final poses. Sources `/private/tmp/lumi-scene-frames.json` and `/private/tmp/lumi-scene-preview.swift`. CoreGraphics preview is not browser/Pixi interaction verification.
- No tests, Git, browser automation, API calls, new dependencies, or running server.
- Offline companion render `/private/tmp/lumi-companion-preview.png` uses actual object runtime frames: void, grounded, hovering, landing, restored void. It does not verify browser/Pixi compositing or click-through.
- User should review Scene > Environment and per-character Companion controls in the browser, especially click-through/scrolling, dragging, switching modes, resize, and ground on/off. Material quality/performance also still need user review.
- Optional app-element adapters, automatic behaviors, extension packaging, vision, native host, 3D, and agent/file integration are future work. Explain before coding.
