export type Point = { x: number, y: number }
export type Side = 0 | 1
export type Zone = Point & { width: number, height: number, feather: number }
export type Dynamics = { strength: number, stiffness: number, damping: number, gravity: number }
export type Rhythm = { enabled: boolean, speed: number, amount: number }
export type Setup = {
    zones: [Zone, Zone]
    dynamics: [Dynamics, Dynamics]
    idle: Rhythm
}

export const presets: Record<string, Dynamics> = {
    Soft: { strength: 45, stiffness: 22, damping: 56, gravity: 45 },
    Natural: { strength: 65, stiffness: 48, damping: 38, gravity: 50 },
    Bouncy: { strength: 88, stiffness: 76, damping: 21, gravity: 60 },
}
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function defaults(aspect = 1): Setup {
    // Geometry is stored as percentages of the original axes, independent of zoom.
    const width = clamp(36 / aspect, 3, 36)
    const height = clamp(36 * aspect, 3, 36)
    const zone = (sign: number) => ({
        x: 50 + sign * width * 0.48, y: 60, width, height, feather: 70
    })
    return {
        zones: [zone(-1), zone(1)],
        dynamics: [{ ...presets.Natural }, { ...presets.Natural }],
        idle: { enabled: !matchMedia("(prefers-reduced-motion: reduce)").matches, speed: 1, amount: 35 },
    }
}

export function localPoint(point: Point, zone: Zone): Point {
    return { x: 2 * (point.x - zone.x) / zone.width, y: 2 * (point.y - zone.y) / zone.height }
}

export function inside(point: Point, zone: Zone): boolean {
    const { x, y } = localPoint(point, zone)
    return x * x + y * y <= 1
}

// Displacements are in fractions of a zone radius, so response scales with the artwork.
export class Spring {
    x = 0
    y = 0
    vx = 0
    vy = 0
    grip: Point | undefined

    kick(power: number) {
        this.vy -= power
    }

    step(dt: number, dynamics: Dynamics, idle: Rhythm, phase: number) {
        const { stiffness, damping, gravity, strength } = dynamics
        const amplitude = idle.enabled ? idle.amount / 100 : 0
        const restX = 0.055 * Math.sin(phase) * amplitude
        const restY = (gravity - 50) * 0.0015 +
            (Math.sin(phase * 2) * 0.13 + Math.sin(phase * 4) * 0.025) * amplitude
        const targetX = restX + (this.grip?.x ?? 0)
        const targetY = restY + (this.grip?.y ?? 0)
        const omega = this.grip ? 34 : 6 + 0.17 * stiffness
        const friction = this.grip ? 1.6 : 0.09 + 0.015 * damping

        // Small integration steps keep stiff springs stable even during slow frames.
        while (dt > 0) {
            const h = Math.min(dt, 1 / 120)
            this.vx += (omega * (targetX - this.x) - friction * this.vx) * omega * h
            this.vy += (omega * (targetY - this.y) - friction * this.vy) * omega * h
            this.x += this.vx * h
            this.y += this.vy * h
            dt -= h
        }
        // Keep the displacement below the steepest part of the smoothstep falloff.
        // With a 45% minimum feather, a 28% shift keeps the slope below 1.
        const gain = strength / 65
        const distance = Math.hypot(this.x, this.y)
        const scale = distance ? 0.28 * Math.tanh(gain * distance / 0.28) / distance : 0
        return { x: this.x * scale, y: this.y * scale }
    }
}
