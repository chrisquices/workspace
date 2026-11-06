# Partigen

Partigen paints local references and authored paths with moving sand. Its opening painting, *The Star Cartographer*, builds an anime astronomer and her brass astrolabe from six authored path layers on a 4:5 canvas. A dango sits on a separate foreground layer.

Run `npm run dev` to open the studio. Paint passes compile in a local worker. Reduced motion starts at the settled painting.

## Paint and interact

- **Studio → Reference** opens a local image, the 2B portrait, the *Mist and Gold* landscape, or *Evening Tide*, a painting made from paths. **Enhance** runs ESRGAN Slim ×3 within the paint resolution budget. The portrait opens using its native detail. The landscape ships with its prepared enhancement.
- **Fill gaps** repairs transparent pixels from neighboring texture before enhancement. A white-on-black mask selects another area to repair.
- **Sand brush** offers Scatter, Wind, and Swirl. Drag on the painting to move deposited grains or catch arriving pigment. Hold Swirl to turn the sand around the pointer. Grains settle in the wake of a long stroke. Release to let the remaining pigment return.
- **Surface** picks the top coat at each touched location. **All layers** picks the whole stack. Shift-drag temporarily reaches all layers. Choose 2× or 4× to inspect fine grains. Alt-drag, middle-drag, or turn on **Pan** to move around the enlarged painting.
- **Timeline** parks on an exact frame or jumps to a pass. **Solo** displays that coat’s pigment on paper. **Show all layers** restores the composition. A pass can still be brushed while playback is paused.
- **Paint instructions** applies a plan or appends a pass. A new pass can continue a finished painting. The [painting authoring guide](./paint-authoring.md) defines the input. The [shape authoring guide](./shape-authoring.md) describes independent foreground objects.

## Make a story

Open **Story → Open 2B study** in an empty storyboard to try a three-shot sequence. Or choose **Add painting** to capture the current plan and prepared reference. **Add still** holds the current playhead position. Each shot has a trim range, hold, transition duration, and camera start/end views.

**Lift to paper** unwinds the authored layers. **Sand morph** sends the visible surface grains into the next shot’s starting frame. Each covered film pixel carries its visible pigment through the transition. Stacked coats travel together during this handoff. A still or a trimmed next shot supplies a painted destination. Preview and film export use the same clock and framing.

Use **Story directions** to copy or apply a full story JSON plan against the loaded reference IDs. Undo and Redo cover changes to the board.

The storyboard saves locally in the browser. **Save story** prepares a portable `.partigen` file with the shot plans, timing, camera, and compressed reference pixels. Use the download link to keep a copy. Opening a file validates its shots and all embedded references before replacing the board.

## Export

- **Studio → Export → Frame PNG** saves the current painting at its full paint resolution.
- **Layer film**, **Full film**, and **Story film** encode the authored sand timeline locally as a seekable 24 fps WebM, with a one-second hold at the end. These exports use the painting area. Browser film encoding requires WebCodecs and a supported VP8 or VP9 encoder.
- **Record live stage** records the visible stage, including foreground objects, zoom, and your brush gestures. Press **Stop take**, then download the take from Export. This uses the browser’s canvas recorder.

`npm run quality:check` checks types, compiles the saved assets, and builds the app. Reference enhancement uses the [ESRGAN Slim model](https://upscalerjs.com/models/available/upscaling/esrgan-slim/) and TensorFlow.js with WebAssembly.
