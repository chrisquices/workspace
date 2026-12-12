import { button, byId } from "./dom"
import { clamp, type Point } from "./motion"

export function camera(canvas: HTMLCanvasElement) {
    const view = byId("view")
    const art = byId("art")
    let scale = 1
    let offset = { x: 0, y: 0 }

    function paint() {
        const width = scale * canvas.width
        const height = scale * canvas.height
        const w = view.clientWidth, h = view.clientHeight
        // Keep at least one edge within reach after panning or zooming.
        const maxX = Math.max(0, (width + w) / 2 - Math.min(90, width))
        const maxY = Math.max(0, (height + h) / 2 - Math.min(116, height))
        offset.x = clamp(offset.x, -maxX, maxX)
        offset.y = clamp(offset.y, -maxY, maxY)
        Object.assign(art.style, {
            left: (w - width) / 2 + offset.x + "px",
            top: (h - height) / 2 + offset.y + "px",
            width: width + "px", height: height + "px"
        })
        button("scale").textContent = Math.round(scale * 100) + "%"
    }

    function fit() {
        scale = Math.min((view.clientWidth - 32) / canvas.width, Math.max(60, view.clientHeight - 136) / canvas.height)
        offset = { x: 0, y: 0 }
        paint()
    }
    function zoom(factor: number, x = 0, y = 0) {
        const next = clamp(scale * factor, 0.025, 16)
        offset.x = x + (offset.x - x) * (next / scale)
        offset.y = y + (offset.y - y) * (next / scale)
        scale = next
        paint()
    }
    button("fit").onclick = fit
    button("scale").onclick = () => zoom(1 / scale)
    button("plus").onclick = () => zoom(1.25)
    button("minus").onclick = () => zoom(0.8)
    new ResizeObserver(fit).observe(view)
    view.addEventListener("wheel", event => {
        if (art.hidden) return
        event.preventDefault()
        const rect = view.getBoundingClientRect()
        zoom(Math.exp(-clamp(event.deltaY, -250, 250) * 0.002),
            event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2)
    }, { passive: false })

    return {
        fit,
        pan(dx: number, dy: number) {
            offset.x += dx
            offset.y += dy
            paint()
        },
        relative(event: PointerEvent): Point {
            const rect = art.getBoundingClientRect()
            return { x: 100 * (event.clientX - rect.left) / rect.width, y: 100 * (event.clientY - rect.top) / rect.height }
        }
    }
}
