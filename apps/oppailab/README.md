# OppaiLab

Open **dist/OppaiLab.html** directly in a current desktop browser. This single file contains the entire editor, font, and icons. It works offline.

1. Drop a PNG, JPG, or WebP on the canvas, choose a file, or paste an image.
2. Drag each oval to place it. Drag its handles to change the width or height. Increase **Feather** for a softer transition into the surrounding image.
3. Choose **Preview motion**. Tap or drag either zone, or press **Space** to bounce both. Tune **Both**, **Left**, or **Right** in the Physics panel.
4. **Export** saves a PNG frame or records the live canvas, including any gestures you make during recording. The browser chooses WebM or MP4 support. Keep the tab visible until recording finishes.

Open **?** for shortcuts. You can also use the mouse wheel to zoom around the pointer or drag with the middle button to pan.

## Limits

- Each zone moves existing pixels. It cannot reveal artwork hidden behind another layer. Use smaller movements if lines stretch.
- Imports have a 40 MB limit. For larger images the editor scales the longest side to 4096 pixels or the GPU texture limit, whichever is lower. Without WebGL the limit is 1600 pixels. Export uses the working resolution.
- Images and edits live in the current tab. Loading another image resets zone placement and undo history. Physics settings carry over until you close the page.

## Development

Use Node.js 22.12 or later. Run `npm ci` and `npm run quality:check` to type-check the source and rebuild the portable page. Run `npx playwright install chromium --only-shell` followed by `npm test` for the browser tests. You can point `OPPAILAB_BROWSER` at an existing Chromium executable instead.

The browser suite uses a synthetic grid. Set `OPPAILAB_TEST_IMAGE` to a local PNG path to include the optional static import check. This fixture should fit the browser's working resolution. The suite never bundles it or saves screenshots of it.
