import { controls, reshape } from "./controls"
import { button, byId, notify } from "./dom"
import { exportsFor } from "./export"
import { clamp, inside, localPoint, Spring, type Side } from "./motion"
import { createRenderer } from "./render"
import { camera } from "./view"

const canvas = byId<HTMLCanvasElement>("canvas")
const view = byId("view")
const file = byId<HTMLInputElement>("file")
const guide = byId<HTMLDialogElement>("guide")
const cameraView = camera(canvas)
const controlsPanel = controls(requestFrame)
let renderer = createRenderer(canvas)
let image: ImageBitmap | undefined
let springs = [new Spring(), new Spring()]
let phase = 0
let previous = 0
let paused = false
let pending = false
let loading = 0

function requestFrame() {
    if (pending || !image) return
    pending = true
    requestAnimationFrame(frame)
}

function frame(now: number) {
    pending = false
    const { dynamics, idle, zones } = controlsPanel.data
    if (controlsPanel.editing) {
        renderer.draw(zones, [{ x: 0, y: 0 }, { x: 0, y: 0 }])
        return
    }
    const dt = paused ? 0 : previous ? Math.min(0.05, (now - previous) / 1000) : 1 / 60
    previous = now
    phase += dt * 2.6 * idle.speed
    // A slight phase offset keeps the two oscillators independent at rest.
    renderer.draw(zones, [
        springs[0].step(dt, dynamics[0], idle, phase),
        springs[1].step(dt, dynamics[1], idle, phase + 0.14)
    ])
    const moving = springs.some(s => s.grip || Math.abs(s.vx) + Math.abs(s.vy) > 0.0001)
    // Keep feeding frames to MediaRecorder even when the springs have settled.
    if (!button("stop").hidden || (!paused && (moving || idle.enabled && idle.amount > 0))) requestFrame()
}

function pause(value: boolean) {
    paused = value
    previous = 0
    const [pauseIcon, playIcon] = button("pause").querySelectorAll("span")
    pauseIcon.hidden = paused
    playIcon.hidden = !paused
    button("pause").setAttribute("aria-label", paused ? "Resume motion" : "Pause motion")
    requestFrame()
}

function restore() {
    springs = [new Spring(), new Spring()]
    phase = 0
    previous = 0
    requestFrame()
}

function mode(id: "edit" | "play" | "pan") {
    if (button(id).disabled) return
    endPointer()
    view.dataset.mode = id
    for (const key of ["edit", "play", "pan"]) {
        button(key).setAttribute("aria-pressed", String(id === key))
    }
    if (id !== "pan") {
        controlsPanel.edit(id === "edit")
        restore()
        pause(false)
        document.querySelector(".scroll")!.scrollTop = 0
    }
    requestFrame()
}

function bounce() {
    if (controlsPanel.editing || view.dataset.mode === "pan") mode("play")
    pause(false)
    springs[0].kick(6.4)
    springs[1].kick(5.7)
}

button("edit").onclick = () => mode("edit")
button("play").onclick = () => mode("play")
button("pan").onclick = () => mode("pan")
button("pause").onclick = () => pause(!paused)
button("restore").onclick = restore
button("action").onclick = bounce
button("help").onclick = () => guide.showModal()
exportsFor(canvas, () => {
    if (controlsPanel.editing || view.dataset.mode === "pan") mode("play")
    pause(false)
    const { idle } = controlsPanel.data
    if (!idle.enabled || !idle.amount) bounce()
})

let pointer: { id: number, move: (event: PointerEvent) => void, end: (cancel: boolean) => void } | undefined
function endPointer(cancel = false) {
    const active = pointer
    pointer = undefined
    if (!active) return
    active.end(cancel)
    if (view.hasPointerCapture(active.id)) view.releasePointerCapture(active.id)
}

view.onpointerdown = event => {
    if (!image || pointer || (event.button !== 0 && event.button !== 1)) return
    const start = cameraView.relative(event)
    const zones = controlsPanel.data.zones
    const target = event.target as HTMLElement
    const index = target.closest<HTMLElement>("[data-zone]")?.dataset.zone
    const id = event.pointerId
    if (event.button === 1 || view.dataset.mode === "pan" || !target.closest("#art")) {
        let x = event.clientX, y = event.clientY
        pointer = {
            id,
            move(next) {
                cameraView.pan(next.clientX - x, next.clientY - y)
                x = next.clientX
                y = next.clientY
            },
            end() {}
        }
    } else if (controlsPanel.editing) {
        if (index === undefined) return
        const side = Number(index) as Side
        controlsPanel.select(side)
        const zone = zones[side]
        const initial = { ...zone }
        pointer = {
            id,
            move(next) {
                const point = cameraView.relative(next)
                reshape(zone, initial, point.x - start.x, point.y - start.y, target.dataset.handle)
                controlsPanel.refresh()
            },
            end(cancel) {
                if (cancel) {
                    Object.assign(zone, initial)
                    controlsPanel.refresh()
                } else controlsPanel.commit()
            }
        }
    } else {
        const hits = [0, 1].filter(i => inside(start, zones[i]))
        if (!hits.length) {
            notify("Tap inside a motion zone. Use Edit zones to see their positions.")
            return
        }
        const distance = (i: number) => {
            const p = localPoint(start, zones[i])
            return Math.hypot(p.x, p.y)
        }
        const side = hits.sort((a, b) => distance(a) - distance(b))[0]
        const zone = zones[side]
        const origin = localPoint(start, zone)
        const spring = springs[side]
        let dragged = false
        pause(false)
        pointer = {
            id,
            move(next) {
                if (Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) < 3 && !dragged) return
                dragged = true
                const point = localPoint(cameraView.relative(next), zone)
                spring.grip = {
                    x: clamp(point.x - origin.x, -0.45, 0.45),
                    y: clamp(point.y - origin.y, -0.45, 0.45)
                }
                requestFrame()
            },
            end(cancel) {
                spring.grip = undefined
                if (!cancel && !dragged) spring.kick(5.5)
                requestFrame()
            }
        }
    }
    view.setPointerCapture(id)
    event.preventDefault()
}
view.onpointermove = event => { if (event.pointerId === pointer?.id) pointer.move(event) }
view.onpointerup = event => { if (event.pointerId === pointer?.id) endPointer() }
view.onlostpointercapture = view.onpointercancel = event => {
    if (event.pointerId === pointer?.id) endPointer(true)
}

async function openImage(source?: File) {
    if (!source || !button("stop").hidden) return
    if (!["image/png", "image/jpeg", "image/webp"].includes(source.type)) return notify("Choose a PNG, JPG or WebP image.")
    if (source.size > 40 * 1024 * 1024) return notify("Choose an image smaller than 40 MB.")
    const attempt = ++loading
    button("export").disabled = true
    try {
        let bitmap = await createImageBitmap(source, { premultiplyAlpha: "premultiply" })
        const ratio = Math.min(1, renderer.limit / Math.max(bitmap.width, bitmap.height))
        if (ratio < 1) {
            const original = bitmap
            try {
                bitmap = await createImageBitmap(original, {
                    resizeWidth: Math.max(1, Math.round(original.width * ratio)),
                    resizeHeight: Math.max(1, Math.round(original.height * ratio)),
                    resizeQuality: "high",
                    premultiplyAlpha: "premultiply"
                })
            } finally {
                original.close()
            }
        }
        if (attempt !== loading || !button("stop").hidden) {
            bitmap.close()
            return
        }
        endPointer(true)
        renderer.load(bitmap)
        image?.close()
        image = bitmap
        byId("empty").hidden = true
        for (const id of ["fileInfo", "tools", "art"]) byId(id).hidden = false
        byId("name").textContent = source.name || "Pasted image"
        byId("resolution").textContent = bitmap.width + " × " + bitmap.height
        button("action").disabled = false
        controlsPanel.load(bitmap.width / bitmap.height)
        cameraView.fit()
        mode("edit")
        byId("notice").hidden = true
        if (ratio < 1) notify("Resized to " + bitmap.width + " × " + bitmap.height + " for this browser.")
    } catch {
        if (attempt === loading) notify("Couldn’t read this image. Try another PNG, JPG or WebP.")
    } finally {
        if (attempt === loading) button("export").disabled = !image
    }
}

button("open").onclick = button("browse").onclick = () => file.click()
file.onchange = () => {
    void openImage(file.files?.[0])
    file.value = ""
}
window.ondragover = event => {
    event.preventDefault()
    if (button("stop").hidden && event.dataTransfer?.types.includes("Files")) byId("drop").hidden = false
}
window.ondragleave = event => { if (!event.relatedTarget) byId("drop").hidden = true }
window.ondrop = event => {
    event.preventDefault()
    byId("drop").hidden = true
    if (!document.querySelector("dialog[open]")) void openImage(event.dataTransfer?.files[0])
}
window.addEventListener("paste", event => {
    if (document.querySelector("dialog[open]")) return
    const pasted = event.clipboardData?.files[0]
    if (!pasted) return
    event.preventDefault()
    void openImage(pasted)
})
canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault()
    pause(true)
    notify("Graphics interrupted. Waiting for the browser to reconnect.")
})
canvas.addEventListener("webglcontextrestored", () => {
    renderer = createRenderer(canvas)
    if (image) renderer.load(image)
    requestFrame()
})

if (/Mac|iPhone|iPad/.test(navigator.platform)) byId("modifier").textContent = "⌘"
window.onkeydown = event => {
    if (document.querySelector("dialog[open]") || event.altKey) return
    const key = event.key.toLowerCase()
    if (event.metaKey || event.ctrlKey) {
        if (key !== "z") return
        event.preventDefault()
        if (!pointer) button(event.shiftKey ? "redo" : "undo").click()
        return
    }
    if (key === "?") return guide.showModal()
    if (!image || pointer) return
    if (event.target instanceof HTMLInputElement && key === " ") return
    if (key === " " && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return
    const shortcuts: Record<string, string> = {
        e: "edit", i: "play", h: "pan", " ": "action", "0": "fit", "+": "plus", "=": "plus", "-": "minus"
    }
    if (!controlsPanel.editing) shortcuts.p = "pause"
    const id = shortcuts[key]
    if (!id) return
    event.preventDefault()
    button(id).click()
}
controlsPanel.refresh()
