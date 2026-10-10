# Photopea Local — implementation and verification record

This is a local Vue/TypeScript editor inspired by Photopea. It is **not a full-parity replica**. The original directory had no application or stack. The app uses the existing workspace UI and image engine. No shared workspace files were changed.

## Run

From `/Users/christopher/Projects/workspace/apps/photopea`:

```sh
npm run dev
```

The development server binds to `127.0.0.1:5178`. For a production build, run `npm run build`, then `npm run preview` (loopback port 4178). The built `dist/` directory is a static application; no application backend is needed. Dependencies are already installed. A clean installation uses `npm install --install-links=false --ignore-scripts` with the shared workspace package available.

Use **File → Save** / **Save as PEA** to retain editable local text, shapes, groups, masks and effects. Save as PSD produces a compatible raster-layer document. PNG/JPG/WebP exports are flattened. Files are downloaded locally; opening a file does not grant the editor permission to overwrite its original path. There is no autosave or recovery database; save before reloading.

## Implemented local workflows

| Area | Available behavior |
| --- | --- |
| Documents | Multiple documents; size/background presets; local open/place/drop/paste; placement retains the original raster, fits proportionally and centers it; unsaved-close confirmation; image size, canvas size, crop preview/commit/cancel; whole-image rotation/flips |
| Navigation | Shared image engine; pan, zoom at cursor, fit, actual size, view rotation, navigator, rulers; draggable guides, grid, basic snapping; keyboard shortcuts |
| Selection | Rectangle, ellipse, freehand and polygon lasso, contiguous/noncontiguous magic wand; add/subtract/intersect, inverse, feather, expand/contract/border, quick mask; drag/nudge outlines independently of artwork; cut/copy/paste, drag/nudge selected pixels |
| Painting | Brush, pencil, eraser, linear gradient, contiguous bucket fill; size/hardness/opacity; foreground/background colors; sample eyedropper |
| Retouching | Shared engine clone/heal, local brush blur/sharpen/smudge/dodge/burn/sponge; push/bloat/shrink/twirl liquify |
| Text and vectors | Editable plain text with local fonts, size, style, alignment and leading; rectangles, ellipses, polygons, lines, straight-segment paths; point editing; local font import |
| Layers | Reorder (drag; Shift-drop into group), groups, duplicates, visibility, locking, opacity, 17 canvas blend modes, raster masks and clipping, rasterize, merge, flatten |
| Effects | Drop shadow, outside stroke, color overlay |
| Transforms | Layer translation, scaling, rotation, horizontal skew, flips; interactive handles and numeric inputs; confirm/cancel; masks follow transforms |
| Adjustments/filters | Brightness/contrast, exposure, RGB levels, midtone curve, hue/saturation/lightness, color balance, desaturate, invert, posterize, threshold, Gaussian blur, sharpen, mosaic, emboss, edges; filter preview and last-filter repeat |
| Panels | History, Color/swatches, Navigator, Layers, read-only channel previews, Paths; collapsible sidebar, toolbar groups, one/two toolbar columns |
| History | Per-document undo/redo and Photopea-style last-state toggle; branching history; dimensions, selections, guides, layers and masks restored together |
| Files | PNG/JPG/WebP export; 8-bit RGB PSD import/export; PEA round trip; PNG via Photopea's MIT-licensed UPNG; other raster formats supported by the browser; self-contained SVG raster import |

## Known parity gaps

- **Full visual and behavioral parity remains unverified.** The user authorized companion-browser testing on 2026-10-10. Local workflows and the live Photopea New Project, Image Size, brush bar, filter menu and Liquify workspace were inspected. The companion's viewport override produced different effective layouts on the two sites, so a reliable matching-viewport pixel comparison was not obtained. Placement, icons, spacing, dialogs and several shortcuts remain approximations.
- Photopea's complete editor is distributed separately as a licensed self-hosted package. Its proprietary editor bundle was not copied. UPNG is Photopea-authored MIT source, bundled with its license; ag-psd provides MIT-licensed PSD support. Lucide icons are bundled with their license.
- Menus contain the implemented local subset. Unimplemented local Photopea commands (including advanced selection/refine-edge tools, smart objects, adjustment layers, many filters, advanced layer effects, automation, slices and artboards) are absent. This is a material scope gap, not full menu parity.
- Documents are 8-bit RGB. No ICC color management, CMYK, Lab, high-bit-depth editing, RAW decoding, PSB, AI, PDF, TIFF, video or animation editing.
- PSD preserves pixel layers, untransformed/unstyled groups, opacity, visibility, clipping and supported raster masks. Text, shapes, transforms and effects export as pixels; transformed or styled groups export as merged raster layers. PEA retains the editor's editable text and geometry. Imported text/smart objects/adjustment layers use stored previews; imported PSD effects are not recreated. Missing previews cannot be reconstructed. Unsupported blending falls back to Normal with a warning. Pass-through groups are isolated.
- Straight path segments only; no Bézier handles, path boolean operations, text on a path, paragraph boxes, advanced shaping or full Photoshop text metrics. Local fonts must be reimported after restarting.
- Open & Place creates a raster layer from the imported document's composite. It retains the original-resolution bitmap with a centered fit transform, but has no Smart Object wrapper, linked source or automatic placement-transform confirmation. PEA preserves that source bitmap and transform; PSD exports the rendered placement as pixels.
- Free Transform changes the whole layer; copy a selection to a new layer to transform only that area. Corner/edge resizing, repeated and rotated handles, outside rotation, Alt-center scaling and Shift aspect preservation are implemented. Perspective, mesh warp, Ctrl-drag skew, a persistent aspect-lock toggle and transform-center controls are absent. X/Y reference the original bounds plus translation rather than a selectable Photopea reference point.
- Curves has one midtone control, not arbitrary control points. Healing, smudge, feathering, color adjustments, stroke/glow edges and blending use the shared engine or Canvas 2D and can differ from Photopea. Brush dynamics, brush presets/ABR and pressure dynamics are absent.
- Liquify is an on-canvas tool with Push, Bloat, Shrink and Twirl. The live reference has a separate preview workspace with Reconstruct, Smoothen, Push Left, Reset and background controls that are absent here. Brush Flow, smoothing and brush blending controls are also absent. These are concrete parity gaps, not verified equivalents.
- Channels are view previews, not individually editable channels. Selection outlines are static rather than animated marching ants. Grid spacing is 50 pixels. Snapping uses nearby document edges/center, guides and grid points.
- Input limit: 128 MB; document limit: 16 megapixels and 16384 pixels per dimension; layer limit: 128. History retains up to 40 entries and evicts older entries near 256 MB of referenced bitmap data (at least two entries remain). Large documents and pixel filters run synchronously and can pause the UI.
- Browser-reserved shortcuts may take precedence. Copy/Paste menu actions use an editor clipboard; the system image clipboard is imported through the paste event. SVG and GIF open as raster/single-frame content.

Grouped-layer limitations: groups are isolated compositing containers. Ungroup preserves child geometry and child masks but removes the group’s own opacity, blend, mask and style settings; it can change the appearance of a styled group. Blur on a nonuniformly scaled group uses an approximate scalar radius. Raster operations bake visible content at document resolution; editing content outside the canvas is not lossless. Move/transform bounds ignore alpha below 8/255 when stronger artwork exists, while completely faint artwork remains movable through a fallback. These behaviors have not been established as Photopea equivalents.

## Privacy boundary

Files are read through local File/Blob APIs and stay in memory until locally downloaded. PEA accepts embedded PNG data only, and SVG input rejects scripts and external references. There are no document upload endpoints, analytics, remote font URLs, account flows, ads, subscriptions, cloud storage, sharing, AI, or other remote editing features.

Production HTML uses `connect-src 'none'`; images are restricted to same-origin/data/blob and fonts to same-origin/data/blob. The developer server permits same-origin connections for its development tooling. The runtime application does not issue fetch/XHR requests for editing or encoding. Network access is needed to install dependencies, not to edit documents.

## Verification

Run `npm run quality:check` for the workspace ESLint rules, strict Vue/TypeScript checking, Vitest tests, and the production build. Tests use a DOM environment and real Skia-backed Canvas 2D rendering; they do not control a browser.

Coverage includes actual UI creation, painting, keyboard undo/redo, saving and close cancellation; menu command dispatch; independent document views and reselect state; selected-pixel movement; crop confirmation and history; grayscale mask brushes, fills, gradients and adjustments; linked transforms, clipping, grouped compositing, rotated groups and guides, source preservation and selection alpha; invalid input rejection; and network-free editing/encoding.

Verified on 2026-10-10: `npm run quality:check` passed ESLint, strict Vue/TypeScript checking, all **140 tests across five files**, and the production build. The earlier production HTTP smoke check returned 200 for the entry point and each directly referenced JavaScript/CSS asset on `127.0.0.1:4178`; the served HTML contained `connect-src 'none'`. See the companion-browser results below for actual browser coverage and its limits.

Representative fixtures in `tests/fixtures/` include a hand-constructed uncompressed two-pixel PSD and a layered RGB PSD with a group/mask/opacity, plus a separately composited PNG oracle. The latter is compared across all channels with a maximum difference of one 8-bit value. These are deterministic local fixture comparisons, not a Photopea parity check.

## Companion-browser QA — 2026-10-10

The local editor was exercised in Brave through the ChatGPT companion at `http://127.0.0.1:5178/`. Desktop/native computer control was not used. Browser tests used disposable 800×600 local documents. The supplied `Cozy Couch Wink Selfie.png` was read locally at its full 1024×1536 resolution for pixel and format tests; it was not imported into the browser because the companion's file-URL permission was disabled. The original file was not written to or sent to a remote service.

The photo passed **30 tests**: all 15 implemented adjustment/filter algorithms, six retouching brushes, clone/heal, four Liquify modes, the painting/fill/gradient matrix, lossless PSD/PEA round trips, and an open/place workflow. Placement into an 800×600 document preserves all source pixels in the layer and PEA, and PSD reproduces the placed composite. Checks cover source preservation, unchanged pixels outside retouch strokes, dimensions, and zero-opacity behavior. The full photo controller/raster run passed 107 tests; 30 cases use the photo and the other 77 controller cases use synthetic fixtures. Later snapping and menu regressions are covered separately by the full quality run. The generated [contact sheet](qa-artifacts/raster-tools-contact-sheet.png) was visually inspected. JPEG/WebP/PNG export tests separately decode actual encoder output and check resized dimensions, representative colors, and alpha/white-background behavior using Skia; this is not a browser-codec comparison.

| Area | Browser evidence |
| --- | --- |
| Documents and history | New documents, canvas/image size, crop cancel/commit/undo, unsaved-close cancellation; undo/redo, repeated undo and branching; current history entry visible |
| Painting | Brush and Pencil gestures, size/hardness options, foreground/background colors, bracket size shortcuts, eraser transparency, gradient, tolerance-limited bucket fill, eyedropper |
| Retouching and Liquify | Clone/heal source sampling; Blur, Sharpen, Smudge, Dodge, Burn, Sponge; visible Push deformation and Bloat/Shrink/Twirl gestures |
| Filters | Every included adjustment/filter menu command; parameterized preview changes, apply and undo; invalid Levels range rejected; Last Filter repeated |
| Selections | Rectangle, ellipse, polygonal lasso, wand, clipped painting, Add/Subtract/Intersect, inverse, feather/expand/contract/border, Quick Mask, select all/deselect, layer via copy; all five selection tools move an existing outline without changing artwork; selected-pixel keyboard movement |
| Text and paths | Multiline text, size/font/color, bold/italic/alignment/leading, edit dialog; rectangle/ellipse/line/polygon, pen path, point movement, path-to-selection |
| Layers | Duplicate, rename, reorder, visibility, locking, opacity, all 17 blend modes, group/collapse/ungroup, masks and effects; keyboard movement of linked masks; mask-only drag/nudge; Add Raster Mask from selection; rasterize, merge down/visible, flatten and delete with undo |
| Navigation | Hand pan, zoom at cursor, Alt-click zoom out, temporary Ctrl+Space-click zoom, fit/actual/reset, Navigator, consecutive view rotations, toolbar columns, panel collapse |
| Guides/snapping | Guides from both rulers, guide movement and history, clear/undo, ruler/grid toggles; layer bounds snapped to all four canvas edges |
| Transforms | Numeric translation, width/height scale, angle/skew preview, cancel, commit and undo; repeated corner resizing, rotated handles, layer/history isolation and cancellable keyboard nudges; whole-image CW/CCW/180° and flips |
| Clipboard/export UI | Internal Copy/Paste/Cut; PNG size validation, JPEG/WebP quality fields, PEA save and PSD notice/confirmation; no browser console errors during commands |

### Failures corrected during testing

1. Move snapping used the pointer location instead of the layer bounds. It now snaps the layer's edges/center to canvas edges/center, guides and grid. Both controller tests and browser edge checks passed.
2. Canvas gestures left option inputs focused, swallowing keyboard shortcuts. Canvas/ruler pointer-down now takes focus; changing brush options followed by painting and Shift+B passed.
3. New ruler guides were mislabeled in history. They now record New Guide / Move Guide and undo correctly.
4. Liquify opacity/hardness and retouch brush hardness were ineffective. They now affect their pixel operations. Smudge uses the common soft-mask/opacity blend. Pencil no longer displays an ineffective Hardness control.
5. Text options displayed defaults and did not edit the selected text. Font, size and color now reflect and modify that layer, with history and lock protection. Browser and controller regressions passed.
6. Rotate View restarted from zero on each drag. Consecutive gestures now accumulate from the current angle; browser and controller regressions passed.
7. History did not scroll to its active entry. It now keeps that entry visible. The layer-opacity field was widened so 100 is not clipped.
8. Writing QA JSON inside the project triggered development-tab reloads. Vite now ignores `qa-artifacts/`; saving results was retested without losing the open document.
9. Transform handles scaled around the center and hit-tested their old positions. They now preserve the opposite anchor, follow rotation/skew, and remain usable across repeated drags. Browser checks cover repeated and rotated handles; controller tests cover all eight handles, Alt/Shift modifiers, outside rotation, skew, mirroring, cancel/undo and invalid scale/skew rejection.
10. Changing layers during a transform made Cancel restore the wrong layer. The toolbox and side panels are now inert during transforms, and command/layer/history mutations are guarded. Arrow-key nudges modify the pending preview without adding history and are cancelled with it. Browser and controller regressions passed.
11. Keyboard nudges left linked masks behind. They now translate both layer and mask. Browser export-preview pixels before/after Shift+Right have identical visible bounds except for a five-pixel X shift at half resolution (ten document pixels); undo/redo and controller checks passed.
12. Selection tools nudged artwork, and inside drags replaced the selection. All five now move the outline independently, including over locked layers; Shift nudges by ten pixels. Move-tool nudges move selected pixels while retaining the remainder. Browser preview bytes remained identical after outline movement with ellipse/lasso/polygon/wand; pixel samples verify the selected-pixel cutout and destination.
13. Auto-Select discarded the mask editing target. Mask-only dragging and nudging now retain it and preserve the artwork; Quick Mask can move over locked artwork. Disabling the moved mask restored a preview byte-identical to the source. Empty Move clicks and drags returned to their starting point no longer add history entries.
14. Open & Place irreversibly clipped large images to the document and put small images at the top left. Placement now preserves the original raster and uses a centered proportional fit. Small, large and portrait fixture tests and the supplied full-resolution photo passed source retention, undo and file-format checks. The browser chooser restriction still prevents browser placement verification.
15. Add Raster Mask ignored the selection and could overwrite an existing mask. It now uses the selection when present and is disabled once a mask exists. Browser and mounted UI regressions passed. The Canvas test adapter also now reproduces the browser's reset behavior when width/height are assigned their existing values, avoiding stale opaque pixels in transparency checks.


16. Auto-Select used expanded panel rows and ignored ancestor visibility, opacity and transforms. Hit testing now follows the rendered hierarchy independently of panel expansion and respects clipping/masks. Browser checks verify hidden, collapsed, scaled, transparent and masked artwork; controller cases add clipped groups.
17. Grouped editing used local coordinates as document coordinates. Movement, transform handles, paths, brushes, retouching, filters, selections, new content, copy/paste, rotation, rasterize and merge now account for ancestor transforms. Group rendering no longer clips children prematurely in a translated parent’s coordinate space. Browser measurements verify ten-pixel nudges, brush placement, clone sampling, filtering, Liquify undo and path/ungroup preservation; other cross-container operations have controller coverage.
18. Mask editing in scaled groups resampled untouched edges. Masks can now retain a separate affine transform in PEA and render correctly in PSD export. Browser mask-selection/brush checks and real-codec round trips passed. A group mask/style also now resets the compositing context so the last child’s opacity is not applied twice.
19. Group duplication nested the copy inside the original, and reparenting did not preserve world geometry. Duplicates now appear beside the original with new child identities. Reparenting preserves geometry and masks. Duplicate placement was browser-verified; modified group dropping remains controller-verified.
20. Near-transparent pixels expanded masked-layer interaction bounds and prevented visible-edge snapping. The browser now aligns the masked region exactly at X=200 for a ruler-created guide and X=0 for the canvas edge. A fallback preserves interaction with entirely faint artwork.
21. Escape did not close menus while the menu heading retained focus. The menu now handles that state and closes without changing artwork. Browser and mounted UI regressions passed.

The continued browser run selected all 17 blend modes through the layer dropdown and captured each composited export preview. All 17 produced distinct sampled results and preserved the surrounding `#336699` background. [Preview samples](qa-artifacts/browser-blend-previews.json) record the exact RGBA values and PNG filenames. These are browser-generated preview bytes, not downloaded export files or a comparison with Photopea's renderer.

Additional controller coverage verifies temporary Space panning/Ctrl+Space zoom without painting, and Shift-drop into a group with undo. These checks exercise editor event handling without controlling the browser.

The selection/mask browser run captured [preview pixel evidence](qa-artifacts/selection-mask-preview-results.json) and a [workspace screenshot](qa-artifacts/selection-mask-verification.jpg). Browser previews prove unchanged artwork after outline movement and Quick Mask movement, and unchanged source pixels after moving and disabling a raster mask. These are composited preview bytes, not downloaded export files. Latest command output is saved in [quality checks](qa-artifacts/quality-check.log) and [photo workflow checks](qa-artifacts/photo-workflow-check.log).

The grouped editing pass adds [geometry/path pixel comparisons](qa-artifacts/group-preview-results.json), [brush/clone/filter/Liquify/mask samples](qa-artifacts/group-raster-preview-results.json), [verified guide and edge alignment](qa-artifacts/group-snapping-verified-results.json), and a [browser screenshot](qa-artifacts/group-editing-verification.png). Earlier failed snapping measurements remain in `group-snapping-results.json` as historical evidence. The current quality log includes 140 tests; the 107-case photo run includes 30 tests that actually read the supplied image. The editor remains running on port 5178 at the user’s request.

### Remaining verification limits

- **Browser import/open/place/drop with the supplied photo is blocked.** The ChatGPT companion needs **Allow access to file URLs** enabled in its Brave extension settings. The continued run retried the normal chooser and received the same permission error. No permission bypass was used.
- **Downloaded browser bytes were not inspected or reopened.** The companion's download listener timed out again on a PNG export; its browser policy blocks the downloads page. Export commands completed and cleared/saved state, but that alone does not prove a browser download round trip. The preview PNGs and local PSD/PEA/PNG/JPEG/WebP encoding tests are separate evidence.
- Freehand lasso was verified through multiple controller pointer segments, not a curved companion-browser drag. Full-screen state was not conclusively observed. Temporary Space-drag navigation, local font import, system image clipboard/drop, pressure input, Alt/Shift-modified transform drags, Shift-drop into groups and every shortcut combination were not independently browser-verified. The companion's timed Space call did not stay held through its drag; that attempt painted instead of panning. The controller Space-pan check passed, and the accidental test stroke was undone.
- The live reference was inspected using an empty synthetic document only. The user's photo was never opened on the external reference site. No claim of matching Photopea's pixel output, all its tools, or its full menu/dialog structure is made.
- Saved documents have no automatic recovery. Reloading or applying source updates during development can discard in-memory edits; use a local PEA save first.

Evidence: [browser check log](qa-artifacts/browser-results.json) (chronological failures followed by fixes), [continued browser view](qa-artifacts/continued-browser-verification.jpg), [transform handles](qa-artifacts/transform-handles.jpg), [mask keyboard nudge](qa-artifacts/mask-keyboard-nudge.jpg), [earlier browser view](qa-artifacts/final-browser-verification.jpg), [all-edge snapping](qa-artifacts/snapping-all-edges.jpg), [guides/grid](qa-artifacts/guides-and-grid.jpg), [mask/effects](qa-artifacts/layers-and-effects.jpg), [Liquify](qa-artifacts/liquify.jpg), and [live reference Liquify](qa-artifacts/photopea-reference-liquify.jpg). The browser log contains 110 observations, including explicit partial/blocked checks and separately labeled controller evidence; it is not a claim that 110 independent browser tests all passed.

To repeat the photo matrix locally:

```sh
PHOTOPEA_QA_IMAGE='/absolute/path/to/test.png' npm test -- tests/raster-tools.test.ts
```

Without that environment variable, the same tests use a deterministic generated raster and do not depend on personal files.

## Reference sources inspected

- [Live Photopea editor entry point](https://www.photopea.com/) and its public `style/all10.css` (2026-10-10)
- [Workspace](https://www.photopea.com/learn/workspace)
- [Navigation and history shortcuts](https://www.photopea.com/learn/navigation)
- [Open and Save](https://www.photopea.com/learn/opening-saving)
- [Selections](https://www.photopea.com/learn/selections)
- [Brush Tools](https://www.photopea.com/learn/brush-tools)
- [Free Transform](https://www.photopea.com/learn/free-transform)
- [Layer Styles](https://www.photopea.com/learn/layer-styles)
- [Official self-hosted distribution](https://www.photopea.com/api/accounts)
