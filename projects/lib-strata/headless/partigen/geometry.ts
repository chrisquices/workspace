import type { PartigenPoint, PartigenPreparedShape, PartigenShapeTransition, PartigenTriangle } from "#headless/partigen/types.js";

/** Parse the data contract without touching an engine or renderer. */
export function parsePartigenShape(input: unknown): PartigenPreparedShape {
    let value = input;

    if (typeof value === "string") {
        if (value.length > 32768) {
            throw new TypeError(`Shape JSON must contain at most 32,768 characters.`);
        }

        try {
            value = JSON.parse(value);
        } catch {
            throw new TypeError(`Paste one valid JSON object without Markdown fences or surrounding text.`);
        }
    }

    const record = getRecord(value, "Shape instruction");

    if (record.schema !== "partigen-shape/1") {
        throw new TypeError(`schema must be "partigen-shape/1".`);
    }

    if (record.action === "unsupported" || record.action === "needs-input") {
        const field = record.action === "unsupported" ? "reason" : "question";

        validateKeys(record, ["schema", "action", field], "Shape instruction");

        if (typeof record[field] !== "string" || !record[field].trim() || record[field].length > 2000) {
            throw new TypeError(`${field} must be nonempty text of at most 2,000 characters.`);
        }

        throw new TypeError(`Shape author: ${record[field].replace(/[.!?]+$/, "")}.`);
    }

    validateKeys(record, ["schema", "action", "target", "transition"], "Shape instruction");

    if (record.action !== "morph") {
        throw new TypeError(`action must be "morph", "unsupported", or "needs-input".`);
    }

    const target = getRecord(record.target, "target");

    validateKeys(target, ["commands"], "target");

    const transition = parseTransition(record.transition);
    const points = parseOutline(target.commands);

    validateOutline(points);

    const outline: number[] = [];

    for (const point of points) {

        // The authored square maps to a 144-unit local body frame, preserving aspect ratio.
        point.x = (point.x - 50) * 1.44;
        point.y = (point.y - 50) * 1.44;

        outline.push(point.x, point.y);
    }

    return {
        outline: outline,
        points: points,
        transition: transition,
    };
}

/** Sample by triangle area so thin and concave shapes do not depend on rejection sampling. */
export function getPartigenShapeParticles(points: readonly PartigenPoint[], count: number): PartigenPoint[] {
    const triangles = getTriangles(points);
    const totalArea = triangles[triangles.length - 1].cumulativeArea;
    const particles: PartigenPoint[] = [];

    for (let index = 0; index < count; index++) {
        const area = (index + Math.random()) / count * totalArea;
        let low = 0;
        let high = triangles.length - 1;

        while (low < high) {
            const middle = (low + high) >>> 1;

            if (triangles[middle].cumulativeArea < area) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }

        const triangle = triangles[low];
        const first = Math.sqrt(Math.random());
        const second = Math.random();

        particles.push({
            x: (1 - first) * triangle.a.x + first * (1 - second) * triangle.b.x + first * second * triangle.c.x,
            y: (1 - first) * triangle.a.y + first * (1 - second) * triangle.b.y + first * second * triangle.c.y,
        });
    }

    return particles;
}

/** Match spatial partitions while retaining source particle identities. */
export function getPartigenParticleDestinations(source: readonly PartigenPoint[], target: PartigenPoint[]): PartigenPoint[] {
    const order = source.map(function (_, index) { return index; });
    const result: PartigenPoint[] = new Array(source.length);

    setPartition(order, target, 0);

    return result;

    function setPartition(indices: number[], destinations: PartigenPoint[], depth: number): void {
        if (indices.length === 1) {
            result[indices[0]] = destinations[0];
            return;
        }

        const axis = depth % 2 === 0 ? "x" : "y";

        indices.sort(function (a, b) { return source[a][axis] - source[b][axis]; });
        destinations.sort(function (a, b) { return a[axis] - b[axis]; });

        const middle = Math.floor(indices.length / 2);

        setPartition(indices.slice(0, middle), destinations.slice(0, middle), depth + 1);
        setPartition(indices.slice(middle), destinations.slice(middle), depth + 1);
    }
}

export function getRecord(value: unknown, name: string): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new TypeError(`${name} must be an object.`);
    }

    return value as Record<string, unknown>;
}

export function validateKeys(value: Record<string, unknown>, keys: string[], name: string): void {
    const actual = Object.keys(value);

    if (actual.length !== keys.length || keys.some(function (key) { return !Object.hasOwn(value, key); })) {
        throw new TypeError(`${name} must contain exactly these keys: ${keys.join(", ")}.`);
    }
}

export function parseTransition(input: unknown): PartigenShapeTransition {
    const value = getRecord(input, "transition");

    validateKeys(value, ["durationMs", "easing", "dispersion", "dissolveEnd", "assembleEnd"], "transition");

    const durationMs = getNumber(value.durationMs, 200, 5000, "transition.durationMs");

    if (!Number.isInteger(durationMs)) {
        throw new TypeError(`transition.durationMs must be an integer from 200 to 5000.`);
    }

    if (value.easing !== "linear" && value.easing !== "smoothstep") {
        throw new TypeError(`transition.easing must be "linear" or "smoothstep".`);
    }

    return {
        durationMs: durationMs,
        easing: value.easing,
        dispersion: getNumber(value.dispersion, 0, 0.5, "transition.dispersion"),
        dissolveEnd: getNumber(value.dissolveEnd, 0.1, 0.4, "transition.dissolveEnd"),
        assembleEnd: getNumber(value.assembleEnd, 0.6, 0.9, "transition.assembleEnd"),
    };
}

export function getNumber(value: unknown, minimum: number, maximum: number, name: string): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum
        || Math.abs(value * 1000 - Math.round(value * 1000)) > 0.0000001) {
        throw new TypeError(`${name} must be a finite number from ${minimum} to ${maximum}, with at most three decimal places.`);
    }

    return value;
}

export function parseOutline(input: unknown): PartigenPoint[] {
    if (!Array.isArray(input) || input.length < 4 || input.length > 64) {
        throw new TypeError(`target.commands must contain M, 2–62 drawing commands, and Z (4–64 commands total).`);
    }

    const points: PartigenPoint[] = [];

    for (let index = 0; index < input.length; index++) {
        const command: unknown = input[index];
        const name = `target.commands[${index}]`;

        if (!Array.isArray(command)) {
            throw new TypeError(`${name} must be a command array.`);
        }

        const operation: unknown = command[0];
        let expected;

        if (index === 0) {
            expected = ["M"];
        } else if (index === input.length - 1) {
            expected = ["Z"];
        } else {
            expected = ["L", "C"];
        }

        if (typeof operation !== "string" || !expected.includes(operation)) {
            throw new TypeError(`${name} must use ${expected.join(" or ")}.`);
        }

        let length;

        if (operation === "Z") {
            length = 1;
        } else if (operation === "C") {
            length = 7;
        } else {
            length = 3;
        }

        if (command.length !== length) {
            throw new TypeError(`${name} must contain exactly ${length} entries.`);
        }

        const coordinates: number[] = [];

        for (let offset = 1; offset < command.length; offset++) {
            coordinates.push(getNumber(command[offset], 0, 100, `${name}[${offset}]`));
        }

        if (operation === "C") {
            addCurve(points, points[points.length - 1],
                {
                    x: coordinates[0],
                    y: coordinates[1],
                }, {
                    x: coordinates[2],
                    y: coordinates[3],
                },
                {
                    x: coordinates[4],
                    y: coordinates[5],
                }, 0);
        } else if (operation !== "Z") {
            points.push({
                x: coordinates[0],
                y: coordinates[1],
            });
        }
    }

    if (getDistance(points[0], points[points.length - 1]) < 0.00000001) {
        points.pop();
    }

    return points;
}

function addCurve(points: PartigenPoint[], a: PartigenPoint, b: PartigenPoint, c: PartigenPoint, d: PartigenPoint, depth: number): void {
    if (points.length >= 2048) {
        throw new TypeError(`The outline is too complex; simplify the curves (maximum 2,048 flattened vertices).`);
    }

    const chord = getDistance(a, d);
    const length = getDistance(a, b) + getDistance(b, c) + getDistance(c, d);
    const distance = chord < 0.00000001 ? length : Math.max(Math.abs(getCross(a, d, b)), Math.abs(getCross(a, d, c))) / chord;

    if (distance <= 0.025 && length - chord <= 0.025) {
        points.push({
            x: d.x,
            y: d.y,
        });

        return;
    }

    if (depth >= 12) {
        throw new TypeError(`A curve is too complex at the supported precision; simplify its control points.`);
    }

    const ab = getMidpoint(a, b);
    const bc = getMidpoint(b, c);
    const cd = getMidpoint(c, d);
    const abc = getMidpoint(ab, bc);
    const bcd = getMidpoint(bc, cd);
    const middle = getMidpoint(abc, bcd);

    addCurve(points, a, ab, abc, middle, depth + 1);
    addCurve(points, middle, bcd, cd, d, depth + 1);
}

function getMidpoint(a: PartigenPoint, b: PartigenPoint): PartigenPoint {
    return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
    };
}

function getDistance(a: PartigenPoint, b: PartigenPoint): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function getCross(a: PartigenPoint, b: PartigenPoint, c: PartigenPoint): number {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function getArea(points: readonly PartigenPoint[]): number {
    let area = 0;

    for (let index = 0; index < points.length; index++) {
        const a = points[index];
        const b = points[(index + 1) % points.length];

        area += a.x * b.y - b.x * a.y;
    }

    return area / 2;
}

export function validateOutline(points: PartigenPoint[]): void {
    if (points.length < 3 || points.length > 2048 || Math.abs(getArea(points)) < 0.0001) {
        throw new TypeError(`The outline must enclose a resolvable area and contain 3–2,048 flattened vertices.`);
    }

    for (let index = 0; index < points.length; index++) {
        const a = points[index];
        const b = points[(index + 1) % points.length];
        const c = points[(index + 2) % points.length];

        if (getDistance(a, b) < 0.00000001 || (Math.abs(getCross(a, b, c)) < 0.00000001
            && (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0)) {
            throw new TypeError(`The outline must not contain zero-length or retraced edges.`);
        }

        for (let other = index + 2; other < points.length; other++) {
            if (index === 0 && other === points.length - 1) {
                continue;
            }

            if (hasIntersection(a, b, points[other], points[(other + 1) % points.length])) {
                throw new TypeError(`The outline must not cross, overlap, or touch itself.`);
            }
        }
    }
}

function hasIntersection(a: PartigenPoint, b: PartigenPoint, c: PartigenPoint, d: PartigenPoint): boolean {
    if (Math.max(a.x, b.x) < Math.min(c.x, d.x) - 0.00000001
        || Math.max(c.x, d.x) < Math.min(a.x, b.x) - 0.00000001
        || Math.max(a.y, b.y) < Math.min(c.y, d.y) - 0.00000001
        || Math.max(c.y, d.y) < Math.min(a.y, b.y) - 0.00000001) {
        return false;
    }

    const abC = getCross(a, b, c);
    const abD = getCross(a, b, d);
    const cdA = getCross(c, d, a);
    const cdB = getCross(c, d, b);

    return Math.min(abC, abD) <= 0.00000001 && Math.max(abC, abD) >= -0.00000001
        && Math.min(cdA, cdB) <= 0.00000001 && Math.max(cdA, cdB) >= -0.00000001;
}

export function getTriangles(input: readonly PartigenPoint[]): PartigenTriangle[] {
    const points = [...input];

    if (getArea(points) < 0) points.reverse();

    const triangles: PartigenTriangle[] = [];
    let cumulativeArea = 0;
    let checks = 0;

    while (points.length >= 3) {
        let removed = false;

        for (let index = 0; index < points.length; index++) {
            const previous = (index + points.length - 1) % points.length;
            const next = (index + 1) % points.length;
            const a = points[previous];
            const b = points[index];
            const c = points[next];
            const area = getCross(a, b, c) / 2;

            if (Math.abs(area) < 0.00000001) {
                points.splice(index, 1);

                removed = true;
                break;
            }

            if (area < 0) continue;

            let occupied = false;

            for (let candidate = 0; candidate < points.length; candidate++) {
                checks++;

                if (checks > 4000000) {
                    throw new TypeError(`The outline requires too much geometry processing; simplify its curves.`);
                }

                if (candidate === previous || candidate === index || candidate === next) {
                    continue;
                }

                const point = points[candidate];

                if (getCross(a, b, point) >= -0.00000001 && getCross(b, c, point) >= -0.00000001
                    && getCross(c, a, point) >= -0.00000001) {
                    occupied = true;
                    break;
                }
            }

            if (occupied) continue;

            cumulativeArea += area;

            triangles.push({
                a: a,
                b: b,
                c: c,
                cumulativeArea: cumulativeArea,
            });
            points.splice(index, 1);

            removed = true;
            break;
        }

        if (!removed) {
            throw new TypeError(`The outline cannot be filled reliably; remove touching or nearly overlapping edges.`);
        }
    }

    if (triangles.length === 0) {
        throw new TypeError(`The outline must enclose a resolvable area.`);
    }

    return triangles;
}
