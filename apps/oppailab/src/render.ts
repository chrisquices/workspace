import type { Point, Zone } from "./motion"

type Offset = [Point, Point]
type Regions = [Zone, Zone]
export type Draw = (zones: Regions, motion: Offset) => void

// Inverse sampling keeps the boundary pinned without opening gaps in a flat image.
// Normalizing the blend prevents a double pull where two zones overlap.
const fragment = `
precision highp float;
uniform sampler2D image;
uniform vec4 region[2];
uniform vec3 shift[2];
varying vec2 uv;

float weight(vec4 box, float feather) {
    float r = length((uv - box.xy) / box.zw);
    return 1.0 - smoothstep(1.0 - feather, 1.0, r);
}
void main() {
    float a = weight(region[0], shift[0].z);
    float b = weight(region[1], shift[1].z);
    vec2 delta = (a * shift[0].xy + b * shift[1].xy) / max(1.0, a + b);
    gl_FragColor = texture2D(image, uv - delta);
}`

const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
    gl_Position = vec4(position, 0.0, 1.0);
    uv = vec2(0.5 + 0.5 * position.x, 0.5 - 0.5 * position.y);
}`

export function createRenderer(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: true, depth: false })
    if (!gl) return softwareRenderer(canvas)

    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        gl.attachShader(program, shader)
        gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Unable to initialize the motion shader.")
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, "position")
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    const regions = gl.getUniformLocation(program, "region[0]")
    const shifts = gl.getUniformLocation(program, "shift[0]")
    const boxes = new Float32Array(8)
    const offsets = new Float32Array(6)
    const draw: Draw = (zones, motion) => {
        zones.forEach(({ x, y, width, height, feather }, i) => {
            boxes.set([x / 100, y / 100, width / 200, height / 200], i * 4)
            offsets.set([motion[i].x * width / 200, motion[i].y * height / 200, feather / 100], i * 3)
        })
        gl.uniform4fv(regions, boxes)
        gl.uniform3fv(shifts, offsets)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    return {
        limit: Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096),
        load(image: ImageBitmap) {
            canvas.width = image.width
            canvas.height = image.height
            gl.viewport(0, 0, image.width, image.height)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        },
        draw,
    }
}

// Browsers without hardware acceleration use the same radial falloff at a smaller resolution.
function softwareRenderer(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!
    let source: ImageData
    let frame: ImageData
    const draw: Draw = (zones, motion) => {
        const { width, height, data } = source
        const fields = zones.map((z, i) => {
            const rx = z.width * width / 200
            const ry = z.height * height / 200
            return {
                x: z.x * width / 100, y: z.y * height / 100, rx, ry,
                dx: motion[i].x * rx, dy: motion[i].y * ry, feather: z.feather / 100
            }
        })
        frame.data.set(data)
        for (let y = 0; y < height; y++) {
            if (fields.every(z => Math.abs(y - z.y) > z.ry)) continue
            for (let x = 0; x < width; x++) {
                let dx = 0, dy = 0, total = 0
                for (const z of fields) {
                    const r2 = ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2
                    if (r2 >= 1) continue
                    const t = Math.min(1, (1 - Math.sqrt(r2)) / z.feather)
                    const weight = t * t * (3 - 2 * t)
                    dx += z.dx * weight
                    dy += z.dy * weight
                    total += weight
                }
                if (!dx && !dy) continue
                const sx = Math.min(width - 1, Math.max(0, x - dx / Math.max(1, total)))
                const sy = Math.min(height - 1, Math.max(0, y - dy / Math.max(1, total)))
                const index = (Math.floor(sy) * width + Math.floor(sx)) * 4
                const right = sx < width - 1 ? 4 : 0
                const down = sy < height - 1 ? width * 4 : 0
                const fx = sx % 1, fy = sy % 1
                for (let c = 0; c < 4; c++) {
                    const p = index + c
                    frame.data[(y * width + x) * 4 + c] =
                        (data[p] * (1 - fx) + data[p + right] * fx) * (1 - fy) +
                        (data[p + down] * (1 - fx) + data[p + down + right] * fx) * fy
                }
            }
        }
        ctx.putImageData(frame, 0, 0)
    }
    return {
        limit: 1600,
        load(image: ImageBitmap) {
            canvas.width = image.width
            canvas.height = image.height
            ctx.drawImage(image, 0, 0)
            source = ctx.getImageData(0, 0, image.width, image.height)
            frame = ctx.createImageData(image.width, image.height)
        },
        draw,
    }
}
