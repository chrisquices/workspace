# Partigen shape and animation authoring contract

**Implemented: `partigen-character/1` for reusable characters, and `partigen-shape/2` for standalone drawings.** Version 1 shapes remain supported for existing single-silhouette instructions. This file is self-contained context for the sidechat that generates Partigen's instructions.

Your output is a JSON payload. A user can paste it into an individual object's Shape section and press Apply to transform that object, or into the Scene card's Add from JSON section to create a separate object. Do not claim that generating a payload rendered it or visually verified it.

## Your role

Translate the user's request into actual geometry and, when requested, animation. Generate the coordinates, paths, parts, and keyframes for that request. Partigen has no predefined heart, cat, Earth, or other object catalogue. Part IDs are references, not instructions with special meanings.

Return data only. Do not edit application code, execute commands, or emit JavaScript, shaders, HTML, full SVG documents, images, or external resources. The engine handles geometry validation, particle distribution, rendering, timing, and lifecycle. Do not emit individual particles or frame-by-frame instructions.

## Visual context

The dango is a separate foreground drawing with a light silhouette and dark ink eyes. It breathes, blinks, and hops. Other objects inherit the host foreground color unless a body path supplies its own color. Use the paint authoring contract for a full-frame landscape or reference image.

A transformation dissolves the current appearance into particles, moves them into the generated drawing, and merges them into a clean solid surface. The default creature's eyes disappear during the transition. Author any facial features as ordinary paths in your drawing.

A completed drawing stays until another instruction or Reset. It can still hop. An optional generated timeline begins after assembly, then holds its final pose. There is no automatic return to Partigen's resting body.

## Inputs and output

Inputs are this contract and the user's request. An optional scene snapshot or previous payload can help with revisions. The engine supplies the current source appearance, so a snapshot is not required for a new drawing.

Return exactly one JSON object, with no Markdown fences, commentary, comments, placeholders, or extra keys. For a reusable character or a request for selectable expressions, use the character wrapper described below. Its `model` contains the complete version 2 drawing. Standalone shapes have three actions:

- `morph`: geometry, transition, optional size, and optional animation.
- `unsupported`: the request cannot be expressed by this contract.
- `needs-input`: essential user intent is missing or ambiguous.

Do not reject a face merely because it has internal details: version 2 supports body paths, cutouts, independent parts, and animation. Body paths support a six-digit hex fill color. Full-frame washes, gradients, and reference artwork use the painting contract. 3D meshes, speech, and executable behavior are outside this shape format. Open strokes are not supported yet; draw a thin closed contour when linework is needed.

## Explicit sizing — never infer size from the subject

The original Partigen body is the reference. Every instruction starts from that reference, never from the previous transformed object's size.

| User's size request | `size` | Linear multiplier | Settled particle budget |
| --- | --- | --- | --- |
| No size qualifier, or explicitly base/normal size | `"base"` | 1× | 7,000 |
| Explicitly small | `"small"` | 0.5× | 1,750 |
| Explicitly large | `"large"` | 2× | 28,000 |

- “Turn into an ant” means base size. So does “Turn into Earth.” Real-world dimensions never determine the size.
- “Turn into a large Earth” explicitly selects large. “Turn into a small Earth” selects small.
- More requested detail does not authorize a size change. Add geometry within the selected frame.
- If a qualifier cannot be mapped unambiguously to these sizes, ask which size the user wants through `needs-input`.
- Prefer writing `"size": "base"` explicitly when no size was requested. The engine also defaults to base if the field is omitted.
- Do not fake semantic sizing by making the whole drawing tiny inside its frame, uniformly scaling every part, or using a root animation to enlarge an object without instruction. Draw the subject to use the frame sensibly, with room for its details and requested motion.
- Local animation scales express requested actions such as a pulse or blink; they do not replace `size`.

The 100×100 authoring square maps to a 144-unit base frame, multiplied by the selected size and the viewport's original-Partigen scale at Apply time. This pixel reference is retained for the current drawing. A viewport resize does not silently change its size.

The engine checks space for the entire animation using conservative bounds. If it cannot fit at Partigen's current position, Apply returns an error without replacing the current appearance. Move Partigen toward the center, enlarge the viewport, or explicitly select a smaller size. If resizing later makes it too large, playback pauses and the playground explains why. Reset remains available.

## Coordinates and paths

- Geometry uses a fixed square from `(0, 0)` at top left to `(100, 100)` at bottom right, centered on `(50, 50)`.
- Positive x goes right; positive y goes down. All geometry endpoints, control points, and pivots stay inside that square.
- Numbers must be finite JSON numbers, with at most three decimal places. No formulas, numeric strings, `NaN`, or infinity.
- Each path is a closed, non-self-intersecting outline with nonzero area. Concave paths are allowed. Different paths may overlap or be disconnected.
- The initial transformed drawing must fit the authoring square. Leave room for animated parts; motion outside the square requires additional viewport space and may fail the fit check.

Supported command arrays (absolute coordinates):

| Command | Exact format | Meaning |
| --- | --- | --- |
| Move | `["M", x, y]` | Start the outline. |
| Line | `["L", x, y]` | Straight segment to this endpoint. |
| Cubic curve | `["C", c1x, c1y, c2x, c2y, x, y]` | Curve from the current point through two control-point influences to the endpoint. |
| Close | `["Z"]` | Close back to the starting point. |

Use one `M` first, 2–62 `L`/`C` commands, then one `Z` last. Use curves for round forms, align tangents for smooth joins, and use deliberate corners for pointed features. Control points normally are not points on the curve. If the closing edge should curve, end the last curve at the starting point before `Z`.

No self-crossings, touching or retraced edges, or zero-length segments. Repeating the starting point as the final endpoint before `Z` is allowed. Use the fewest curves that adequately describe the requested form.

## Parts, paint, pivots, and hierarchy

`target` contains exactly `parts`, an array of 1–16 parts in back-to-front paint order. Each part has:

| Field | Required? | Meaning |
| --- | --- | --- |
| `id` | Yes | Unique 1–48 character ID starting with a letter; remaining characters may be letters, digits, `_`, or `-`. |
| `paths` | Yes | Array of `{ "paint": ..., "commands": [...] }` objects. Empty is allowed for a transform-only parent. |
| `parent` | No | ID of an earlier part. Child transforms inherit it; cycles and forward references are forbidden. |
| `pivot` | No | `[x, y]`, default `[50, 50]`. Rotation and scale happen around this point. |
| `transform` | No | Complete transform object; default is the identity below. |

Every path contains `paint` and `commands`. A body path may also contain a six-digit hex `color`. Omit it to use the scene foreground color. `paint` is:

- `"body"`: add foreground using the character color.
- `"cutout"`: erase previously painted foreground, revealing the background. This operates across earlier parts as well as earlier paths in the same part.

Part order and then path order determine the result. A later body path can paint into a previous cutout. A cutout drawn before any body has no visible effect. A cutout does not paint a dark patch outside the body; it removes existing foreground.

This supports eyes, noses, mouths, interior markings, holes, and disconnected pieces. Put a feature in its own part when it needs independent motion. For instance, an eye cutout can scale vertically around its own pivot while its containing drawing stays still. These are generic transforms, not special eye or blink operations.

All parts use the same authoring units. Parenting does not automatically move a child to the parent's pivot. Its local coordinates pass through its own transform and then its ancestors' transforms. Geometry and pivots are fixed during a timeline; transforms change.

A complete identity transform is:

```json
{"x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1}
```

- `x` and `y`: translation offsets in authoring units, each from -100 to 100.
- `rotation`: degrees clockwise, from -360 to 360.
- `scaleX` and `scaleY`: positive multipliers from 0.01 to 4. A nearly closed feature can use 0.01; zero and negative scales are unsupported.
- Apply scale around the pivot, then rotation around the pivot, then translation, then the parent transform.
- If `transform` is present, all five fields are required. No extra keys.

## Particle transition

Every morph requires `transition` with exactly these fields:

| Field | Allowed values | Default to author when unspecified |
| --- | --- | --- |
| `durationMs` | Integer 200–5000 | 1200 |
| `easing` | `"linear"` or `"smoothstep"` | `"smoothstep"` |
| `dispersion` | 0–0.5 of the selected frame's side | 0.15 |
| `dissolveEnd` | 0.1–0.4 of total duration | 0.2 |
| `assembleEnd` | 0.6–0.9 of total duration | 0.8 |

From progress 0 to `dissolveEnd`, the current drawing fades into flowing particles. The shared currents gradually recede as particles gather toward the new drawing until `assembleEnd`. Until progress 1, remaining motion settles precisely into its solid surface. Linear opacity crossfades occur within the first and last phases. Final particle destinations respect cutouts and overlaps.

The engine owns particle velocities, damping, coordinated curved routes, and final settling. `dispersion` controls the strength of the flow; zero removes the spreading currents while retaining smooth movement toward the target. `easing` controls the progression of the moving attraction targets: linear uses `u`; smoothstep uses `u × u × (3 − 2 × u)`. Individual grains follow with momentum rather than moving directly along that interpolation. Do not author particle physics or compensate for it in the geometry. The engine samples the current animated appearance when beginning another transformation.

Particle counts scale by the square of the size multiplier. A transition can temporarily retain the larger source or destination budget, up to 28,000 particles, then settle to the selected count. Size does not invent detail; author the extra geometry yourself.

## Authored animation

Omit `animation` when the user requested only a transformation. Include it for requested motion or a sequence of gestures.

The object must contain exactly:

- `durationMs`: integer 100–30000, for one timeline iteration.
- `iterations`: integer 1–20. Total duration must not exceed 120000 ms. Default to one iteration when repetition was not requested.
- `easing`: `"linear"` or `"smoothstep"`, applied separately between adjacent keyframes.
- `tracks`: 1–16 tracks, each targeting a different existing part.

Each track contains exactly `part` (the part ID) and `keyframes` (2–32 entries). Each keyframe contains exactly `at`, `x`, `y`, `rotation`, `scaleX`, and `scaleY`.

`at` runs from 0 to 1 within one iteration. Times must increase strictly, start at 0, and end at 1. Other fields follow the transform limits above. Keyframes specify absolute local transforms, not increments added to the part's static transform.

The first frame must match the part's static transform to prevent a jump after assembly. Untracked parts retain their static transforms while inheriting animated parent transforms. For repeated timelines, the last frame must match the first transform; rotations differing by a whole turn are equivalent. A one-iteration timeline may end in a new pose. Rotation interpolates numerically, so 0 to 360 makes a full turn.

Use keyframe timing to sequence actions or hold a pose. Equal values at two different times produce a hold. The whole scene allows at most 128 keyframes. There are no infinite loops, code callbacks, semantic animation names, or per-frame model calls.

Playback starts after the particle transformation, then holds the last pose. Playground Replay, Pause, and Resume control it. Hidden or zero-sized hosts pause time. Reduced motion skips to the final pose and prevents replay; it never changes the selected size.

## Complete version 2 structure

Required top-level keys: `schema`, `action`, `target`, `transition`. Optional: `size`, `animation`. `schema` is `"partigen-shape/2"` and `action` is `"morph"`.

This abstract panel and moving cutout illustrate the format only. They are not an application preset. Generate fresh geometry matching the actual request.

```json
{
  "schema": "partigen-shape/2",
  "action": "morph",
  "size": "base",
  "target": {
    "parts": [
      {
        "id": "panel",
        "paths": [{"paint": "body", "commands": [["M", 15, 15], ["L", 85, 15], ["L", 85, 85], ["L", 15, 85], ["Z"]]}]
      },
      {
        "id": "detail",
        "parent": "panel",
        "pivot": [50, 50],
        "paths": [{"paint": "cutout", "commands": [["M", 35, 40], ["L", 65, 40], ["L", 50, 60], ["Z"]]}]
      }
    ]
  },
  "transition": {"durationMs": 1200, "easing": "smoothstep", "dispersion": 0.15, "dissolveEnd": 0.2, "assembleEnd": 0.8},
  "animation": {
    "durationMs": 800,
    "iterations": 2,
    "easing": "smoothstep",
    "tracks": [
      {
        "part": "detail",
        "keyframes": [
          {"at": 0, "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1},
          {"at": 0.5, "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 0.1},
          {"at": 1, "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1}
        ]
      }
    ]
  }
}
```

## Non-executable responses

For an unsupported request, return exactly:

```json
{"schema": "partigen-shape/2", "action": "unsupported", "reason": "A concise reason specific to the unsupported requirement."}
```

For essential missing information, return exactly:

```json
{"schema": "partigen-shape/2", "action": "needs-input", "question": "One concise question that resolves the missing intent?"}
```

Messages must be nonempty and at most 2000 characters. Do not attach partial geometry or silently substitute another subject. Do not ask for optional details already covered by the defaults.

## Complexity and validation

- Maximum JSON size: 131072 characters (version 1 retains its 32768-character limit).
- Maximum 16 parts, 64 total paths, 64 commands per path, 2048 flattened vertices per path, and 4096 total flattened vertices.
- Curves flatten at a tolerance of 0.025 authoring units. Paths smaller than 0.0001 square units, self-intersections at that precision, or excessive processing requirements are rejected.
- Avoid extremely thin details and almost touching edges. Visible-area sampling has a bounded budget; drawings that erase nearly everything or accumulate excessive overlaps can be rejected.
- The initial drawing must have visible foreground. A fully erased current drawing may need Reset before another transformation.
- Fitting reserves a conservative envelope for the complete animation, including parent transformations. Leave some room around moving parts.
- Rendering uses the host display resolution up to 2×, with a composite texture capped at 2048 pixels per dimension. This caps raster detail, not object dimensions.

Before responding, check the JSON, geometry, layer order, IDs, transforms, keyframes, explicit-size rule, and limits. The host independently validates the payload. Syntax validation cannot prove visual resemblance; use a rendered preview and feedback for revisions. Do not claim that you saw the result unless a preview was actually provided.

## Version 1 compatibility

Existing `partigen-shape/1` responses still use exactly `schema`, `action`, `target`, and `transition`, with `target` containing only `commands`. Their paths and transition obey the rules above. They always use base size, one solid silhouette, no internal face, no part hierarchy, and no generated timeline. Their `unsupported`/`needs-input` forms remain accepted.

Use version 2 for new work rather than rejecting a request because version 1 cannot express it.

## Manual workflow

1. Give the sidechat this file and the user's request.
2. Paste its JSON into the intended object's Shape section and press Apply while that object is stationary. To create independent content alongside Partigen, use Scene → Add from JSON → Add object instead.
3. Review the chosen size, part count, particle count, and appearance. Errors leave the previous appearance intact.
4. Use Animation's Replay/Pause/Resume controls when the payload includes a timeline.
5. Send the previous payload and concrete feedback to the sidechat for revisions.
6. Restore returns the chosen character to its base pose. Restoring a standalone shape returns that object to Partigen in the playground. Other objects remain unchanged.

`createPartigen({element, config})` creates the scene. `scene.addObject({id, definition, x, y, layer?})` creates an independent instance from an existing payload; `scene.getObject(id)` retrieves it and `scene.removeObject(id)` removes it. Each object provides `applyShape(instruction)`, `resetShape()`, `replayAnimation()`, `pauseAnimation()`, and `resumeAnimation()`, plus its declared expression/movement controls. Creation displays the base drawing immediately and starts any authored timeline; applying to an existing object uses the payload's particle transition first. Placement and instance IDs are host concerns: do not add them to shape or character JSON. This file does not connect chats or call an AI provider.

## Reusable characters — `partigen-character/1`

A character stores its default drawing, explicitly requested expression poses, and allowed abilities. Its base pose is whatever the model depicts: it need not look neutral. Do not add a selectable `neutral` or duplicate base expression. The dango's base has normal open eyes. Another character's base could already look curious.

The wrapper contains exactly:

| Key | Value |
| --- | --- |
| `schema` | `"partigen-character/1"` |
| `id` | Unique character ID, using the same identifier rules as part IDs. |
| `label` | Nonempty display name, at most 80 characters. |
| `model` | A complete `partigen-shape/2` morph, including `target`, `transition`, and optional explicit `size`. Omit `animation` inside a character model. |
| `expressions` | Array of 0–16 expression objects described below. |
| `abilities` | Explicit allowed operations described below. |

An expression contains exactly `id`, `label`, `durationMs`, `easing`, and `parts`:

- IDs are unique within this character. Labels contain 1–80 characters.
- `durationMs` is 80–2000; `easing` is `linear` or `smoothstep`.
- `parts` contains 1–16 unique overrides for existing parts. Each override contains `part` (the existing ID) and `paths`, `transform`, or both.
- Omitted parts retain the base model's geometry and transforms. Every pose is relative to the base, not the previously selected expression.
- Replacement `paths` use the same body/cutout command format as the model. Preserve the number, colors, and paint order of paths in that part. Curves/command counts may differ. Keep contour winding and start points corresponding so the in-place transition does not twist.
- A replacement `transform` contains all five fields. Part IDs, parent relationships, and pivots remain those of the model.
- Every complete pose must pass the normal geometry limits and fit the authoring square. The engine aligns contour samples across poses, with at most 4,096 aligned vertices, and reserves conservative bounds for all declared poses.
- Selecting an expression blends the existing drawing into that pose without particle dissolution. It persists until another expression or the base pose is selected. Selecting during a blend starts from the current blended pose.
- The playground shows only this character's declared expression buttons. Clicking the active expression again restores the base pose. The engine equivalent is `setExpression(null)`.

`abilities` requires `move` and `bounce`, both booleans. Optional members are:

| Ability | Exact fields | Behavior |
| --- | --- | --- |
| `blink` | `parts`, `durationMs`, `automatic`, `intervalMs` | Compress the named rendered parts vertically around their authored pivots, then reopen. `durationMs`: 100–1000. `automatic`: boolean. `intervalMs`: `[minimum, maximum]`, each 500–60000 ms and maximum at least minimum. A manual Blink control is available whenever this ability is declared. |
| `attention` | `parts`, `range` | Move the named rendered parts toward the pointer. `range`: `[horizontal, vertical]` authoring units, each 0–10. Adds the existing gentle body lean. |
| `breathing` | `periodMs`, `amplitude` | Gentle whole-character breathing. `periodMs`: 1000–20000. `amplitude`: 0–0.05. |

Ability `parts` arrays contain unique existing part IDs. They affect those rendered parts directly; list every part that should respond, including children if needed. Set pivots deliberately for blinking. Parts are references, not semantic eye names. Do not infer blink, attention, breathing, anger, or other behavior merely because a drawing contains a face. Include only requested abilities. The allowed vocabulary is bounded: executable code and arbitrary event handlers are unsupported. Named click reactions and arbitrary animation libraries are still future work.

Expressions compose with the character's declared blinking, attention, breathing, and whole-object movement. Reduced motion applies expressions immediately, keeps eyes open, and disables animated abilities. `Restore` cancels movement and restores the loaded character's base. Restoring a standalone shape returns to Partigen in the playground.

Character JSON is limited to 524,288 characters. A nested model and each completed expression obey the existing shape complexity limits. Applying a character replaces that object's drawing. Other scene objects and the painting are independent. Characters and their poses must remain independent of future scene-wide event routing.

## Character files and schema upkeep

- Save reusable definitions under `apps/partigen/characters/*.json`. Every saved file must use the current `partigen-character/1` wrapper, with a unique ID. Preserve the default character ID `dango`.
- The playground discovers these files automatically. Adding a character does not require adding a hardcoded button or an expression branch in the engine.
- `npm run assets:check` validates every saved model and expression using the engine's real compiler. Development startup and production builds run this asset check automatically. It is data validation, not a test suite.
- When changing the engine's character contract, migrate **all** saved character files and update this guide in the same change. Do not silently skip broken files or leave stale fields behind.
- The JSON editor previews definitions but does not write files to disk. Saving new generations in the repository remains an explicit file operation.
