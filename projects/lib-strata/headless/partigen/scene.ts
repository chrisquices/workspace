import { getNumber, getRecord, getTriangles, parsePartigenShape, parseOutline, parseTransition, validateKeys, validateOutline } from "#headless/partigen/geometry.js";
import type { PartigenBounds, PartigenInterval, PartigenIntervalMatrix, PartigenMatrix, PartigenPartTransform, PartigenPoint, PartigenPreparedPart, PartigenPreparedScene, PartigenRenderPart, PartigenSamplePart, PartigenSampleTriangle, PartigenShapeAnimation, PartigenSurfacePath } from "#headless/partigen/types.js";

/** Both wire formats compile into the same generic scene. */
export function parsePartigenScene(input: unknown): PartigenPreparedScene {
    let value = input;

    if (typeof value === "string") {
        if (value.length > 131072) {
            throw new TypeError(`Shape JSON must contain at most 131,072 characters.`);
        }

        try {
            value = JSON.parse(value);
        } catch {
            throw new TypeError(`Paste one valid JSON object without Markdown fences or surrounding text.`);
        }
    }

    const record = getRecord(value, "Shape instruction");

    if (record.schema === "partigen-shape/1") {
        const original = parsePartigenShape(input);
        const paths: PartigenSurfacePath[] = [
            {
                paint: "body",
                points: original.points.map(function (point) {
                    return {
                        x: point.x / 1.44 + 50,
                        y: point.y / 1.44 + 50,
                    };
                }),
            },
        ];
        const scene: PartigenPreparedScene = {
            parts: [
                {
                    id: "body",
                    parent: -1,
                    pivot: {
                        x: 50,
                        y: 50,
                    },
                    transform: getIdentityTransform(),
                    paths: paths,
                    keyframes: [],
                },
            ],
            size: "base",
            factor: 1,
            transition: original.transition,
            animation: null,
            bounds: {
                left: -72,
                top: -72,
                right: 72,
                bottom: 72,
            },
        };

        return scene;
    }

    if (record.schema !== "partigen-shape/2") {
        throw new TypeError(`schema must be "partigen-shape/1" or "partigen-shape/2".`);
    }

    if (record.action === "unsupported" || record.action === "needs-input") {
        const field = record.action === "unsupported" ? "reason" : "question";

        validateKeys(record, ["schema", "action", field], "Shape instruction");

        if (typeof record[field] !== "string" || !record[field].trim() || record[field].length > 2000) {
            throw new TypeError(`${field} must be nonempty text of at most 2,000 characters.`);
        }

        throw new TypeError(`Shape author: ${record[field].replace(/[.!?]+$/, "")}.`);
    }

    validateFields(record, ["schema", "action", "target", "transition"], ["size", "animation"], "Shape instruction");

    if (record.action !== "morph") {
        throw new TypeError(`action must be "morph", "unsupported", or "needs-input".`);
    }

    const size = record.size === undefined ? "base" : record.size;

    if (size !== "small" && size !== "base" && size !== "large") {
        throw new TypeError(`size must be "small", "base", or "large"; omit it for base size.`);
    }

    const target = getRecord(record.target, "target");

    validateKeys(target, ["parts"], "target");

    if (!Array.isArray(target.parts) || target.parts.length < 1 || target.parts.length > 16) {
        throw new TypeError(`target.parts must contain 1–16 parts, in back-to-front drawing order.`);
    }

    const parts: PartigenPreparedPart[] = [];
    const names = new Map<string, number>();
    let pathCount = 0;
    let vertexCount = 0;
    let hasBody = false;

    for (let index = 0; index < target.parts.length; index++) {
        const name = `target.parts[${index}]`;
        const part = getRecord(target.parts[index], name);

        validateFields(part, ["id", "paths"], ["parent", "pivot", "transform"], name);

        if (typeof part.id !== "string" || !/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(part.id) || names.has(part.id)) {
            throw new TypeError(`${name}.id must be a unique 1–48 character identifier starting with a letter.`);
        }

        let parent = -1;

        if (part.parent !== undefined) {
            if (typeof part.parent !== "string" || !names.has(part.parent)) {
                throw new TypeError(`${name}.parent must name an earlier part (cycles and forward references are not allowed).`);
            }

            parent = names.get(part.parent)!;
        }

        const pivot = part.pivot === undefined ? [50, 50] : part.pivot;

        if (!Array.isArray(pivot) || pivot.length !== 2) {
            throw new TypeError(`${name}.pivot must be an [x, y] pair.`);
        }

        if (!Array.isArray(part.paths) || part.paths.length > 64) {
            throw new TypeError(`${name}.paths must be an array; an empty array creates a transform-only parent.`);
        }

        const paths: PartigenSurfacePath[] = [];

        for (let pathIndex = 0; pathIndex < part.paths.length; pathIndex++) {
            const pathName = `${name}.paths[${pathIndex}]`;
            const path = getRecord(part.paths[pathIndex], pathName);

            validateKeys(path, path.color === undefined ? ["paint", "commands"] : ["paint", "commands", "color"], pathName);

            if (path.color !== undefined && (path.paint !== "body" || typeof path.color !== "string" || !/^#[0-9a-f]{6}$/i.test(path.color))) {
                throw new TypeError(`${pathName}.color must be a six-digit hex color on a body path.`);
            }

            if (path.paint !== "body" && path.paint !== "cutout") {
                throw new TypeError(`${pathName}.paint must be "body" or "cutout".`);
            }

            const points = parseOutline(path.commands);

            validateOutline(points);

            pathCount++;
            vertexCount += points.length;

            if (pathCount > 64 || vertexCount > 4096) {
                throw new TypeError(`The complete drawing must stay within 64 paths and 4,096 flattened vertices.`);
            }

            if (path.paint === "body") hasBody = true;

            paths.push({
                paint: path.paint,
                points: points,
                color: path.color,
            });
        }

        names.set(part.id, index);
        parts.push({
            id: part.id,
            parent: parent,
            pivot: {
                x: getNumber(pivot[0], 0, 100, `${name}.pivot[0]`),
                y: getNumber(pivot[1], 0, 100, `${name}.pivot[1]`),
            },
            transform: part.transform === undefined ? getIdentityTransform() : parseTransform(part.transform, `${name}.transform`),
            paths: paths,
            keyframes: [],
        });
    }

    if (!hasBody) {
        throw new TypeError(`The drawing must contain at least one body path.`);
    }

    const scale = size === "small" ? 0.5 : 1;
    const scene: PartigenPreparedScene = {
        parts: parts,
        size: size,
        factor: size === "large" ? 2 : scale,
        transition: parseTransition(record.transition),
        animation: record.animation === undefined ? null : parseAnimation(record.animation, parts, names),
        bounds: {
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
        },
    };
    const initial = getPartigenPartBounds(getPartigenSceneFrame(scene, 0));
    const edge = 72 * scene.factor + 0.001;

    if (initial.left < -edge || initial.top < -edge || initial.right > edge || initial.bottom > edge) {
        throw new TypeError(`The initial drawing, including part transforms, must fit the 0–100 authoring square; use size for whole-object sizing.`);
    }

    scene.bounds = getSceneEnvelope(scene);
    return scene;
}

export function getPartigenSceneFrame(scene: PartigenPreparedScene, progress: number): PartigenRenderPart[] {
    const matrices: PartigenMatrix[] = [];
    const result: PartigenRenderPart[] = [];
    const factor = 1.44 * scene.factor;

    for (const part of scene.parts) {
        const transform = getTransformAt(part, progress, scene.animation?.easing ?? "linear");
        const local = getTransformMatrix(transform, part.pivot);
        const world = part.parent < 0 ? local : getPartigenMatrixProduct(matrices[part.parent], local);

        matrices.push(world);
        result.push({
            paths: part.paths,
            matrix: [
                world[0] * factor,
                world[1] * factor,
                world[2] * factor,
                world[3] * factor,
                (world[4] - 50) * factor,
                (world[5] - 50) * factor,
            ],
        });
    }

    return result;
}

export function getPartigenMatrixProduct(a: PartigenMatrix, b: PartigenMatrix): PartigenMatrix {
    return [
        a[0] * b[0] + a[2] * b[1],
        a[1] * b[0] + a[3] * b[1],
        a[0] * b[2] + a[2] * b[3],
        a[1] * b[2] + a[3] * b[3],
        a[0] * b[4] + a[2] * b[5] + a[4],
        a[1] * b[4] + a[3] * b[5] + a[5],
    ];
}

export function getPartigenTransformedPoint(point: PartigenPoint, matrix: PartigenMatrix): PartigenPoint {
    return {
        x: point.x * matrix[0] + point.y * matrix[2] + matrix[4],
        y: point.x * matrix[1] + point.y * matrix[3] + matrix[5],
    };
}

export function getPartigenPartBounds(parts: readonly PartigenRenderPart[]): PartigenBounds {
    const bounds: PartigenBounds = {
        left: Infinity,
        top: Infinity,
        right: -Infinity,
        bottom: -Infinity,
    };

    for (const part of parts) {
        for (const path of part.paths) {
            if (path.paint !== "body") continue;

            for (const point of path.points) {
                const mapped = getPartigenTransformedPoint(point, part.matrix);

                bounds.left = Math.min(bounds.left, mapped.x);
                bounds.top = Math.min(bounds.top, mapped.y);
                bounds.right = Math.max(bounds.right, mapped.x);
                bounds.bottom = Math.max(bounds.bottom, mapped.y);
            }
        }
    }

    return bounds;
}

/** Sample only the final painted foreground, including animated cutouts and overlapping parts. */
export function getPartigenSceneParticles(parts: readonly PartigenRenderPart[], count: number): PartigenPoint[] {
    const sampleParts: PartigenSamplePart[] = [];
    const triangles: PartigenSampleTriangle[] = [];
    let area = 0;

    for (let partIndex = 0; partIndex < parts.length; partIndex++) {
        const part = parts[partIndex];
        const paths: PartigenSamplePart["paths"] = [];

        for (let pathIndex = 0; pathIndex < part.paths.length; pathIndex++) {
            const path = part.paths[pathIndex];
            const points = path.points.map(function (point) { return getPartigenTransformedPoint(point, part.matrix); });
            const bounds = getPointBounds(points);

            paths.push({
                paint: path.paint,
                points: points,
                bounds: bounds,
                color: path.color ? parseInt(path.color.slice(1), 16) : undefined,
            });

            if (path.paint === "body") {
                let previous = 0;

                for (const triangle of getTriangles(points)) {
                    area += triangle.cumulativeArea - previous;
                    previous = triangle.cumulativeArea;

                    triangles.push({
                        a: triangle.a,
                        b: triangle.b,
                        c: triangle.c,
                        cumulativeArea: area,
                        part: partIndex,
                        path: pathIndex,
                    });
                }
            }
        }

        sampleParts.push({
            paths: paths,
        });
    }

    if (!Number.isFinite(area) || area < 0.0001) {
        throw new TypeError(`The drawing must contain a visible filled area.`);
    }

    const result: PartigenPoint[] = [];
    let attempts = 0;
    let edgeChecks = 0;

    while (result.length < count) {
        if (++attempts > count * 64 + 4096 || edgeChecks > 100000000) {
            throw new TypeError(`Too little visible area or too much overlap to distribute particles; simplify the drawing or its cutouts.`);
        }

        const selected = Math.random() * area;
        let low = 0;
        let high = triangles.length - 1;

        while (low < high) {
            const middle = (low + high) >>> 1;

            if (triangles[middle].cumulativeArea < selected) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }

        const triangle = triangles[low];
        const first = Math.sqrt(Math.random());
        const second = Math.random();
        const point = {
            x: (1 - first) * triangle.a.x + first * (1 - second) * triangle.b.x + first * second * triangle.c.x,
            y: (1 - first) * triangle.a.y + first * (1 - second) * triangle.b.y + first * second * triangle.c.y,
        };

        if (isVisibleOwner(point, triangle.part, triangle.path)) {
            result.push({
                x: point.x,
                y: point.y,
                color: sampleParts[triangle.part].paths[triangle.path].color,
            });
        }
    }

    return result;

    function isVisibleOwner(point: PartigenPoint, ownerPart: number, ownerPath: number): boolean {
        for (let partIndex = sampleParts.length - 1; partIndex >= 0; partIndex--) {
            const paths = sampleParts[partIndex].paths;

            for (let pathIndex = paths.length - 1; pathIndex >= 0; pathIndex--) {
                if (partIndex === ownerPart && pathIndex === ownerPath) {
                    return true;
                }

                const path = paths[pathIndex];

                if (point.x < path.bounds.left || point.x > path.bounds.right || point.y < path.bounds.top || point.y > path.bounds.bottom) {
                    continue;
                }

                let inside = false;

                edgeChecks += path.points.length;

                for (let index = 0, previous = path.points.length - 1; index < path.points.length; previous = index++) {
                    const a = path.points[index];
                    const b = path.points[previous];

                    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) {
                        inside = !inside;
                    }
                }

                if (inside) return false;
            }
        }

        return false;
    }
}

function validateFields(value: Record<string, unknown>, required: string[], optional: string[], name: string): void {
    if (required.some(function (key) { return !Object.hasOwn(value, key); })
        || Object
            .keys(value)
            .some(function (key) { return !required.includes(key) && !optional.includes(key); })) {
        throw new TypeError(`${name} requires ${required.join(", ")}; optional keys are ${optional.join(", ")}.`);
    }
}

function getIdentityTransform(): PartigenPartTransform {
    return {
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
    };
}

function parseTransform(input: unknown, name: string, keyframe = false): PartigenPartTransform {
    const value = getRecord(input, name);

    validateKeys(value, keyframe ? ["at", "x", "y", "rotation", "scaleX", "scaleY"] : ["x", "y", "rotation", "scaleX", "scaleY"], name);

    return {
        x: getNumber(value.x, -100, 100, `${name}.x`),
        y: getNumber(value.y, -100, 100, `${name}.y`),
        rotation: getNumber(value.rotation, -360, 360, `${name}.rotation`),
        scaleX: getNumber(value.scaleX, 0.01, 4, `${name}.scaleX`),
        scaleY: getNumber(value.scaleY, 0.01, 4, `${name}.scaleY`),
    };
}

function parseAnimation(input: unknown, parts: PartigenPreparedPart[], names: Map<string, number>): PartigenShapeAnimation {
    const value = getRecord(input, "animation");

    validateKeys(value, ["durationMs", "iterations", "easing", "tracks"], "animation");

    const durationMs = getNumber(value.durationMs, 100, 30000, "animation.durationMs");
    const iterations = getNumber(value.iterations, 1, 20, "animation.iterations");

    if (!Number.isInteger(durationMs) || !Number.isInteger(iterations) || durationMs * iterations > 120000) {
        throw new TypeError(`Animation duration and iterations must be integers, with total playback at most 120,000 ms.`);
    }

    if (value.easing !== "linear" && value.easing !== "smoothstep") {
        throw new TypeError(`animation.easing must be "linear" or "smoothstep".`);
    }

    if (!Array.isArray(value.tracks) || value.tracks.length < 1 || value.tracks.length > 16) {
        throw new TypeError(`animation.tracks must contain 1–16 unique part tracks.`);
    }

    const tracks: PartigenShapeAnimation["tracks"] = [];
    let frameCount = 0;

    for (let index = 0; index < value.tracks.length; index++) {
        const name = `animation.tracks[${index}]`;
        const track = getRecord(value.tracks[index], name);

        validateKeys(track, ["part", "keyframes"], name);

        if (typeof track.part !== "string" || !names.has(track.part)) {
            throw new TypeError(`${name}.part must name an existing part.`);
        }

        const part = parts[names.get(track.part)!];

        if (part.keyframes.length || !Array.isArray(track.keyframes) || track.keyframes.length < 2 || track.keyframes.length > 32) {
            throw new TypeError(`${name} must be the only track for its part and contain 2–32 keyframes.`);
        }

        let previous = -1;

        for (const entry of track.keyframes) {
            const transform = parseTransform(entry, `${name}.keyframes`, true);
            const at = getNumber(getRecord(entry, name).at, 0, 1, `${name}.keyframes.at`);

            if (at <= previous || ++frameCount > 128) {
                throw new TypeError(`Keyframe times must increase strictly; the complete animation allows at most 128 keyframes.`);
            }

            previous = at;

            part.keyframes.push({
                at: at,
                x: transform.x,
                y: transform.y,
                rotation: transform.rotation,
                scaleX: transform.scaleX,
                scaleY: transform.scaleY,
            });
        }

        const first = part.keyframes[0];
        const last = part.keyframes[part.keyframes.length - 1];

        if (first.at !== 0 || last.at !== 1 || !hasSameTransform(first, part.transform)) {
            throw new TypeError(`${name} must start at 0 with the part's static transform and end at 1.`);
        }

        if (iterations > 1 && !hasSameTransform(first, last)) {
            throw new TypeError(`${name} must end at its starting transform when iterations exceeds 1.`);
        }

        tracks.push({
            part: track.part,
            keyframes: part.keyframes,
        });
    }

    return {
        durationMs: durationMs,
        iterations: iterations,
        easing: value.easing,
        tracks: tracks,
    };
}

function hasSameTransform(a: PartigenPartTransform, b: PartigenPartTransform): boolean {
    return a.x === b.x && a.y === b.y && (a.rotation - b.rotation) % 360 === 0 && a.scaleX === b.scaleX && a.scaleY === b.scaleY;
}

function getTransformAt(part: PartigenPreparedPart, progress: number, easing: string): PartigenPartTransform {
    if (!part.keyframes.length) return part.transform;

    const frames = part.keyframes;

    if (progress >= 1) return frames[frames.length - 1];

    let end = 1;

    while (end < frames.length - 1 && frames[end].at < progress) end++;
    const a = frames[end - 1];
    const b = frames[end];
    const u = Math.max(0, (progress - a.at) / (b.at - a.at));
    const t = easing === "smoothstep" ? u * u * (3 - 2 * u) : u;

    return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        rotation: a.rotation + (b.rotation - a.rotation) * t,
        scaleX: a.scaleX + (b.scaleX - a.scaleX) * t,
        scaleY: a.scaleY + (b.scaleY - a.scaleY) * t,
    };
}

function getTransformMatrix(value: PartigenPartTransform, pivot: PartigenPoint): PartigenMatrix {
    const angle = value.rotation * Math.PI / 180;
    const a = Math.cos(angle) * value.scaleX;
    const b = Math.sin(angle) * value.scaleX;
    const c = -Math.sin(angle) * value.scaleY;
    const d = Math.cos(angle) * value.scaleY;

    return [a, b, c, d, value.x + pivot.x - a * pivot.x - c * pivot.y, value.y + pivot.y - b * pivot.x - d * pivot.y];
}

function getPointBounds(points: readonly PartigenPoint[]): PartigenBounds {
    const bounds = {
        left: Infinity,
        top: Infinity,
        right: -Infinity,
        bottom: -Infinity,
    };

    for (const point of points) {
        bounds.left = Math.min(bounds.left, point.x);
        bounds.top = Math.min(bounds.top, point.y);
        bounds.right = Math.max(bounds.right, point.x);
        bounds.bottom = Math.max(bounds.bottom, point.y);
    }

    return bounds;
}

/** Interval matrices conservatively enclose every intermediate pose, including nested rotations. */
function getSceneEnvelope(scene: PartigenPreparedScene): PartigenBounds {
    if (!scene.animation) {
        return getPartigenPartBounds(getPartigenSceneFrame(scene, 0));
    }

    const cuts = new Set<number>([0, 1]);

    for (const part of scene.parts) for (const frame of part.keyframes) cuts.add(frame.at);

    const times = [...cuts].sort(function (a, b) { return a - b; });
    const bounds = getPartigenPartBounds(getPartigenSceneFrame(scene, 0));
    const factor = 1.44 * scene.factor;

    for (let interval = 1; interval < times.length; interval++) {
        for (let step = 0; step < 8; step++) {
            const start = times[interval - 1] + (times[interval] - times[interval - 1]) * step / 8;
            const end = times[interval - 1] + (times[interval] - times[interval - 1]) * (step + 1) / 8;
            const matrices: PartigenIntervalMatrix[] = [];

            for (const part of scene.parts) {
                const a = getTransformAt(part, start, scene.animation?.easing ?? "linear");
                const b = getTransformAt(part, end, scene.animation?.easing ?? "linear");
                const cosine = getTrigRange(a.rotation, b.rotation, true);
                const sine = getTrigRange(a.rotation, b.rotation, false);
                const sx: PartigenInterval = [Math.min(a.scaleX, b.scaleX), Math.max(a.scaleX, b.scaleX)];
                const sy: PartigenInterval = [Math.min(a.scaleY, b.scaleY), Math.max(a.scaleY, b.scaleY)];
                const aa = getIntervalProduct(cosine, sx);
                const bb = getIntervalProduct(sine, sx);
                const cc = getIntervalProduct([-sine[1], -sine[0]], sy);
                const dd = getIntervalProduct(cosine, sy);
                let matrix: PartigenIntervalMatrix = [
                    aa,
                    bb,
                    cc,
                    dd,
                    getIntervalSum([Math.min(a.x, b.x) + part.pivot.x, Math.max(a.x, b.x) + part.pivot.x], getIntervalProduct(aa, [-part.pivot.x, -part.pivot.x]), getIntervalProduct(cc, [-part.pivot.y, -part.pivot.y])),
                    getIntervalSum([Math.min(a.y, b.y) + part.pivot.y, Math.max(a.y, b.y) + part.pivot.y], getIntervalProduct(bb, [-part.pivot.x, -part.pivot.x]), getIntervalProduct(dd, [-part.pivot.y, -part.pivot.y])),
                ];

                if (part.parent >= 0) {
                    const parent = matrices[part.parent];

                    matrix = [
                        getIntervalSum(getIntervalProduct(parent[0], matrix[0]), getIntervalProduct(parent[2], matrix[1])),
                        getIntervalSum(getIntervalProduct(parent[1], matrix[0]), getIntervalProduct(parent[3], matrix[1])),
                        getIntervalSum(getIntervalProduct(parent[0], matrix[2]), getIntervalProduct(parent[2], matrix[3])),
                        getIntervalSum(getIntervalProduct(parent[1], matrix[2]), getIntervalProduct(parent[3], matrix[3])),
                        getIntervalSum(getIntervalProduct(parent[0], matrix[4]), getIntervalProduct(parent[2], matrix[5]), parent[4]),
                        getIntervalSum(getIntervalProduct(parent[1], matrix[4]), getIntervalProduct(parent[3], matrix[5]), parent[5]),
                    ];
                }

                matrices.push(matrix);

                for (const path of part.paths) {
                    if (path.paint !== "body") continue;

                    const box = getPointBounds(path.points);
                    const x = getIntervalSum(getIntervalProduct(matrix[0], [box.left, box.right]), getIntervalProduct(matrix[2], [box.top, box.bottom]), matrix[4]);
                    const y = getIntervalSum(getIntervalProduct(matrix[1], [box.left, box.right]), getIntervalProduct(matrix[3], [box.top, box.bottom]), matrix[5]);

                    bounds.left = Math.min(bounds.left, (x[0] - 50) * factor);
                    bounds.right = Math.max(bounds.right, (x[1] - 50) * factor);
                    bounds.top = Math.min(bounds.top, (y[0] - 50) * factor);
                    bounds.bottom = Math.max(bounds.bottom, (y[1] - 50) * factor);
                }
            }
        }
    }

    return bounds;
}

function getIntervalProduct(a: PartigenInterval, b: PartigenInterval): PartigenInterval {
    const values = [a[0] * b[0], a[0] * b[1], a[1] * b[0], a[1] * b[1]];

    return [Math.min(...values), Math.max(...values)];
}

function getIntervalSum(...values: PartigenInterval[]): PartigenInterval {
    let minimum = 0;
    let maximum = 0;

    for (const value of values) {
        minimum += value[0];
        maximum += value[1];
    }

    return [minimum, maximum];
}

function getTrigRange(first: number, last: number, cosine: boolean): PartigenInterval {
    const low = Math.min(first, last) * Math.PI / 180;
    const high = Math.max(first, last) * Math.PI / 180;
    const project = cosine ? Math.cos : Math.sin;
    const values = [project(low), project(high)];
    const offset = cosine ? 0 : Math.PI / 2;

    for (let index = Math.ceil((low - offset) / Math.PI); offset + index * Math.PI <= high; index++) {
        values.push(index % 2 === 0 ? 1 : -1);
    }

    return [Math.min(...values), Math.max(...values)];
}
