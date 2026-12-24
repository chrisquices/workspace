import { getGranularField } from "#headless/partigen/granular.js";
import { applyGrainColor, applyHomeLayers, getPigmentNoise } from "#headless/partigen/pigment.js";
import type { MovingPaintGrain, PaintBrushMode, PaintState, PaintStroke, PartigenPaintFrame, PreparedPass } from "#headless/partigen/types.js";

/** Sixteen bits per home pixel cover the sixteen authored coats; only moving grains need physics state. */
export function getPigmentBrush(frame: PartigenPaintFrame, passes: PreparedPass[], deposited: Uint16Array, paper: number, seed: number) {
    const { width: width, height: height } = frame;
    const display = new Uint32Array(frame.pixels.buffer);
    const lifted = new Uint16Array(deposited.length);
    const moving: MovingPaintGrain[] = [];
    const field = getGranularField(width, height);
    let point: { x: number, y: number, time: number } | null = null;
    const intercepted = new Map<number, MovingPaintGrain>();
    const sweeps: PaintStroke[] = [];
    let tip: PaintStroke | null = null;
    let radius = 0;
    let immediate = false;
    let through = false;
    let mode: PaintBrushMode = "scatter";
    let visibleLayers = 0xffff;

    function getState(): PaintState["brush"] {
        if (point) return "dragging";

        return moving.length ? "settling" : "idle";
    }

    function applyImpulse(stroke: PaintStroke, grain: MovingPaintGrain, rx: number, ry: number, distance: number): void {
        const noise = getPigmentNoise(grain.home, seed + 719 * grain.pass);

        grain.hold = 0.45 + 0.35 * noise;
        const strength = 1 - distance / radius;
        const spread = radius * (0.8 + 0.85 * noise) * strength;
        const nx = distance > 0.25 ? rx / distance : Math.cos(noise * Math.PI * 2);
        const ny = distance > 0.25 ? ry / distance : Math.sin(noise * Math.PI * 2);

        if (mode === "wind") {
            const wind = spread + stroke.sweep * strength;

            grain.targetX = grain.dx + stroke.ux * wind + nx * spread * 0.15;
            grain.targetY = grain.dy + (stroke.length ? stroke.uy : -1) * wind + ny * spread * 0.15;
        } else if (mode === "swirl") {
            grain.targetX = grain.dx - ny * spread * 0.8 + nx * spread * 0.12;
            grain.targetY = grain.dy + nx * spread * 0.8 + ny * spread * 0.12;
        } else {
            grain.targetX = grain.dx + nx * spread + stroke.ux * stroke.sweep * strength;
            grain.targetY = grain.dy + ny * spread + stroke.uy * stroke.sweep * strength;
        }

        if (!immediate) {
            grain.vx += (grain.targetX - grain.dx) * 2;
            grain.vy += (grain.targetY - grain.dy) * 2;
        }
    }

    function applyStroke(x: number, y: number, time: number, freshOnly = false): void {
        if (!point) return;

        const from = point;
        const dx = x - from.x, dy = y - from.y;
        const length = Math.hypot(dx, dy);
        const ux = length ? dx / length : 0, uy = length ? dy / length : 0;
        const sweep = Math.min(radius * 1.8, length * 100 / Math.max(8, time - from.time));
        const radiusSquared = radius * radius;

        const stroke: PaintStroke = {
            x: from.x,
            y: from.y,
            ux: ux,
            uy: uy,
            length: length,
            sweep: sweep,
            left: Math.min(x, from.x) - radius,
            right: Math.max(x, from.x) + radius,
            top: Math.min(y, from.y) - radius,
            bottom: Math.max(y, from.y) + radius,
        };

        if (!freshOnly) sweeps.push(stroke);

        tip = {
            x: x,
            y: y,
            ux: 0,
            uy: 0,
            length: 0,
            sweep: 0,
            left: x - radius,
            right: x + radius,
            top: y - radius,
            bottom: y + radius,
        };

        if (!freshOnly) {
            for (const grain of moving) {
                const px = grain.x + grain.dx - from.x, py = grain.y + grain.dy - from.y;
                const along = Math.max(0, Math.min(length, px * ux + py * uy));
                const rx = px - ux * along, ry = py - uy * along;
                const squared = rx * rx + ry * ry;

                if (squared < radiusSquared) {
                    applyImpulse(stroke, grain, rx, ry, Math.sqrt(squared));
                }
            }
        }

        const firstRow = Math.max(0, Math.floor(Math.min(y, from.y) - radius));
        const lastRow = Math.min(height - 1, Math.floor(Math.max(y, from.y) + radius));

        for (let row = firstRow; row <= lastRow; row++) {

            // Limit a long diagonal stroke to the narrow span intersecting each row.
            const a = dy ? Math.max(0, Math.min(1, (row + 0.5 - radius - from.y) / dy)) : 0;
            const b = dy ? Math.max(0, Math.min(1, (row + 0.5 + radius - from.y) / dy)) : 1;
            const left = Math.max(0, Math.floor(from.x + Math.min(a * dx, b * dx) - radius));
            const right = Math.min(width - 1, Math.floor(from.x + Math.max(a * dx, b * dx) + radius));

            for (let col = left; col <= right; col++) {
                const home = row * width + col;
                let mask = deposited[home] & visibleLayers;

                if (!through && mask) {
                    mask = 1 << (31 - Math.clz32(mask));
                }

                mask &= ~lifted[home];
                if (!mask) continue;

                const px = col + 0.5 - from.x, py = row + 0.5 - from.y;
                const along = Math.max(0, Math.min(length, px * ux + py * uy));
                const rx = px - ux * along, ry = py - uy * along;
                const squared = rx * rx + ry * ry;

                if (squared >= radiusSquared) continue;

                const distance = Math.sqrt(squared);

                while (mask) {
                    const bit = mask & -mask;
                    const pass = 31 - Math.clz32(bit);
                    const grain = {
                        pass: pass,
                        home: home,
                        x: col + 0.5,
                        y: row + 0.5,
                        dx: 0,
                        dy: 0,
                        vx: 0,
                        vy: 0,
                        targetX: 0,
                        targetY: 0,
                        hold: 0,
                    };

                    applyImpulse(stroke, grain, rx, ry, distance);
                    moving.push(grain);

                    lifted[home] |= bit;
                    mask ^= bit;
                }
            }
        }

        point = {
            x: x,
            y: y,
            time: time,
        };
    }

    function getFlightPicker(pass: number) {
        if (!tip && !intercepted.size) return undefined;

        const bit = 1 << pass;

        return function collectFlyingGrain(home: number, x: number, y: number): boolean {
            if (lifted[home] & bit) {
                const grain = intercepted.get(home + pass * deposited.length);

                if (grain) {
                    grain.x = x;
                    grain.y = y;
                }

                return true;
            }

            if (!tip) return false;

            for (let i = 0; i <= sweeps.length; i++) {
                const stroke = sweeps[i] ?? tip;

                if (x < stroke.left || x > stroke.right || y < stroke.top || y > stroke.bottom) {
                    continue;
                }

                const px = x - stroke.x, py = y - stroke.y;
                const along = Math.max(0, Math.min(stroke.length, px * stroke.ux + py * stroke.uy));
                const rx = px - stroke.ux * along, ry = py - stroke.uy * along;
                const distance = Math.hypot(rx, ry);

                if (distance >= radius) continue;

                const grain = {
                    pass: pass,
                    home: home,
                    x: x,
                    y: y,
                    dx: 0,
                    dy: 0,
                    vx: 0,
                    vy: 0,
                    targetX: 0,
                    targetY: 0,
                    hold: 0,
                };

                applyImpulse(stroke, grain, rx, ry, distance);

                if (immediate) {
                    grain.dx = grain.targetX;
                    grain.dy = grain.targetY;
                }

                moving.push(grain);
                intercepted.set(home + pass * deposited.length, grain);

                lifted[home] |= bit;
                return true;
            }

            return false;
        };
    }

    function start(x: number, y: number, widthInPaint: number, time: number, reduced: boolean, allLayers: boolean, style: PaintBrushMode): void {
        radius = widthInPaint;
        immediate = reduced;
        through = allLayers;
        mode = style;
        point = {
            x: x,
            y: y,
            time: time,
        };

        applyStroke(x, y, time);
    }

    function applyMove(x: number, y: number, time: number): void {
        if (point && (x !== point.x || y !== point.y)) {
            applyStroke(x, y, time);
        }
    }

    function syncDeposits(): void {
        if (point) {
            applyStroke(point.x, point.y, point.time, true);
        }
    }

    function applyTime(seconds: number): void {
        for (const [key, grain] of intercepted) {
            if (deposited[grain.home] & (1 << grain.pass)) {
                grain.x = grain.home % width + 0.5;
                grain.y = Math.floor(grain.home / width) + 0.5;

                intercepted.delete(key);
            }
        }

        const dt = Math.min(seconds, 0.05);
        const steps = Math.max(1, Math.ceil(dt * 120));
        const step = dt / steps;

        if (!immediate) field.apply(moving, dt);

        let count = 0;

        for (const grain of moving) {
            grain.hold = Math.max(0, grain.hold - dt);
            const rx = point ? grain.x + grain.dx - point.x : 0;
            const ry = point ? grain.y + grain.dy - point.y : 0;
            const held = point !== null && (immediate || grain.hold > 0 || rx * rx + ry * ry < radius * radius * 1.8);
            const stiffness = held ? 150 : 85, damping = held ? 18 : 16;

            if (held && point && mode === "swirl" && !immediate) {
                const rx = grain.x + grain.targetX - point.x, ry = grain.y + grain.targetY - point.y;
                const distance = Math.hypot(rx, ry);
                const angle = dt * 4.5 * Math.max(0, 1 - distance / (radius * 1.6));

                if (angle) {
                    const c = Math.cos(angle), s = Math.sin(angle);

                    grain.targetX += rx * (c - 1) - ry * s;
                    grain.targetY += ry * (c - 1) + rx * s;
                }
            }

            const tx = held ? grain.targetX : 0, ty = held ? grain.targetY : 0;

            if (immediate) {
                grain.dx = tx;
                grain.dy = ty;
            } else {
                for (let i = 0; i < steps; i++) {
                    grain.vx += ((tx - grain.dx) * stiffness - grain.vx * damping) * step;
                    grain.vy += ((ty - grain.dy) * stiffness - grain.vy * damping) * step;
                    grain.dx += grain.vx * step;
                    grain.dy += grain.vy * step;
                }
            }

            if (!held && grain.dx * grain.dx + grain.dy * grain.dy < 0.02 && grain.vx * grain.vx + grain.vy * grain.vy < 1) {
                lifted[grain.home] &= ~(1 << grain.pass);

                intercepted.delete(grain.home + grain.pass * deposited.length);
            } else {
                moving[count++] = grain;
            }
        }

        moving.length = count;
    }

    function clearHomes(): void {
        for (const grain of moving) {

            // Rebuild a disturbed stack just once, even if a deep stroke lifted several layers.
            if (grain.pass !== 31 - Math.clz32(lifted[grain.home])) {
                continue;
            }

            applyHomeLayers(frame.pixels, display, grain.home, deposited[grain.home] & visibleLayers & ~lifted[grain.home], passes, paper);
        }
    }

    function applyGrains(): void {
        sweeps.length = 0;

        for (const grain of moving) {
            const x = Math.floor(grain.x + grain.dx), y = Math.floor(grain.y + grain.dy);

            if (x >= 0 && y >= 0 && x < width && y < height) {
                applyGrainColor(frame.pixels, (y * width + x) * 4, passes[grain.pass].pixels, grain.home * 4);
            }
        }
    }

    function clear(): void {
        point = null;
        tip = null;
        sweeps.length = 0;

        intercepted.clear();

        for (const grain of moving) lifted[grain.home] = 0;

        moving.length = 0;
    }

    function setLayer(index: number | null): void {
        clear();

        visibleLayers = index === null ? 0xffff : 1 << index;
    }

    function settleStroke(): void {
        point = null;
        tip = null;
        sweeps.length = 0;

        if (immediate) {
            clear();
        } else {
            for (const grain of moving) grain.targetX = grain.targetY = 0;
        }
    }

    function hasMotion(): boolean {
        return moving.length > 0 && !immediate;
    }

    return {
        start: start,
        move: applyMove,
        advance: applyTime,
        syncDeposits: syncDeposits,
        drawHomes: clearHomes,
        draw: applyGrains,
        getFlightPicker: getFlightPicker,
        setLayer: setLayer,
        release: settleStroke,
        clear: clear,
        getState: getState,
        hasMotion: hasMotion,
    };
}
