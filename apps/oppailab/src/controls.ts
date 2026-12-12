import { button, byId } from "./dom"
import { clamp, defaults, presets, type Dynamics, type Setup, type Side, type Zone } from "./motion"

export function controls(onChange: () => void) {
    let setup = defaults()
    let side: Side = 0
    let target: Side | "both" = "both"
    let editing = false
    let aspect = 1
    let history = [structuredClone(setup)]
    let cursor = 0
    const updates: (() => void)[] = []
    const idle = byId<HTMLInputElement>("idle")
    const targets = () => target === "both" ? setup.dynamics : [setup.dynamics[target]]

    function commit() {
        if (JSON.stringify(setup) === JSON.stringify(history[cursor])) return
        history.length = cursor + 1
        history.push(structuredClone(setup))
        if (history.length > 80) history.shift()
        cursor = history.length - 1
        refresh()
    }
    function undo(delta: number) {
        cursor = clamp(cursor + delta, 0, history.length - 1)
        setup = structuredClone(history[cursor])
        refresh()
    }
    button("undo").onclick = () => undo(-1)
    button("redo").onclick = () => undo(1)
    button("reset").onclick = () => {
        const initial = defaults(aspect)
        if (editing) setup.zones = initial.zones
        else {
            setup.dynamics = initial.dynamics
            setup.idle = initial.idle
        }
        commit()
    }

    const presetButtons = document.querySelectorAll<HTMLButtonElement>("[data-preset]")
    const targetButtons = document.querySelectorAll<HTMLButtonElement>("[data-target]")
    const sideButtons = document.querySelectorAll<HTMLButtonElement>("[data-side]")
    const overlays = [0, 1].map(index => {
        const el = document.createElement("div")
        el.className = "zone"
        el.dataset.zone = String(index)
        el.innerHTML = "<b>" + (index ? "R" : "L") + "</b>" +
            ["n", "e", "s", "w"].map(handle => '<i data-handle="' + handle + '"></i>').join("")
        byId("overlays").append(el)
        return el
    })

    function refresh() {
        button("undo").disabled = cursor === 0
        button("redo").disabled = cursor === history.length - 1
        idle.checked = setup.idle.enabled
        targetButtons.forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.target === String(target))))
        presetButtons.forEach(btn => {
            const preset = presets[btn.dataset.preset!]
            const matches = targets().every(settings =>
                (Object.keys(preset) as (keyof Dynamics)[]).every(key => settings[key] === preset[key]))
            btn.setAttribute("aria-pressed", String(matches))
        })
        sideButtons.forEach(btn => btn.setAttribute("aria-pressed", String(Number(btn.dataset.side) === side)))
        overlays.forEach((el, index) => {
            const { x, y, width, height } = setup.zones[index]
            el.classList.toggle("selected", index === side)
            Object.assign(el.style, {
                left: x - width / 2 + "%", top: y - height / 2 + "%",
                width: width + "%", height: height + "%"
            })
        })
        updates.forEach(update => update())
        onChange()
    }

    function select(index: Side) {
        side = index
        refresh()
    }
    targetButtons.forEach(btn => btn.onclick = () => {
        target = btn.dataset.target === "both" ? "both" : Number(btn.dataset.target) as Side
        refresh()
    })
    sideButtons.forEach(btn => btn.onclick = () => select(Number(btn.dataset.side) as Side))
    presetButtons.forEach(btn => btn.onclick = () => {
        targets().forEach(settings => Object.assign(settings, presets[btn.dataset.preset!]))
        commit()
    })
    idle.onchange = () => {
        setup.idle.enabled = idle.checked
        commit()
    }

    function slider(group: string, title: string, read: () => number[], write: (value: number) => void,
                    min = 0, max = 100, step = 1, suffix = "%") {
        const label = document.createElement("label")
        const value = document.createElement("span")
        value.setAttribute("aria-hidden", "true")
        const input = document.createElement("input")
        input.type = "range"
        input.setAttribute("aria-label", title)
        input.min = String(min)
        input.max = String(max)
        input.step = String(step)
        input.oninput = () => {
            write(input.valueAsNumber)
            refresh()
        }
        input.onchange = commit
        label.append(title, value, input)
        byId(group).append(label)
        updates.push(() => {
            const [first, second] = read()
            const mixed = second !== undefined && second !== first
            input.value = String(first)
            input.disabled = group === "rhythm" && !idle.checked
            input.style.setProperty("--fill", (first - min) / (max - min) * 100 + "%")
            value.textContent = mixed ? "Mixed" : first.toFixed(step < 1 ? 1 : 0) + suffix
            input.setAttribute("aria-valuetext", value.textContent)
        })
    }
    for (const key of ["strength", "stiffness", "damping", "gravity"] as const) {
        slider("dynamics", key[0].toUpperCase() + key.slice(1),
            () => targets().map(item => item[key]), v => targets().forEach(item => item[key] = v))
    }
    slider("rhythm", "Speed", () => [setup.idle.speed], v => setup.idle.speed = v, 0.2, 3, 0.1, "×")
    slider("rhythm", "Amount", () => [setup.idle.amount], v => setup.idle.amount = v)
    for (const [key, name] of [["x", "Center X"], ["y", "Center Y"], ["width", "Width"], ["height", "Height"], ["feather", "Feather"]] as const) {
        const min = key === "feather" ? 45 : key === "width" || key === "height" ? 3 : 0
        slider(key === "feather" ? "softness" : "geometry", name, () => [setup.zones[side][key]],
            v => setup.zones[side][key] = v, min, 100, 0.1)
    }

    return {
        get data() { return setup },
        get side() { return side },
        get editing() { return editing },
        select, commit, refresh,
        load(ratio: number) {
            aspect = ratio
            setup.zones = defaults(ratio).zones
            side = 0
            target = "both"
            history = [structuredClone(setup)]
            cursor = 0
            refresh()
        },
        edit(enabled: boolean) {
            editing = enabled
            for (const id of ["overlays", "zones", "zonesTitle", "preview"]) byId(id).hidden = !enabled
            for (const id of ["physics", "physicsTitle", "bounce", "transport"]) byId(id).hidden = enabled
        }
    }
}

export function reshape(zone: Zone, initial: Zone, dx: number, dy: number, handle?: string) {
    switch (handle) {
        case "e": case "w":
            zone.width = clamp(initial.width + (handle === "e" ? 2 : -2) * dx, 3, 100)
            break
        case "s": case "n":
            zone.height = clamp(initial.height + (handle === "s" ? 2 : -2) * dy, 3, 100)
            break
        default:
            zone.x = clamp(initial.x + dx, 0, 100)
            zone.y = clamp(initial.y + dy, 0, 100)
    }
}
