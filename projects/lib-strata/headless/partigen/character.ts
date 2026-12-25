import { createMergedProperties } from "#headless/core/merge-properties.js";
import { getNumber, getRecord, validateKeys } from "#headless/partigen/geometry.js";
import { getPartigenMatrixProduct, getPartigenSceneFrame, parsePartigenScene } from "#headless/partigen/scene.js";
import type { PartigenCharacterAbilities, PartigenMatrix, PartigenPoint, PartigenPreparedCharacter, PartigenPreparedScene, PartigenRenderPart } from "#headless/partigen/types.js";

/** Character assets and legacy shape instructions share the same geometry compiler. */
export function parsePartigenDefinition(input: unknown): PartigenPreparedScene {
    let value = input;

    if (typeof value === "string") {
        if (value.length > 524288) {
            throw new TypeError(`Character JSON must contain at most 524,288 characters.`);
        }

        try {
            value = JSON.parse(value);
        } catch {
            throw new TypeError(`Paste one valid JSON object without Markdown fences or surrounding text.`);
        }
    }

    const record = getRecord(value, "Definition");

    if (record.schema !== "partigen-character/1") {
        return parsePartigenScene(input);
    }

    validateKeys(record, ["schema", "id", "label", "model", "expressions", "abilities"], "Character");

    const id = getIdentifier(record.id, "Character id");
    const label = getLabel(record.label, "Character label");
    const model = getRecord(record.model, "model");

    if (model.schema !== "partigen-shape/2" || model.animation !== undefined) {
        throw new TypeError(`model must be a partigen-shape/2 drawing without an automatic timeline.`);
    }

    const scene = parsePartigenScene(model);
    const rawParts = getRecord(model.target, "model.target").parts as Record<string, unknown>[];
    const names = scene.parts.map(function (part) { return part.id; });
    const abilities = parseAbilities(record.abilities, names);

    if (!Array.isArray(record.expressions) || record.expressions.length > 16) {
        throw new TypeError(`expressions must be an array of at most 16 authored poses.`);
    }

    const expressions: PartigenPreparedCharacter["expressions"] = [];
    const scenes = [scene];
    const used = new Set<string>();

    for (const raw of record.expressions) {
        const entry = getRecord(raw, "Expression");

        validateKeys(entry, ["id", "label", "durationMs", "easing", "parts"], "Expression");

        const expressionId = getIdentifier(entry.id, "Expression id");

        if (used.has(expressionId)) {
            throw new TypeError(`Expression IDs must be unique.`);
        }

        used.add(expressionId);

        if (entry.easing !== "linear" && entry.easing !== "smoothstep") {
            throw new TypeError(`Expression easing must be linear or smoothstep.`);
        }

        if (!Array.isArray(entry.parts) || entry.parts.length < 1 || entry.parts.length > names.length) {
            throw new TypeError(`Expression parts must contain 1–${names.length} unique part overrides.`);
        }

        const patches = new Map<number, Record<string, unknown>>();

        for (const rawPatch of entry.parts) {
            const patch = getRecord(rawPatch, "Expression part");
            const keys = ["part"];

            if (patch.paths !== undefined) {
                keys.push("paths");
            }

            if (patch.transform !== undefined) {
                keys.push("transform");
            }

            validateKeys(patch, keys, "Expression part");

            const index = typeof patch.part === "string" ? names.indexOf(patch.part) : -1;

            if (index < 0 || patches.has(index) || keys.length === 1) {
                throw new TypeError(`Each expression override must reference a unique existing part and provide paths or transform.`);
            }

            patches.set(index, patch);
        }

        const parts = rawParts.map(function (part, index) {
            const patch = patches.get(index);

            const result = createMergedProperties(part);

            if (patch?.paths !== undefined) {
                result.paths = patch.paths;
            }

            if (patch?.transform !== undefined) {
                result.transform = patch.transform;
            }

            return result;
        });
        const prepared = parsePartigenScene(createMergedProperties(model, {
            target: {
                parts: parts,
            },
        }));

        for (let index = 0; index < scene.parts.length; index++) {
            const basePaths = scene.parts[index].paths;
            const nextPaths = prepared.parts[index].paths;

            if (nextPaths.length !== basePaths.length || nextPaths.some(function (path, pathIndex) { return path.paint !== basePaths[pathIndex].paint || path.color !== basePaths[pathIndex].color; })) {
                throw new TypeError(`Expression paths must preserve the base path count, colors, paint order, and part structure for smooth interpolation.`);
            }
        }

        scenes.push(prepared);

        scene.bounds = {
            left: Math.min(scene.bounds.left, prepared.bounds.left),
            top: Math.min(scene.bounds.top, prepared.bounds.top),
            right: Math.max(scene.bounds.right, prepared.bounds.right),
            bottom: Math.max(scene.bounds.bottom, prepared.bounds.bottom),
        };

        expressions.push({
            id: expressionId,
            label: getLabel(entry.label, "Expression label"),
            durationMs: getNumber(entry.durationMs, 80, 2000, "Expression durationMs"),
            easing: entry.easing,
            frame: [],
        });
    }

    // Align contour samples once, so arbitrary curved poses blend without resampling every frame.
    let vertices = 0;

    for (let part = 0; part < scene.parts.length; part++) {
        for (let path = 0; path < scene.parts[part].paths.length; path++) {
            const count = Math.max(...scenes.map(function (candidate) { return candidate.parts[part].paths[path].points.length; }));

            vertices += count;

            if (vertices > 4096) {
                throw new TypeError(`Aligned character poses must stay within 4,096 vertices.`);
            }

            const base = scene.parts[part].paths[path].points;
            const identical = scenes.every(function (candidate) {
                const points = candidate.parts[part].paths[path].points;

                return points.length === base.length && points.every(function (point, index) { return point.x === base[index].x && point.y === base[index].y; });
            });

            if (identical) continue;

            for (const candidate of scenes) {
                candidate.parts[part].paths[path].points = getContourSamples(candidate.parts[part].paths[path].points, count);
            }
        }
    }

    expressions.forEach(function (entry, index) { entry.frame = getPartigenSceneFrame(scenes[index + 1], 0); });

    const base = getPartigenSceneFrame(scene, 0);
    const frames = [base, ...expressions.map(function (entry) { return entry.frame; })];

    // Include crossed pose/geometry combinations: their convex hull bounds the in-place blend.
    // Also reserve room for declared gaze offsets and compression around authored blink pivots.
    for (const frame of frames) {
        for (let index = 0; index < scene.parts.length; index++) {
            const definition = scene.parts[index];
            const follows = abilities.attention?.parts.includes(definition.id) ?? false;
            const marginX = follows ? abilities.attention!.range[0] * 1.44 * scene.factor : 0;
            const marginY = follows ? abilities.attention!.range[1] * 1.44 * scene.factor : 0;
            const matrices = [frame[index].matrix];

            if (abilities.blink?.parts.includes(definition.id)) {
                matrices.push(getPartigenMatrixProduct(frame[index].matrix, [1, 0, 0, 0.06, 0, definition.pivot.y * 0.94]));
            }

            for (const other of frames) {
                for (const path of other[index].paths) {
                    if (path.paint !== "body") continue;

                    for (const matrix of matrices) {
                        for (const point of path.points) {
                            const x = point.x * matrix[0] + point.y * matrix[2] + matrix[4];
                            const y = point.x * matrix[1] + point.y * matrix[3] + matrix[5];

                            scene.bounds.left = Math.min(scene.bounds.left, x - marginX);
                            scene.bounds.right = Math.max(scene.bounds.right, x + marginX);
                            scene.bounds.top = Math.min(scene.bounds.top, y - marginY);
                            scene.bounds.bottom = Math.max(scene.bounds.bottom, y + marginY);
                        }
                    }
                }
            }
        }
    }

    scene.character = {
        id: id,
        label: label,
        abilities: abilities,
        base: base,
        expressions: expressions,
    };
    return scene;
}

export function getPartigenBlendedFrame(from: readonly PartigenRenderPart[], to: readonly PartigenRenderPart[], progress: number): PartigenRenderPart[] {
    if (progress >= 1) return [...to];

    return to.map(function (part, index) {
        const source = from[index];

        return {
            matrix: part.matrix.map(function (value, axis) { return source.matrix[axis] + (value - source.matrix[axis]) * progress; }) as PartigenMatrix,
            paths: part.paths.map(function (path, pathIndex) {
                const previous = source.paths[pathIndex];

                if (path.points === previous.points) {
                    return path;
                }

                return {
                    paint: path.paint,
                    color: path.color,
                    points: path.points.map(function (point, pointIndex) {
                        const start = previous.points[pointIndex];

                        return {
                            x: start.x + (point.x - start.x) * progress,
                            y: start.y + (point.y - start.y) * progress,
                        };
                    }),
                };
            }),
        };
    });
}

function getContourSamples(points: readonly PartigenPoint[], count: number): PartigenPoint[] {
    const lengths = points.map(function (point, index) {
        const next = points[(index + 1) % points.length];

        return Math.hypot(next.x - point.x, next.y - point.y);
    });
    const perimeter = lengths.reduce(function (total, length) { return total + length; }, 0);
    const result: PartigenPoint[] = [];
    let edge = 0;
    let distance = 0;

    for (let index = 0; index < count; index++) {
        const target = index / count * perimeter;

        while (edge < points.length - 1 && distance + lengths[edge] < target) distance += lengths[edge++];
        const fraction = lengths[edge] === 0 ? 0 : (target - distance) / lengths[edge];
        const start = points[edge];
        const end = points[(edge + 1) % points.length];

        result.push({
            x: start.x + (end.x - start.x) * fraction,
            y: start.y + (end.y - start.y) * fraction,
        });
    }

    return result;
}

function getIdentifier(value: unknown, name: string): string {
    if (typeof value !== "string" || !/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(value)) {
        throw new TypeError(`${name} must be a 1–48 character identifier starting with a letter.`);
    }

    return value;
}

function getLabel(value: unknown, name: string): string {
    if (typeof value !== "string" || !value.trim() || value.length > 80) {
        throw new TypeError(`${name} must contain 1–80 characters.`);
    }

    return value;
}

function getPartReferences(value: unknown, names: string[], name: string): string[] {
    if (!Array.isArray(value) || value.length < 1 || value.length > names.length
        || value.some(function (id) { return typeof id !== "string" || !names.includes(id); }) || new Set(value).size !== value.length) {
        throw new TypeError(`${name} must contain unique existing part IDs.`);
    }

    return [...value];
}

function parseAbilities(input: unknown, names: string[]): PartigenCharacterAbilities {
    const record = getRecord(input, "abilities");
    const optional = ["blink", "attention", "breathing"].filter(function (key) { return record[key] !== undefined; });

    validateKeys(record, ["move", "bounce", ...optional], "abilities");

    if (typeof record.move !== "boolean" || typeof record.bounce !== "boolean") {
        throw new TypeError(`abilities.move and abilities.bounce must be booleans.`);
    }

    const abilities: PartigenCharacterAbilities = {
        move: record.move,
        bounce: record.bounce,
    };

    if (record.blink !== undefined) {
        const blink = getRecord(record.blink, "abilities.blink");

        validateKeys(blink, ["parts", "durationMs", "automatic", "intervalMs"], "abilities.blink");

        if (typeof blink.automatic !== "boolean" || !Array.isArray(blink.intervalMs) || blink.intervalMs.length !== 2) {
            throw new TypeError(`blink must provide an automatic boolean and intervalMs [minimum, maximum].`);
        }

        const minimum = getNumber(blink.intervalMs[0], 500, 60000, "blink minimum interval");
        const maximum = getNumber(blink.intervalMs[1], minimum, 60000, "blink maximum interval");

        abilities.blink = {
            parts: getPartReferences(blink.parts, names, "blink.parts"),
            durationMs: getNumber(blink.durationMs, 100, 1000, "blink.durationMs"),
            automatic: blink.automatic,
            intervalMs: [minimum, maximum],
        };
    }

    if (record.attention !== undefined) {
        const attention = getRecord(record.attention, "abilities.attention");

        validateKeys(attention, ["parts", "range"], "abilities.attention");

        if (!Array.isArray(attention.range) || attention.range.length !== 2) {
            throw new TypeError(`attention.range must be [horizontal, vertical] authoring units.`);
        }

        abilities.attention = {
            parts: getPartReferences(attention.parts, names, "attention.parts"),
            range: [getNumber(attention.range[0], 0, 10, "attention horizontal range"), getNumber(attention.range[1], 0, 10, "attention vertical range")],
        };
    }

    if (record.breathing !== undefined) {
        const breathing = getRecord(record.breathing, "abilities.breathing");

        validateKeys(breathing, ["periodMs", "amplitude"], "abilities.breathing");

        abilities.breathing = {
            periodMs: getNumber(breathing.periodMs, 1000, 20000, "breathing.periodMs"),
            amplitude: getNumber(breathing.amplitude, 0, 0.05, "breathing.amplitude"),
        };
    }

    return abilities;
}
