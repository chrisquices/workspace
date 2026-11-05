# Lumi TODO

## Priority: establish the proof of concept

Lumi is not yet a proven proof of concept or an MVP. Polished model-generated artwork does not establish engine quality. API integration is deferred until the foundations are convincing; use Terra High for manual authoring and simple geometry to assess engine behavior.

## Current milestone: particle motion and material feel

- [x] Implement persistent velocity, damped attraction, and shared flowing currents in place of source/scatter/destination interpolation.
- [x] Add smooth final settling into the exact target drawing.
- [x] Implement a fixed simulation timeline, display interpolation, and viewport boundary damping; retain visibility pauses and reduced-motion completion.
- [ ] Visually review the result in the existing playground before expanding the scope.

Pointer brushing was discussed but is not the prioritized next milestone. Editable templates and geometry-authoring helpers remain future possibilities, not approved implementation work.

## Proposed next direction: authored interaction

- [x] Add reusable character files with complete base geometry, explicitly authored expressions, and allowed abilities.
- [x] Add the default Lumi asset and preserve Kitdy's base while supplying her requested expression poses.
- [x] Make playground controls follow the selected character; base pose is implicit rather than a Neutral button.
- [x] Validate every saved character during development startup and production builds; document mandatory asset migration with schema changes.
- [ ] Review live character switching, expression blending, and ability controls in the user's playground.

- [ ] Extend the contract with explicitly requested behaviors and event bindings using developer-approved operations.
- [ ] Start with click -> model-authored blink -> resting pose, referencing generated parts without assuming their names, coordinates, or appearance.
- [ ] Keep reactions local to the existing drawing; a reaction should not require another particle transformation.

## Independent scene objects

- [x] One scene owns the canvas, renderer, clock, palette, and viewport listeners; objects own independent state.
- [x] Add/find/remove instances by stable ID; reuse character and shape definitions without changing their schemas.
- [x] Keep expressions, motion, morphs, playback, and cutouts isolated; expose object bounds and drawing layers.
- [x] Start with Lumi and Kitdy together. Give every object a draggable, named control card, numbered for duplicate characters.
- [x] Add a Scene card for spawning characters or JSON content; support per-object layer changes and removal.
- [x] Preserve caption-only accordions, per-panel localStorage, three-column text-only small buttons, and the two global colors.
- [ ] Review live canvas/card input, overlap/cutouts, simultaneous motion, and removing an animating object in the user's browser.
- [ ] Optional later slice: host-supplied app-element targets. These must never become a requirement for the void or extension host.

Lumi can now remain visible beside independent 2D content. Full-screen content layouts, a 3D globe, dialogue, rigs, direct object hit testing, and authored event/action sequencing remain future work. Canvas input currently controls the object selected through its card or Scene list.

## Companion environment

- [x] Preserve the default void, its controls, and two-color palette.
- [x] Add companion mode with a transparent, click-through canvas over a scrollable mock workspace.
- [x] Add optional viewport ground, horizontal ground hops, floating travel/hover, and return-to-ground.
- [x] Add per-character coordinate controls and a target marker; no HTML registration or page inspection.
- [x] Keep mode/ground in reactive scene configuration and locomotion in object snapshots; reuse authored movement capabilities.
- [x] Preserve independent objects, hidden/zero-size pauses, reduced-motion handling, and restore saved void positions when switching back.
- [ ] Review click-through, scrolling, mode switches, ground toggle, coordinate travel, and landing in the user's browser.
- [ ] Future: Chrome extension host using coordinates only, with optional vision later. No element registration in extension mode.

## Later: idle personality

Implement autonomous behavior in the shared Lumi engine using its existing movement, attention, and expressions. No new dependencies are needed.

- [ ] Occasionally look around with a curious expression.
- [ ] Make a small hop after being idle.
- [ ] Settle back into the neutral expression.
- [ ] Pause autonomous behavior during user interaction and resume after inactivity.
- [ ] Add an Autonomy section to the playground with Enable/Disable buttons, following the existing collapsible sections: caption-only headers, persisted expanded state, and three-column grids of text-only `size="sm"` buttons.

## Afterward

- [x] Implement generic particle transformation from `lumi-shape/1` instructions, with playground Apply/Reset controls.
- [x] User confirmed basic version 1 transformations work.
- [x] Support internal details through ordered body paths and cutouts.
- [x] Support independent parts with pivots, transforms, and optional parents.
- [x] Execute generated keyframe timelines with bounded repetition and Replay/Pause/Resume controls.
- [x] Support explicit Small/Base/Large sizing, defaulting to original Lumi's base size, with density budgets and fit feedback.
- [x] User visually reviewed version 2 static faces and detailed artwork from multiple models.
- [ ] Visually review version 2 animation, size qualifiers, and interactions; static artwork alone does not establish viability.
- [ ] Future: reusable geometry library with optional semantic retrieval; defer until the dynamic system is established.

These are proposed milestones. Explain each milestone before implementation. For this session, do not create test files or run tests; validate with applicable lint, type checks, and builds.
