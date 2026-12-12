import { button, byId, notify } from "./dom"

function download(data: Blob, name: string) {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(data)
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}

export function exportsFor(canvas: HTMLCanvasElement, startMotion: () => void) {
    const dialog = byId<HTMLDialogElement>("output")
    const stop = button("stop")
    const record = button("record")
    const type = typeof MediaRecorder !== "undefined" && typeof canvas.captureStream === "function" &&
        ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]
            .find(format => MediaRecorder.isTypeSupported(format))
    const format = type && type.startsWith("video/webm") ? "webm" : "mp4"
    const name = () => byId("name").textContent!.replace(/\.[^.]+$/, "") + "-motion."
    record.querySelector("span")!.textContent = type ? "Record " + format.toUpperCase() : "Recording unavailable"
    if (!type) {
        record.disabled = true
        byId("recordHint").textContent = "This browser can only export still frames."
    }

    button("export").onclick = () => {
        byId("size").textContent = canvas.width + " × " + canvas.height + " px · No controls or guides"
        dialog.showModal()
    }
    button("still").onclick = () => {
        const filename = name() + "png"
        dialog.close()
        canvas.toBlob(blob => blob ? download(blob, filename) : notify("Could not save this frame."))
    }

    record.onclick = () => {
        if (!type) return
        dialog.close()
        const duration = Number(byId<HTMLSelectElement>("duration").value)
        const chunks: Blob[] = []
        let stream: MediaStream | undefined
        let timer: number
        let failed = false
        function finish() {
            clearInterval(timer)
            stream?.getTracks().forEach(track => track.stop())
            stop.hidden = true
            for (const id of ["open", "edit", "export", "pan"]) button(id).disabled = false
        }
        try {
            stream = canvas.captureStream(30)
            const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 })
            recorder.ondataavailable = event => {
                if (event.data.size) chunks.push(event.data)
            }
            recorder.onerror = () => { failed = true }
            recorder.onstop = () => {
                finish()
                if (failed || !chunks.length) return notify("Recording failed. Try a smaller image.")
                download(new Blob(chunks, { type: recorder.mimeType }), name() + format)
            }
            recorder.start()
            startMotion()
            stop.hidden = false
            for (const id of ["open", "edit", "export", "pan"]) button(id).disabled = true
            const startTime = performance.now()
            const tick = () => {
                const remaining = Math.max(0, duration - (performance.now() - startTime) / 1000)
                stop.querySelector("time")!.textContent = remaining.toFixed(1) + " s"
                if (!remaining && recorder.state === "recording") recorder.stop()
            }
            tick()
            timer = window.setInterval(tick, 100)
            stop.onclick = () => { if (recorder.state === "recording") recorder.stop() }
        } catch {
            finish()
            notify("Could not start recording in this browser.")
        }
    }
}
