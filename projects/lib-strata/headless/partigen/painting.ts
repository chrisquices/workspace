import { getPigmentBrush } from "#headless/partigen/brush.js";
import { getPaintCurrent, getFlightTime } from "#headless/partigen/current.js";
import { parsePaintPass, parsePaintPlan } from "#headless/partigen/paint-plan.js";
import { applyGrainColor, applyHomeLayers, getPreparedPass, getReferencePlane } from "#headless/partigen/pigment.js";
import type { PaintingClip, PreparedPainting, PaintBrushMode, PaintPlan, PaintResolution, PaintState, PartigenPaintFrame, PartigenRaster, PreparedPass } from "#headless/partigen/types.js";

/** The same centered cover transform is used to display the paper and to locate input on it. */
export function getPaintPlacement(width: number, height: number, paper: Pick<PartigenPaintFrame, "width" | "height" | "fit" | "view">) {
    const fit = paper.fit === "contain" ? Math.min(width / paper.width, height / paper.height) : Math.max(width / paper.width, height / paper.height);
    const scale = fit * (paper.view?.zoom ?? 1);
    const sw = paper.width * scale, sh = paper.height * scale;
    const left = sw < width ? (width - sw) / 2 : Math.max(width - sw, Math.min(0, width / 2 - sw * (paper.view?.x ?? 50) / 100));
    const top = sh < height ? (height - sh) / 2 : Math.max(height - sh, Math.min(0, height / 2 - sh * (paper.view?.y ?? 50) / 100));

    return {
        scale: scale,
        left: left,
        top: top,
    };
}

function getPaintSize(size: PaintPlan["size"], resolution: PaintResolution): PaintPlan["size"] {
    if (resolution === "original") return size;

    const [width, height] = size;
    const longEdge = resolution === "hd" ? 1280 : 1920;
    const shortEdge = resolution === "hd" ? 720 : 1080;
    const scale = Math.min(longEdge / Math.max(width, height), shortEdge / Math.min(width, height));

    return [Math.round(width * scale), Math.round(height * scale)];
}

export function getPaintingRuntime(instruction: unknown, input: PartigenRaster | undefined, document: Document | undefined, resolution: PaintResolution = "original") {
    return getPreparedPlayback(getPreparedPainting(instruction, input, document, resolution), document);
}

export function getPreparedPainting(instruction: unknown, input: PartigenRaster | undefined, document: Document | undefined,
    resolution: PaintResolution, onPass?: (pass: number, count: number) => void): PreparedPainting {
    const plan = parsePaintPlan(instruction);
    const [width, height] = getPaintSize(plan.size, resolution);
    const paper = parseInt(plan.paper.slice(1), 16);
    const reference = input ? getReferencePlane(input, width, height, paper) : null;
    const undercoat = new Uint8ClampedArray(width * height * 4);
    const paperPixel = new Uint32Array(Uint8Array.of(paper >>> 16, paper >>> 8, paper, 255).buffer)[0];

    new Uint32Array(undercoat.buffer).fill(paperPixel);

    const cache = new Map<number, Uint8ClampedArray<ArrayBuffer>>();
    const passes = plan.passes.map(function (pass, index) {
        const prepared = getPreparedPass(pass, width, height, paper, plan.seed + index * 719, reference, document, undercoat, cache);

        onPass?.(index + 1, plan.passes.length);

        return prepared;
    });

    return {
        plan: plan,
        passes: passes,
        width: width,
        height: height,
        paper: paper,
        paperPixel: paperPixel,
        reference: reference,
        undercoat: undercoat,
    };
}

export function getPreparedPlayback(data: PreparedPainting, document: Document | undefined) {
    const { plan: plan, passes: passes, width: width, height: height, paper: paper, paperPixel: paperPixel, reference: reference, undercoat: undercoat } = data;

    function getNextPass(pass: PreparedPass["instruction"], index: number): PreparedPass {
        return getPreparedPass(pass, width, height, paper, plan.seed + index * 719, reference, document, undercoat);
    }

    return getPaintPlayback(plan, passes, width, height, paperPixel, getNextPass);
}

function getPaintPlayback(plan: PaintPlan, passes: PreparedPass[], width: number, height: number, paperPixel: number,
    getNextPass: (pass: PreparedPass["instruction"], index: number) => PreparedPass) {
    const frame: PartigenPaintFrame = {
        fit: plan.fit,
        width: width,
        height: height,
        pixels: new Uint8ClampedArray(width * height * 4),
        revision: 0,
        grains: [],
    };
    const pigment = new Uint8ClampedArray(frame.pixels.length);
    const colors = new Uint32Array(pigment.buffer);
    const present = new Uint16Array(colors.length);
    const display = new Uint32Array(frame.pixels.buffer);
    const brush = getPigmentBrush(frame, passes, present, paperPixel, plan.seed);
    let total = passes.reduce(function (sum, pass) { return sum + pass.instruction.durationMs; }, 0);
    let status: PaintState["status"] = "playing";
    let index = 0;
    let time = 0;
    let elapsed = 0;
    let deposited = 0;
    let current: ReturnType<typeof getPaintCurrent> | null = null;
    let currentIndex = -1;
    let inspected: number | null = null;
    let solo: Uint32Array<ArrayBuffer> | null = null;
    let soloBytes: Uint8ClampedArray<ArrayBuffer> | null = null;

    function getState(): PaintState {
        let start = 0;
        const layers = passes.map(function (pass) {
            const end = start + pass.instruction.durationMs;
            const layer = {
                label: pass.instruction.label,
                startMs: start,
                endMs: end,
                grains: pass.order.length,
            };

            start = end;
            return layer;
        });

        const view = frame.view ?? {
            x: 50,
            y: 50,
            zoom: 1,
        };

        return {
            inspectedLayer: inspected,
            view: {
                x: view.x,
                y: view.y,
                zoom: view.zoom,
            },
            fit: frame.fit ?? "cover",
            layers: layers,
            width: width,
            height: height,
            title: plan.title,
            status: status,
            brush: brush.getState(),
            pass: index + 1,
            count: passes.length,
            label: passes[index].instruction.label,
            elapsedMs: elapsed,
            durationMs: total,
        };
    }

    function getPlan(): PaintPlan {
        const snapshot: PaintPlan = {
            schema: plan.schema,
            title: plan.title,
            size: plan.size,
            paper: plan.paper,
            seed: plan.seed,
            passes: passes.map(function (pass) { return pass.instruction; }),
        };

        if (Object.hasOwn(plan, "fit")) {
            snapshot.fit = plan.fit;
        }

        return snapshot;
    }

    function applyPigment(pass: PreparedPass, end: number): void {
        for (; deposited < end; deposited++) {
            const id = pass.order[deposited];
            const p = id * 4;

            applyGrainColor(pigment, p, pass.pixels, p);

            present[id] |= 1 << index;

            if (soloBytes && inspected === index) {
                applyGrainColor(soloBytes, p, pass.pixels, p);
            }
        }
    }

    function applyPaintTime(milliseconds: number): boolean {
        if (status !== "playing" || milliseconds <= 0) {
            return false;
        }

        const before = Math.floor(elapsed / 250);
        const previous = index;
        let remaining = milliseconds;

        while (remaining > 0 && status === "playing") {
            const pass = passes[index];
            const duration = pass.instruction.durationMs;
            const amount = Math.min(remaining, duration - time);

            time += amount;
            elapsed += amount;
            remaining -= amount;
            const lead = getFlightTime(pass);
            const fraction = Math.max(0, Math.min(1, (time - lead) / (duration - lead)));

            applyPigment(pass, Math.floor(fraction * pass.order.length));

            if (time < duration) break;

            if (index + 1 === passes.length) {
                status = "finished";
                elapsed = total;
            } else {
                index++;
                time = 0;
                deposited = 0;
            }
        }

        return previous !== index || status === "finished" || before !== Math.floor(elapsed / 250);
    }

    function syncGrains(): void {
        display.set(solo ?? colors);
        brush.drawHomes();

        if (status !== "finished" && time > 0 && (inspected === null || inspected === index)) {
            if (!current || currentIndex !== index) {
                current = getPaintCurrent(passes[index], width, height, plan.seed + index * 719);
                currentIndex = index;
            }

            current.apply(frame.pixels, time, deposited, brush.getFlightPicker(index));
        } else {
            current = null;
        }

        brush.draw();

        frame.revision++;
    }

    function isAnimating(): boolean {
        return status === "playing" || brush.hasMotion();
    }

    function applyTime(milliseconds: number): boolean {
        if (milliseconds <= 0 || !isAnimating()) {
            return false;
        }

        const before = brush.getState();
        const painting = status === "playing";
        const changed = applyPaintTime(milliseconds);

        if (painting) brush.syncDeposits();

        brush.advance(milliseconds / 1000);
        syncGrains();

        return changed || before !== brush.getState();
    }

    function startBrush(x: number, y: number, radius: number, time: number, immediate: boolean, through = false, mode: PaintBrushMode = "scatter"): void {
        brush.start(x, y, radius, time, immediate, through, mode);

        if (immediate) brush.advance(0);
        if (immediate || status === "paused") syncGrains();
    }

    function applyBrushMove(x: number, y: number, time: number, immediate: boolean): void {
        brush.move(x, y, time);

        if (immediate) brush.advance(0);
        if (immediate || status === "paused") syncGrains();
    }

    function settleBrush(): void {
        brush.release();
        syncGrains();
    }

    function startReplay(): void {
        index = 0;
        time = 0;
        elapsed = 0;
        deposited = 0;
        status = "playing";

        brush.clear();
        colors.fill(paperPixel);
        solo?.fill(paperPixel);
        present.fill(0);
        syncGrains();
    }

    /** Seeking is an editing operation: discard a live gesture and park the timeline on this exact frame. */
    function seek(milliseconds: number): void {
        if (!Number.isFinite(milliseconds) || milliseconds < 0 || milliseconds > total) {
            throw new RangeError(`Painting time must be between 0 and ${total} milliseconds.`);
        }

        brush.clear();

        if (milliseconds < elapsed && milliseconds < elapsed / 2) {
            startReplay();
        }

        if (milliseconds >= elapsed) {
            status = "playing";

            applyPaintTime(milliseconds - elapsed);
        } else {
            while (elapsed > milliseconds) {
                const pass = passes[index];

                if (!time) {
                    index--;
                    time = passes[index].instruction.durationMs;
                    deposited = passes[index].order.length;
                    continue;
                }

                const amount = Math.min(time, elapsed - milliseconds);

                elapsed -= amount;
                time -= amount;
                const lead = getFlightTime(pass);
                const fraction = Math.max(0, (time - lead) / (pass.instruction.durationMs - lead));
                const end = Math.floor(fraction * pass.order.length);

                while (deposited > end) {
                    const home = pass.order[--deposited];

                    present[home] &= ~(1 << index);

                    if (solo && inspected === index) {
                        solo[home] = paperPixel;
                    }

                    applyHomeLayers(pigment, colors, home, present[home], passes, paperPixel);
                }
            }
        }

        elapsed = milliseconds;
        status = elapsed === total ? "finished" : "paused";

        syncGrains();
    }

    function setInspectedLayer(layer: number | null): void {
        if (layer !== null && (!Number.isInteger(layer) || layer < 0 || layer >= passes.length)) {
            throw new RangeError(`Inspected layer must be null or a valid zero-based layer index.`);
        }

        if (layer === inspected) return;

        brush.setLayer(layer);

        inspected = layer;

        if (layer === null) {
            solo = soloBytes = null;
        } else {
            solo ??= new Uint32Array(colors.length);

            solo.fill(paperPixel);

            soloBytes = new Uint8ClampedArray(solo.buffer);
            const pass = passes[layer];
            let count;

            if (layer < index) {
                count = pass.order.length;
            } else if (layer === index) {
                count = deposited;
            } else {
                count = 0;
            }

            for (let slot = 0; slot < count; slot++) {
                const p = pass.order[slot] * 4;

                applyGrainColor(soloBytes, p, pass.pixels, p);
            }
        }

        syncGrains();
    }

    function pause(): void {
        if (status === "playing") status = "paused";
    }

    function play(): void {
        if (status === "paused") status = "playing";
    }

    function settle(): void {
        brush.clear();

        if (status !== "finished") {
            status = "playing";

            applyPaintTime(total);
        }

        syncGrains();
    }

    function addPass(instruction: unknown): void {
        if (passes.length >= 16) {
            throw new RangeError(`A painting accepts at most 16 passes.`);
        }

        const pass = parsePaintPass(instruction);
        const prepared = getNextPass(pass, passes.length);

        passes.push(prepared);

        total += pass.durationMs;

        if (status === "finished") {
            index++;
            time = 0;
            deposited = 0;
            status = "playing";
        }
    }

    /** Optical coverage of the authored frame. The story bridge lifts only visible pigment, leaving bare paper behind. */
    function getCoverage(): PartigenPaintFrame {
        const pixels = new Uint8ClampedArray(frame.pixels.length);
        const packed = new Uint32Array(pixels.buffer);

        packed.fill(0xff000000);

        function add(home: number, alpha: number): void {
            const offset = home * 4;
            const value = pixels[offset] + (255 - pixels[offset]) * alpha / 255;

            pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = value;
        }

        for (let layer = 0; layer <= index; layer++) {
            const pass = passes[layer];
            const count = layer < index ? pass.order.length : deposited;

            for (let slot = 0; slot < count; slot++) {
                const home = pass.order[slot];

                add(home, pass.pixels[home * 4 + 3]);
            }
        }

        if (current && currentIndex === index && status !== "finished" && time > 0) {
            const pass = passes[index];

            current.apply(
                pixels,
                time,
                deposited,
                function (home, cx, cy) {
                    const x = Math.floor(cx), y = Math.floor(cy);

                    if (x >= 0 && y >= 0 && x < width && y < height) {
                        add(y * width + x, pass.pixels[home * 4 + 3]);
                    }

                    return true;
                },
            );
        }

        const coverage: PartigenPaintFrame = {
            width: frame.width,
            height: frame.height,
            fit: frame.fit,
            revision: frame.revision,
            grains: frame.grains,
            pixels: pixels,
        };

        if (Object.hasOwn(frame, "view")) {
            coverage.view = frame.view;
        }

        return coverage;
    }

    function createClip(): PaintingClip {
        const player = getPaintPlayback(plan, passes.slice(), width, height, paperPixel, getNextPass);

        return {
            width: width,
            height: height,
            durationMs: total,
            title: plan.title,

            read: function (milliseconds) {
                player.seek(milliseconds);

                return player.frame;
            },
        };
    }

    startReplay();

    return {
        frame: frame,
        getCoverage: getCoverage,
        inspect: setInspectedLayer,
        createClip: createClip,
        getPlan: getPlan,
        getState: getState,
        advance: applyTime,
        seek: seek,
        replay: startReplay,
        pause: pause,
        play: play,
        settle: settle,
        addPass: addPass,
        startBrush: startBrush,
        moveBrush: applyBrushMove,
        endBrush: settleBrush,
        isAnimating: isAnimating,
    };
}
