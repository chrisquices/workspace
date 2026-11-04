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

Architectural requirement: Lumi can remain visible beside independently generated content, such as a full-screen Earth globe, with dialogue bubbles anchored to the companion. Transforming Lumi and displaying a separate object are distinct actions. Scope future behaviors and input to individual objects. Multi-object presentation, full-screen layout, and dialogue are future work, not implemented capabilities.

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
