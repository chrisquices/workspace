import type {CameraState, Pose, RigDefinition, Vector, WorkspaceDocument} from '#poser/engine/types.ts';

export function record(value: unknown, label: string): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new TypeError(`${label} must be an object.`);
    }

    return value as Record<string, unknown>;
}

export function finite(value: unknown, label: string, min = -100000, max = 100000): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
        throw new TypeError(`${label} must be a finite number between ${min} and ${max}.`);
    }

    return value;
}

export function tuple(value: unknown, size: number, label: string): number[] {
    if (!Array.isArray(value) || value.length !== size) {
        throw new TypeError(`${label} must contain exactly ${size} numbers.`);
    }

    return value.map(function (entry) {
        return finite(entry, label);
    });
}

export function vector(value: unknown, label: string): Vector {
    return tuple(value, 3, label) as Vector;
}

export function identifier(value: unknown, label: string): string {
    if (typeof value !== 'string' || !value.trim() || value.length > 256) {
        throw new TypeError(`${label} must be a nonempty string of at most 256 characters.`);
    }

    return value;
}

function array(value: unknown, label: string, limit = 2048): unknown[] {
    if (!Array.isArray(value) || value.length > limit) {
        throw new TypeError(`${label} must be an array with at most ${limit} entries.`);
    }

    return value;
}

function unique(entries: {id: string}[], label: string): void {
    if (new Set(entries.map(function (entry) {
        return entry.id;
    })).size !== entries.length) {
        throw new TypeError(`${label} must contain unique identifiers.`);
    }
}

function rotation(value: unknown, label: string): [number, number, number, number] {
    const result = tuple(value, 4, label);
    const length = Math.hypot(...result);

    if (Math.abs(length - 1) > 0.001) {
        throw new TypeError(`${label} must be a unit quaternion.`);
    }

    return result.map(function (entry) {
        return entry / length;
    }) as [number, number, number, number];
}

export function parsePose(input: unknown): Pose {
    const data = record(input, 'Pose');

    if (data.format !== 'poser-pose/1') {
        throw new TypeError('Pose format must be poser-pose/1.');
    }

    const root = record(data.root, 'Pose root');
    const scale = vector(root.scale, 'Root scale');

    if (scale.some(function (value) {
        return value <= 0;
    })) {
        throw new TypeError('Root scale must be positive.');
    }

    const bones = array(data.bones, 'Bones').map(function (input) {
        const item = record(input, 'Bone');

        return {id: identifier(item.id, 'Bone id'), rotation: rotation(item.rotation, 'Bone rotation')};
    });
    const morphs = array(data.morphs, 'Morphs').map(function (input) {
        const item = record(input, 'Morph');

        return {id: identifier(item.id, 'Morph id'), value: finite(item.value, 'Morph value')};
    });
    const targets = array(data.targets, 'Targets', 128).map(function (input) {
        const item = record(input, 'Target');

        if (typeof item.enabled !== 'boolean') {
            throw new TypeError('Target enabled must be a boolean.');
        }

        return {id: identifier(item.id, 'Target id'), position: vector(item.position, 'Target position'),
            pole: vector(item.pole, 'Target pole'), enabled: item.enabled};
    });
    unique(bones, 'Bones');
    unique(morphs, 'Morphs');
    unique(targets, 'Targets');

    return {format: 'poser-pose/1', model: identifier(data.model, 'Pose model'), root: {
        position: vector(root.position, 'Root position'), rotation: rotation(root.rotation, 'Root rotation'), scale: scale,
    }, bones: bones, morphs: morphs, targets: targets};
}

export function parseRig(input: unknown): RigDefinition {
    const data = record(input, 'Rig');

    if (data.format !== 'poser-rig/1') {
        throw new TypeError('Rig format must be poser-rig/1.');
    }

    const limits: RigDefinition['limits'] = {};

    for (const [id, value] of Object.entries(record(data.limits, 'Joint limits'))) {
        const limit = record(value, 'Joint limit');
        const min = vector(limit.min, 'Minimum angles');
        const max = vector(limit.max, 'Maximum angles');

        if (min.some(function (value, index) {
            return value < -180 || max[index] > 180 || value > max[index];
        })) {
            throw new TypeError('Joint limits must be ordered within -180 to 180 degrees.');
        }

        Object.defineProperty(limits, id, {value: {min: min, max: max}, enumerable: true, configurable: true, writable: true});
    }

    const chains = array(data.chains, 'Chains', 128).map(function (value) {
        const chain = record(value, 'Chain');
        const hingeAxis = chain.hingeAxis === undefined ? undefined : vector(chain.hingeAxis, 'Chain hinge axis');

        if (hingeAxis && Math.hypot(...hingeAxis) < 0.00001) {
            throw new TypeError('A chain hinge axis must have a direction.');
        }

        return {id: identifier(chain.id, 'Chain id'), label: identifier(chain.label, 'Chain label'),
            root: identifier(chain.root, 'Chain root'), middle: identifier(chain.middle, 'Chain middle'),
            end: identifier(chain.end, 'Chain end'), pole: vector(chain.pole, 'Chain pole'), ...(hingeAxis ? {hingeAxis: hingeAxis} : {})};
    });
    const correctives = array(data.correctives, 'Correctives').map(function (value) {
        const item = record(value, 'Corrective');

        if (!['x', 'y', 'z'].includes(item.axis as string)) {
            throw new TypeError('Corrective axis must be x, y, or z.');
        }

        const from = finite(item.from, 'Corrective start angle', -180, 180);
        const to = finite(item.to, 'Corrective end angle', -180, 180);

        if (from === to) {
            throw new TypeError('Corrective angles must differ.');
        }

        return {id: identifier(item.id, 'Corrective id'), bone: identifier(item.bone, 'Corrective bone'),
            morph: identifier(item.morph, 'Corrective morph'), axis: item.axis as 'x' | 'y' | 'z', from: from, to: to};
    });
    unique(chains, 'Chains');
    unique(correctives, 'Correctives');

    return {format: 'poser-rig/1', model: identifier(data.model, 'Rig model'), limits: limits, chains: chains, correctives: correctives};
}

export function parseCamera(input: unknown): CameraState {
    const data = record(input, 'Camera');

    if (data.projection !== 'perspective' && data.projection !== 'orthographic') {
        throw new TypeError('Camera projection must be perspective or orthographic.');
    }

    const position = vector(data.position, 'Camera position');
    const target = vector(data.target, 'Camera target');

    if (Math.hypot(...position.map(function (value, index) {
        return value - target[index];
    })) < 0.0001) {
        throw new TypeError('Camera position must differ from its target.');
    }

    return {projection: data.projection, position: position, target: target,
        fov: finite(data.fov, 'Camera field of view', 10, 100), span: finite(data.span, 'Camera span', 0.0001, 100000)};
}

export function parseDocument(input: unknown): WorkspaceDocument {
    const data = record(input, 'Scene');

    if (data.format !== 'poser-scene/1') {
        throw new TypeError('Scene format must be poser-scene/1.');
    }

    return {format: 'poser-scene/1', model: identifier(data.model, 'Scene model'),
        rig: parseRig(data.rig), pose: parsePose(data.pose), camera: parseCamera(data.camera)};
}
