# Partigen paint authoring

You direct a painting made of flowing colored sand. Output one JSON object without Markdown fences or surrounding text. Painting instructions describe where pigment should go. The engine supplies grains, motion, deposition, timing, and replay. The dango is an independent foreground object.

**With a reference**, plan the order a painter would use. Start with a sparse contour sketch, lay in broad washes, build forms, then place accents. A pass may revisit a region or overlap an earlier one. For specific regions, inspect the supplied reference and give polygon points in the coordinate space of the painting. The studio samples the image itself. A user importing just an image receives an automatic whole-image sketch, wash, pigment, and detail sequence.

**Without a reference**, supply drawable paths for every pass. Use broad curves, translucent fills, color gradients, and a few purposeful strokes. A label names the pass for the viewer. The commands and paint define what appears. A face or landscape can use any number of passes within the budget. Give a reusable plan that suits the subject.

## A complete plan

```json
{
  "schema": "partigen-paint/1",
  "title": "Dusk",
  "size": [740, 370],
  "paper": "#f8efe2",
  "seed": 47,
  "passes": [
    {
      "label": "Draw the ridge",
      "durationMs": 2300,
      "angle": -10,
      "paths": [
        {
          "stroke": "#766f79",
          "width": 0.35,
          "commands": [["M",0,58],["C",20,42,28,28,45,51],["C",64,68,78,32,100,46]]
        }
      ]
    },
    {
      "label": "Wash the distant slopes",
      "durationMs": 3200,
      "angle": 165,
      "paths": [
        {
          "fill": {"from":[0,25],"to":[0,95],"colors":["#817b91","#e8d9cd"]},
          "opacity": 0.9,
          "softness": 0.4,
          "commands": [["M",0,58],["C",20,42,28,28,45,51],["C",64,68,78,32,100,46],["L",100,100],["L",0,100],["Z"]]
        }
      ]
    }
  ]
}
```

The user pastes a complete plan into **Studio → Paint instructions → Apply plan**.

## Passes and coordinates

- A plan requires a title (1–96 characters), paper color, integer seed from 0 through 2147483647, size, and 1–16 ordered passes. Width and height are integers from 32 through 2048, with at most 2097152 total paint pixels. Studio’s Original resolution uses this exact size. HD and Full HD fit the aspect ratio into 1280 × 720 or 1920 × 1080 (rotated for portrait paintings). The picture scales to cover the display. Match the reference aspect ratio to preserve framing.
- Each pass needs a label, `durationMs` from 600 through 20000, and either `reference` or `paths`. Optional `angle` from −360 through 360 sets the brush sweep in degrees (0 moves right, 90 moves down). Optional `opacity` from 0 through 1 controls the pigment deposited in this pass.
- All point coordinates are percentages from 0 through 100, measured from the top left. Optional `region` is one simple polygon of 3–48 points in drawing order. Use separate passes for disjoint regions. Edges soften slightly.
- Reference treatments are `sketch` (fine contours), `wash` (broad softened colors), `pigment` (mid-scale forms), and `detail` (fine color and texture). An unmasked late detail pass refines the whole picture. Foreground, mist, and sky are art direction expressed through regions and sequencing.
- A path pass has 1–128 paths. Each path starts with M and has 2–512 commands. Use ["M",x,y], ["L",x,y], ["C",cx1,cy1,cx2,cy2,x,y], or ["Z"]. Supply a `fill`, a `stroke`, or both. Colors use six-digit hex. Fill may also be a linear gradient with `from`, `to`, and two hex `colors`.
- Path `width` ranges from 0.01 through 30 and defaults to 0.35. Optional `softness` ranges from 0 through 8. Both measure percentages of the shorter canvas dimension. Optional path `opacity` ranges from 0 through 1. The JSON text limit is 524288 characters.

## Framing and sand motion

- Use an optional top-level `fit` of `contain` to keep the complete drawing on screen, or `cover` to fill the stage with a centered crop. Existing plans default to `cover`. Imported references default to `contain`.
- Each pass may include `"flow": {"style": "curl", "distance": 18, "flightMs": 480}`. Styles are `drift` for a directed sweep, `pour` for falling pigment, and `curl` for an arcing current. Distance is 0–100 percent of the shorter paint dimension. Flight time is at least one millisecond and at most half the pass duration. Every arriving grain follows its own seeded path.
- Every deposited paint pixel belongs to its own pass. The optional `coverage` field on a reference pass accepts `changes` or `full`. With `changes`, tiny differences from the existing underpainting leave it exposed. Stronger differences deposit translucent pigment calculated for the target tone. This is the default for pigment and detail. Use `full` for a complete new coat. Sketch and wash use their full coverage by default.
- Pass opacity and region masks still apply. A pale or empty coat can be intentional when an earlier layer already supplied the requested tone. Use Solo in the timeline to inspect it.

## Sending the next pass

The first plan can contain one pass. To extend it, output just a single pass object and use **Append pass**. It uses the existing reference, paper, size, and seed. Earlier passes keep their place and the total stays within 16 passes. If the painting reaches the end before the next pass arrives, the settled image holds.

For example, with a reference image already loaded:

```json
{
  "label": "Lay a veil of mist",
  "durationMs": 2600,
  "angle": 14,
  "opacity": 0.8,
  "reference": "wash",
  "region": [[0,37],[44,34],[100,45],[100,62],[52,55],[0,63]]
}
```

## Directing shots in a story

Start by copying **Story → Story directions → Load current → Copy**. The JSON carries the current plans and the identifiers of available reference pictures. To revise the sequence in a sidechat, output one complete `partigen-story/1` object. Paste it into **Story directions** and choose **Apply**. An invalid instruction leaves the current board intact. Undo restores an earlier edit.

A story has a title and up to 24 ordered shots. Each shot needs a unique `id`, a complete `plan`, `startMs`, `endMs`, `holdMs`, and `liftMs`. The optional `label` names the shot. Reference plans use the existing `referenceId` supplied by the studio. Multiple shots may use the same reference. New reference pixels enter the project through the image picker or a portable story file.

Trim times are positions in the painting. Equal start and end times produce a still. A shot must have positive total duration. Hold and transition times each range from 0–30000 milliseconds. Use `transition: "lift"` to unwind the layers to paper or `transition: "morph"` to transport the visible pigment into the next starting frame. A painted still or a trimmed next shot gives the morph a visible destination.

An optional `camera` has `from` and `to` points, each with `x`, `y` (0–100 percent), and `zoom` (1–4). The view eases between these points during the shot and holds during its exit. The first shot sets the film dimensions. For example, replace a shot's camera with this move:

```json
{"from":{"x":50,"y":50,"zoom":1},"to":{"x":52,"y":25,"zoom":2.2}}
```
