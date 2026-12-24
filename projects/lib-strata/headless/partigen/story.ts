import { getSandBridge } from "#headless/partigen/bridge.js";
import { getPaintCamera } from "#headless/partigen/camera.js";
import { getPaintingRuntime } from "#headless/partigen/painting.js";
import { parsePaintPlan } from "#headless/partigen/paint-plan.js";
import type { PaintCameraPoint, PaintingClip, PaintResolution, PaintSurface, PartigenRaster, PaintStory, StoryShot } from "#headless/partigen/types.js";

export type { PaintStory, StoryShot } from "#headless/partigen/types.js";

export const maxStoryShots = 24;

export function getShotDuration(shot: StoryShot): number {
    return shot.endMs - shot.startMs + shot.holdMs + shot.liftMs;
}

function getCameraPoint(input: PaintCameraPoint): PaintCameraPoint {
    if (!input || ![input.x, input.y, input.zoom].every(Number.isFinite) || input.x < 0 || input.x > 100
        || input.y < 0 || input.y > 100 || input.zoom < 1 || input.zoom > 4) {
        throw new RangeError(`Camera focus must be within 0–100 percent and zoom within 1–4.`);
    }

    return {
        x: input.x,
        y: input.y,
        zoom: input.zoom,
    };
}

export function parseStory(value: unknown): PaintStory {
    if (!value || typeof value !== "object") {
        throw new TypeError(`Story must be an object.`);
    }

    const input = value as Partial<PaintStory>;

    if (input.schema !== "partigen-story/1" || typeof input.title !== "string" || !input.title.trim() || input.title.length > 96
        || !Array.isArray(input.shots) || input.shots.length > maxStoryShots) {
        throw new TypeError(`Use partigen-story/1 with a title and up to 24 shots.`);
    }

    const ids = new Set<string>();
    const shots = input.shots.map(function (shot) {
        if (!shot || typeof shot !== "object" || typeof shot.id !== "string" || !/^[\w-]{1,96}$/u.test(shot.id) || ids.has(shot.id)) {
            throw new TypeError(`Each shot needs a unique ID.`);
        }

        ids.add(shot.id);

        if (shot.label !== undefined && (typeof shot.label !== "string" || !shot.label.trim() || shot.label.length > 96)) {
            throw new TypeError(`Shot label must contain 1–96 characters.`);
        }

        if (shot.transition !== undefined && shot.transition !== "lift" && shot.transition !== "morph") {
            throw new TypeError(`Shot transition must be lift or morph.`);
        }

        const plan = parsePaintPlan(shot.plan);
        const duration = plan.passes.reduce(function (sum, pass) { return sum + pass.durationMs; }, 0);

        if (![shot.startMs, shot.endMs, shot.holdMs, shot.liftMs].every(Number.isFinite)
            || shot.startMs < 0 || shot.endMs > duration || shot.endMs < shot.startMs || getShotDuration(shot) <= 0
            || shot.holdMs < 0 || shot.holdMs > 30000 || shot.liftMs < 0 || shot.liftMs > 30000) {
            throw new RangeError(`Shot trim must be inside its painting, with hold and lift between 0 and 30 seconds.`);
        }

        if (shot.referenceId !== undefined && (typeof shot.referenceId !== "string" || !/^[\w-]{1,96}$/u.test(shot.referenceId))) {
            throw new TypeError(`Reference ID must be a short file-safe name.`);
        }

        if (!shot.referenceId && plan.passes.some(function (pass) { return Boolean(pass.reference); })) {
            throw new TypeError(`A shot with reference passes needs its reference pixels.`);
        }

        return {
            id: shot.id,
            label: shot.label?.trim(),
            plan: plan,
            referenceId: shot.referenceId,
            startMs: shot.startMs,
            endMs: shot.endMs,
            holdMs: shot.holdMs,
            liftMs: shot.liftMs,
            transition: shot.transition,
            camera: shot.camera && {
                from: getCameraPoint(shot.camera.from),
                to: getCameraPoint(shot.camera.to),
            },
        };
    });

    return {
        schema: "partigen-story/1",
        title: input.title.trim(),
        shots: shots,
    };
}

/** Both the monitor and movie encoder read this clock. Only the shot currently being read owns a compiled player. */
export function getStoryClip(input: PaintStory, references: ReadonlyMap<string, PartigenRaster>, resolution: PaintResolution, ownerDocument?: Document): PaintingClip & { warm: () => void } {
    const story = parseStory(input);

    if (!story.shots.length) {
        throw new Error(`Add a shot before playing the story.`);
    }

    let end = 0;
    const ends = story.shots.map(function (shot) {
        if (shot.referenceId && !references.has(shot.referenceId)) {
            throw new Error(`A shot is missing its saved reference.`);
        }

        end += getShotDuration(shot);
        return end;
    });
    let index = 0;
    const players = new Map<string, ReturnType<typeof getPaintingRuntime>>();
    const keys = story.shots.map(function (shot) { return JSON.stringify([shot.referenceId, shot.plan]); });

    function loadShot(i: number) {
        const key = keys[i];
        const cached = players.get(key);

        if (cached) {
            players.delete(key);
            players.set(key, cached);

            return cached;
        }

        const shot = story.shots[i];
        const runtime = getPaintingRuntime(shot.plan, shot.referenceId ? references.get(shot.referenceId) : undefined, ownerDocument, resolution);

        if (players.size >= 2) {
            players.delete(players
                .keys()
                .next().value!);
        }

        players.set(key, runtime);

        return runtime;
    }

    let player = loadShot(0);
    const { width: width, height: height } = player.frame;
    let previous = -1;
    const camera = getPaintCamera(width, height);
    const centered = {
        x: 50,
        y: 50,
        zoom: 1,
    };
    let output: PartigenRaster = player.frame;
    let previousRead = -1;

    let bridge: ReturnType<typeof getSandBridge> | null = null;
    let following: ReturnType<typeof loadShot> | null = null;

    function getSurface(runtime: typeof player, shot: StoryShot, time: number, view: PaintCameraPoint): PaintSurface {
        runtime.seek(time);

        const color = parseInt(shot.plan.paper.slice(1), 16);
        const paper = [color >>> 16, (color >>> 8) & 255, color & 255];
        const packed = new Uint32Array(Uint8Array.of(...paper, 255).buffer)[0];
        const rendered = camera.apply(runtime.frame, view, packed);
        const frame = {
            width: width,
            height: height,
            pixels: rendered.pixels.slice(),
        };
        const coverage = camera.apply(runtime.getCoverage(), view, 0xff000000);
        const pixels = new Uint8ClampedArray(frame.pixels.length);

        for (let i = 0; i < pixels.length; i += 4) {
            const alpha = coverage.pixels[i];

            pixels[i + 3] = alpha;
            if (!alpha) continue;

            for (let ch = 0; ch < 3; ch++) {
                pixels[i + ch] = paper[ch] + (frame.pixels[i + ch] - paper[ch]) * 255 / alpha;
            }
        }

        return {
            frame: frame,
            paper: paper,
            pixels: pixels,
        };
    }

    function loadBridge(): void {
        const shot = story.shots[index];

        if (bridge || shot.transition !== "morph" || !shot.liftMs || index + 1 >= ends.length) {
            return;
        }

        const next = story.shots[index + 1];

        following = loadShot(index + 1);
        const source = getSurface(player, shot, shot.endMs, shot.camera?.to ?? centered);
        const target = getSurface(following, next, next.startMs, next.camera?.from ?? centered);

        bridge = getSandBridge(source, target, width, height, shot.plan.seed);
        previous = -1;
    }

    function read(milliseconds: number): Readonly<PartigenRaster> {
        if (!Number.isFinite(milliseconds) || milliseconds < 0 || milliseconds > end) {
            throw new RangeError(`Story time is outside its timeline.`);
        }

        if (milliseconds === previousRead) return output;

        let selected = ends.findIndex(function (boundary) { return milliseconds < boundary; });

        if (selected < 0) selected = ends.length - 1;

        if (selected !== index) {
            player = selected === index + 1 && following ? following : loadShot(selected);
            following = null;
            bridge = null;
            index = selected;
            previous = -1;
        }

        const shot = story.shots[index];
        const local = milliseconds - (index ? ends[index - 1] : 0);
        const action = shot.endMs - shot.startMs;
        const lifting = local - action - shot.holdMs;

        if (lifting > 0 && shot.transition === "morph" && index + 1 < ends.length) {
            loadBridge();

            output = bridge!.read(Math.min(1, lifting / shot.liftMs));
            previousRead = milliseconds;
            return output;
        }

        let time = Math.min(shot.endMs, shot.startMs + local);

        if (lifting > 0 && shot.liftMs) {
            time = Math.max(0, shot.endMs * (1 - lifting / shot.liftMs));
        }

        if (time !== previous) player.seek(time);

        previous = time;
        const t = Math.min(1, local / Math.max(1, action + shot.holdMs));
        const smooth = t * t * (3 - 2 * t);
        const from = shot.camera?.from ?? centered, to = shot.camera?.to ?? centered;
        const view = {
            x: from.x + (to.x - from.x) * smooth,
            y: from.y + (to.y - from.y) * smooth,
            zoom: from.zoom + (to.zoom - from.zoom) * smooth,
        };
        const color = parseInt(shot.plan.paper.slice(1), 16);
        const paper = new Uint32Array(Uint8Array.of(color >>> 16, color >>> 8, color, 255).buffer)[0];

        output = camera.apply(player.frame, view, paper);
        previousRead = milliseconds;
        return output;
    }

    return {
        title: story.title,
        width: width,
        height: height,
        durationMs: end,
        read: read,
        warm: loadBridge,
    };
}
