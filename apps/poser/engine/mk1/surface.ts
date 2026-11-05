import {BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, Vector3} from 'three';

export type Weights = Record<string, number>;

interface Vertex {
    point: Vector3;
    weights: Weights;
}

export function blend(first: string, second: string, amount: number): Weights {
    return {[first]: 1 - amount, [second]: amount};
}

function average(vertices: Vertex[], factors?: number[]): Vertex {
    const point = new Vector3();
    const weights: Weights = {};

    for (const [index, vertex] of vertices.entries()) {
        const factor = factors?.[index] ?? 1 / vertices.length;
        point.addScaledVector(vertex.point, factor);

        for (const [bone, weight] of Object.entries(vertex.weights)) {
            weights[bone] = (weights[bone] ?? 0) + weight * factor;
        }
    }

    return {point: point, weights: weights};
}

function edgeKey(a: number, b: number): string {
    return a < b ? `${a}/${b}` : `${b}/${a}`;
}

export function wrap(index: number, length: number): number {
    return ((index % length) + length) % length;
}

/** A connected quad cage. Skin weights follow the same subdivision stencil as the surface. */
export class Surface {
    vertices: Vertex[] = [];
    faces: number[][] = [];

    vertex(point: Vector3, weights: Weights): number {
        return this.vertices.push({point: point, weights: weights}) - 1;
    }

    ring(count: number, make: (index: number, angle: number) => number): number[] {
        return Array.from({length: count}, function (_, index) {
            return make(index, index * Math.PI * 2 / count);
        });
    }

    bridge(a: number[], b: number[], omit?: (index: number) => boolean): void {
        if (a.length !== b.length) {
            throw new Error('Connected rings must have the same number of vertices.');
        }

        for (let index = 0; index < a.length; index++) {
            const next = (index + 1) % a.length;

            if (!omit?.(index)) {
                this.faces.push([a[index], a[next], b[next], b[index]]);
            }
        }
    }

    /** Perimeter of an opening left in a stack of rings, starting at the middle of its top edge. */
    socket(rows: number[][], top: number, bottom: number, center: number, half: number, direction = 1): number[] {
        const result: number[] = [];
        const step = Math.sign(bottom - top);
        const at = function (row: number, offset: number) {
            return rows[row][wrap(center + offset * direction, rows[row].length)];
        };

        for (let col = 0; col >= -half; col--) result.push(at(top, col));

        for (let row = top + step; row !== bottom; row += step) result.push(at(row, -half));

        for (let col = -half; col <= half; col++) result.push(at(bottom, col));

        for (let row = bottom - step; row !== top; row -= step) result.push(at(row, half));

        for (let col = half; col > 0; col--) result.push(at(top, col));

        return result;
    }

    fairJunctions(): void {
        const neighbors = this.vertices.map(function () {
            return new Set<number>();
        });

        for (const face of this.faces) {
            for (const [index, a] of face.entries()) {
                const b = face[(index + 1) % face.length];
                neighbors[a].add(b);
                neighbors[b].add(a);
            }
        }

        for (let step = 0; step < 4; step++) {
            const points = this.vertices.map(function (vertex) {
                return vertex.point.clone();
            });

            for (const [index, vertex] of this.vertices.entries()) {
                const p = points[index];
                const hip = Math.abs(p.x) < 0.22 ? Math.exp(-(((p.y - 0.892) / 0.061) ** 2)) : 0;
                const shoulder = Math.exp(-(((Math.abs(p.x) - 0.144) / 0.042) ** 2) - (((p.y - 1.253) / 0.047) ** 2));
                const fraction = 0.43 * Math.max(hip, shoulder);

                if (fraction < 0.01 || !neighbors[index].size) continue;

                const center = new Vector3();

                for (const id of neighbors[index]) center.add(points[id]);

                vertex.point.lerp(center.divideScalar(neighbors[index].size), fraction);
            }
        }
    }

    subdivide(): Surface {
        const result = new Surface();
        const vertices = this.vertices;
        const facePoints = this.faces.map(function (face) {
            return average(face.map(function (id) {
                return vertices[id];
            }));
        });
        const incident = vertices.map(function () {
            return {faces: [] as number[], neighbors: new Set<number>()};
        });
        const edges = new Map<string, {a: number; b: number; faces: number[]; point: number}>();

        for (const [faceIndex, face] of this.faces.entries()) {
            for (const [corner, a] of face.entries()) {
                const b = face[(corner + 1) % face.length];
                const key = edgeKey(a, b);
                const edge = edges.get(key) ?? {a: a, b: b, faces: [], point: -1};
                edge.faces.push(faceIndex);
                edges.set(key, edge);
                incident[a].faces.push(faceIndex);
                incident[a].neighbors.add(b);
                incident[b].neighbors.add(a);
            }
        }

        const corners = incident.map(function (links, index) {
            const n = links.faces.length;

            // Vertices inside the arm and thumb openings do not belong to the surface.
            if (!n) return -1;

            const neighbors = average([...links.neighbors].map(function (id) {
                return vertices[id];
            }));
            const centers = average(links.faces.map(function (id) {
                return facePoints[id];
            }));
            const vertex = average([vertices[index], neighbors, centers], [(n - 2) / n, 1 / n, 1 / n]);

            return result.vertex(vertex.point, vertex.weights);
        });

        for (const edge of edges.values()) {
            if (edge.faces.length !== 2) {
                throw new Error(`Open or overlapping surface at vertices ${edge.a}, ${edge.b}.`);
            }

            const vertex = average([vertices[edge.a], vertices[edge.b], facePoints[edge.faces[0]], facePoints[edge.faces[1]]]);
            edge.point = result.vertex(vertex.point, vertex.weights);
        }

        for (const [index, face] of this.faces.entries()) {
            const center = result.vertex(facePoints[index].point, facePoints[index].weights);

            for (const [corner, a] of face.entries()) {
                const b = face[(corner + 1) % face.length];
                const previous = face[wrap(corner - 1, face.length)];
                result.faces.push([corners[a], edges.get(edgeKey(a, b))!.point, center, edges.get(edgeKey(previous, a))!.point]);
            }
        }

        return result;
    }

    geometry(bones: Map<string, number>): BufferGeometry {
        const positions: number[] = [];
        const indices: number[] = [];
        const weights: number[] = [];

        for (const vertex of this.vertices) {
            positions.push(...vertex.point.toArray());
            const strongest = Object.entries(vertex.weights).sort(function (a, b) {
                return b[1] - a[1];
            }).slice(0, 4);
            const sum = strongest.reduce(function (total, item) {
                return total + item[1];
            }, 0);

            for (let slot = 0; slot < 4; slot++) {
                const item = strongest[slot];
                const id = item ? bones.get(item[0]) : 0;

                if (id === undefined) {
                    throw new Error(`Unknown skin bone ${item[0]}.`);
                }

                indices.push(id);
                weights.push(item ? item[1] / sum : 0);
            }
        }

        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
        geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
        geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
        geometry.setIndex(this.triangles());
        geometry.computeVertexNormals();

        return geometry;
    }

    /** Mirrored patches and branching sockets share edges. Orient the entire closed shell from one face. */
    private triangles(): number[] {
        const shared = new Map<string, {face: number; positive: boolean}[]>();
        const neighbors = this.faces.map(function () {
            return [] as {face: number; flip: boolean}[];
        });

        for (const [index, face] of this.faces.entries()) {
            for (const [corner, a] of face.entries()) {
                const b = face[(corner + 1) % face.length];
                const key = edgeKey(a, b);
                const adjacent = shared.get(key) ?? [];
                adjacent.push({face: index, positive: a < b});
                shared.set(key, adjacent);
            }
        }

        for (const [a, b] of shared.values()) {
            neighbors[a.face].push({face: b.face, flip: a.positive === b.positive});
            neighbors[b.face].push({face: a.face, flip: a.positive === b.positive});
        }

        const orientation = new Map<number, boolean>([[0, false]]);
        const queue = [0];

        for (let cursor = 0; cursor < queue.length; cursor++) {
            const id = queue[cursor];

            for (const link of neighbors[id]) {
                const flip = orientation.get(id) !== link.flip;

                if (!orientation.has(link.face)) {
                    orientation.set(link.face, flip);
                    queue.push(link.face);
                } else if (orientation.get(link.face) !== flip) {
                    throw new Error('Inconsistent surface winding.');
                }
            }
        }

        if (queue.length !== this.faces.length) {
            throw new Error('The mannequin surface must be connected.');
        }

        const result: number[] = [];
        const cross = new Vector3();
        let volume = 0;

        for (const [index, face] of this.faces.entries()) {
            const corners = orientation.get(index) ? [...face].reverse() : face;

            for (let k = 1; k + 1 < corners.length; k++) {
                const [a, b, c] = [corners[0], corners[k], corners[k + 1]];
                result.push(a, b, c);
                volume += this.vertices[a].point.dot(cross.crossVectors(this.vertices[b].point, this.vertices[c].point));
            }
        }

        if (volume < 0) result.reverse();

        return result;
    }
}
