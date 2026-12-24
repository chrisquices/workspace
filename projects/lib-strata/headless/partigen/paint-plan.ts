import type { PaintGradient, PaintPass, PaintPath, PaintPlan, PaintPoint, PartigenShapeCommand } from "#headless/partigen/types.js";

export const maxPaintDimension = 2048;

export const maxPaintPixels = 2097152;

/** Preserve an authored aspect ratio exactly when doing so costs less than 1% of the usable linear resolution. */
export function getReferenceSize(width: number, height: number, maxScale = 1): [number, number] {
    if (![width, height].every(Number.isSafeInteger) || width < 1 || height < 1 || !Number.isFinite(maxScale) || maxScale <= 0) {
        throw new RangeError(`Reference sizing requires positive pixel dimensions and scale.`);
    }

    const scale = Math.min(maxScale, maxPaintDimension / Math.max(width, height), Math.sqrt(maxPaintPixels / (width * height)));
    let a = width, b = height;

    while (b) {
        const remainder = a % b;

        a = b;
        b = remainder;
    }
    const multiple = Math.floor(a * scale);

    if (multiple && multiple >= a * scale * 0.99) {
        return [width / a * multiple, height / a * multiple];
    }

    return [Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale))];
}

function getRecord(value: unknown, label: string): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`${label} must be an object.`);
    }

    return value as Record<string, unknown>;
}

function getNumber(value: unknown, min: number, max: number, label: string): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
        throw new TypeError(`${label} must be a number from ${min} to ${max}.`);
    }

    return value;
}

function getName(value: unknown, label: string): string {
    if (typeof value !== "string" || !value.trim() || value.length > 96) {
        throw new TypeError(`${label} must contain 1–96 characters.`);
    }

    return value.trim();
}

function getColor(value: unknown): string {
    if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
        throw new TypeError(`Use six-digit hex colors, such as #c89142.`);
    }

    return value;
}

function getPoint(value: unknown): PaintPoint {
    if (!Array.isArray(value) || value.length !== 2) {
        throw new TypeError(`Points must be [x, y] percentages.`);
    }

    return [getNumber(value[0], 0, 100, "x"), getNumber(value[1], 0, 100, "y")];
}

function getFill(value: unknown): string | PaintGradient {
    if (typeof value === "string") return getColor(value);

    const gradient = getRecord(value, "Gradient");

    if (!Array.isArray(gradient.colors) || gradient.colors.length !== 2) {
        throw new TypeError(`A gradient needs two colors, from, and to.`);
    }

    return {
        from: getPoint(gradient.from),
        to: getPoint(gradient.to),
        colors: [getColor(gradient.colors[0]), getColor(gradient.colors[1])],
    };
}

const commandLengths = new Map([
    ["M", 3],
    ["L", 3],
    ["C", 7],
    ["Z", 1],
]);

function getCommand(value: unknown): PartigenShapeCommand {
    if (!Array.isArray(value) || value.length !== commandLengths.get(value[0])) {
        throw new TypeError(`Use M, L, C, or Z with the matching number of coordinates.`);
    }

    for (const coordinate of value.slice(1)) getNumber(coordinate, 0, 100, "Path coordinate");

    return [...value] as PartigenShapeCommand;
}

function getPath(value: unknown): PaintPath {
    const path = getRecord(value, "Path");

    if (!Array.isArray(path.commands) || path.commands.length < 2 || path.commands.length > 512) {
        throw new TypeError(`A paint path needs 2–512 commands.`);
    }

    const commands = path.commands.map(getCommand);

    if (commands[0][0] !== "M" || (path.fill === undefined && path.stroke === undefined)) {
        throw new TypeError(`Start a path with M and supply a fill or stroke.`);
    }

    return {
        commands: commands,
        fill: path.fill === undefined ? undefined : getFill(path.fill),
        stroke: path.stroke === undefined ? undefined : getColor(path.stroke),
        width: getNumber(path.width ?? 0.35, 0.01, 30, "Stroke width"),
        opacity: getNumber(path.opacity ?? 1, 0, 1, "Path opacity"),
        softness: getNumber(path.softness ?? 0, 0, 8, "Softness"),
    };
}

function readInstruction(value: unknown): unknown {
    if (typeof value !== "string") return value;

    if (value.length > 524288) {
        throw new TypeError(`Paint instructions must fit in 524288 characters.`);
    }

    return JSON.parse(value);
}

export function parsePaintPass(value: unknown): PaintPass {
    const data = getRecord(readInstruction(value), "Pass");
    const pass: PaintPass = {
        label: getName(data.label, "Pass label"),
        durationMs: getNumber(data.durationMs, 600, 20000, "Pass duration"),
        angle: getNumber(data.angle ?? 0, -360, 360, "Sweep angle"),
        opacity: getNumber(data.opacity ?? 1, 0, 1, "Pass opacity"),
    };

    if (data.coverage !== undefined) {
        if (!data.reference || (data.coverage !== "changes" && data.coverage !== "full")) {
            throw new TypeError(`Pass coverage must be changes or full on a reference pass.`);
        }

        pass.coverage = data.coverage;
    }

    if (data.flow !== undefined) {
        const flow = getRecord(data.flow, "Flow");
        const style = flow.style ?? "drift";

        if (style !== "drift" && style !== "pour" && style !== "curl") {
            throw new TypeError(`Flow style must be drift, pour, or curl.`);
        }

        pass.flow = {
            style: style,
            distance: getNumber(flow.distance ?? 18, 0, 100, "Flow distance"),
            flightMs: getNumber(flow.flightMs ?? Math.min(480, pass.durationMs * 0.3), 1, pass.durationMs / 2, "Flow flightMs"),
        };
    }

    if (data.region !== undefined) {
        if (!Array.isArray(data.region) || data.region.length < 3 || data.region.length > 48) {
            throw new TypeError(`A region must contain 3–48 polygon points.`);
        }

        pass.region = data.region.map(getPoint);
    }

    if ((data.paths === undefined) === (data.reference === undefined)) {
        throw new TypeError(`Each pass needs exactly one source: reference or paths.`);
    }

    if (data.paths !== undefined) {
        if (!Array.isArray(data.paths) || !data.paths.length || data.paths.length > 128) {
            throw new TypeError(`A path pass needs 1–128 paths.`);
        }

        pass.paths = data.paths.map(getPath);
    } else {
        if (data.reference !== "sketch" && data.reference !== "wash" && data.reference !== "pigment" && data.reference !== "detail") {
            throw new TypeError(`Reference treatment must be sketch, wash, pigment, or detail.`);
        }

        pass.reference = data.reference;
    }

    return pass;
}

export function parsePaintPlan(value: unknown): PaintPlan {
    const plan = getRecord(readInstruction(value), "Painting");

    if (plan.schema !== "partigen-paint/1" || !Array.isArray(plan.passes) || !plan.passes.length || plan.passes.length > 16) {
        throw new TypeError(`Use partigen-paint/1 with 1–16 ordered passes.`);
    }

    if (!Array.isArray(plan.size) || plan.size.length !== 2) {
        throw new TypeError(`size must be [width, height] in paint pixels.`);
    }

    const width = getNumber(plan.size[0], 32, maxPaintDimension, "Width");
    const height = getNumber(plan.size[1], 32, maxPaintDimension, "Height");
    const seed = getNumber(plan.seed, 0, 2147483647, "Seed");

    if (!Number.isInteger(width) || !Number.isInteger(height) || width * height > maxPaintPixels || !Number.isInteger(seed)) {
        throw new TypeError(`Use integer dimensions up to ${maxPaintPixels} total pixels and an integer seed.`);
    }

    if (plan.fit !== undefined && plan.fit !== "cover" && plan.fit !== "contain") {
        throw new TypeError(`Painting fit must be contain or cover.`);
    }

    return {
        schema: "partigen-paint/1",
        fit: plan.fit,
        title: getName(plan.title, "Title"),
        size: [width, height],
        seed: seed,
        paper: getColor(plan.paper),
        passes: plan.passes.map(parsePaintPass),
    };
}
