import type { PartigenBounds, PartigenMorph, PartigenParticle, PartigenParticleMotion, PartigenPoint } from "#headless/partigen/types.js";

/** Allocate once per morph; no per-frame particle objects or neighbor searches. */
export function getPartigenParticleMotion(from: readonly PartigenPoint[], durationMs: number): PartigenParticleMotion {
    const positions = new Float64Array(from.length * 2);
    const variation = new Float32Array(from.length * 2);

    for (let index = 0; index < from.length; index++) {
        positions[index * 2] = from[index].x;
        positions[index * 2 + 1] = from[index].y;
        variation[index * 2] = Math.random() * 2 - 1;
        variation[index * 2 + 1] = Math.random() * 2 - 1;
    }

    return {
        positions: positions,
        previousPositions: positions.slice(),
        velocities: new Float64Array(positions.length),
        variation: variation,
        phase: Math.random() * Math.PI * 2,
        step: 0,
        steps: Math.ceil(durationMs * 0.12),
    };
}

/** Advance on a 120 Hz timeline, then interpolate for the display's own frame rate. */
export function applyPartigenParticleMotion(morph: PartigenMorph, particles: PartigenParticle[], progress: number, bounds: PartigenBounds): void {
    const { motion: motion, transition: transition, from: from, to: to } = morph;
    const { positions: positions, previousPositions: previous, velocities: velocities, variation: variation } = motion;
    const requiredStep = Math.min(motion.steps, Math.ceil(progress * motion.steps));
    const stepDuration = 1 / motion.steps;
    const side = 144 * morph.scene.factor;
    const spread = side * transition.dispersion;

    // Solve the damped spring analytically for each step's guide position. Unlike explicit Euler,
    // this remains stable for the shortest permitted transitions as well as large particle counts.
    // Velocity is in local units per normalized transition, so duration scales the whole movement.
    const frequency = 24;
    const damping = frequency * 0.8;
    const oscillation = frequency * 0.6;
    const decay = Math.exp(-damping * stepDuration);
    const cosine = Math.cos(oscillation * stepDuration);
    const sine = Math.sin(oscillation * stepDuration) / oscillation;

    while (motion.step < requiredStep) {
        previous.set(positions);

        const time = (motion.step + 0.5) * stepDuration;
        const travel = Math.min(1, time / transition.assembleEnd);
        const advance = transition.easing === "smoothstep" ? travel * travel * (3 - 2 * travel) : travel;
        const release = Math.min(1, time / transition.dissolveEnd);
        const gather = Math.max(0, Math.min(1, (time - transition.dissolveEnd) / (transition.assembleEnd - transition.dissolveEnd)));
        const flow = spread * release * release * (3 - 2 * release) * (1 - gather * gather * (3 - 2 * gather));
        const angle = time * Math.PI * 2 + motion.phase;
        const firstX = Math.cos(angle) * 0.22;
        const firstY = Math.sin(angle) * 0.16;
        const secondX = -Math.cos(angle * 0.7) * 0.26;
        const secondY = -Math.sin(angle * 0.7) * 0.2;

        for (let index = 0; index < particles.length; index++) {
            const offset = index * 2;
            const guideX = from[index].x + (to[index].x - from[index].x) * advance;
            const guideY = from[index].y + (to[index].y - from[index].y) * advance;
            const firstDx = guideX / side - firstX;
            const firstDy = guideY / side - firstY;
            const secondDx = guideX / side - secondX;
            const secondDy = guideY / side - secondY;
            const firstWeight = 0.5 / (0.12 + firstDx * firstDx + firstDy * firstDy);
            const secondWeight = 0.35 / (0.12 + secondDx * secondDx + secondDy * secondDy);

            // Two broad, counter-rotating currents give adjacent grains related trajectories.
            // The small persistent variation breaks perfect uniformity without frame-to-frame noise.
            const targetX = Math.max(bounds.left, Math.min(bounds.right,
                guideX + flow * (-firstDy * firstWeight + secondDy * secondWeight + variation[offset] * 0.06)));
            const targetY = Math.max(bounds.top, Math.min(bounds.bottom,
                guideY + flow * (firstDx * firstWeight - secondDx * secondWeight + variation[offset + 1] * 0.06)));
            const differenceX = positions[offset] - targetX;
            const differenceY = positions[offset + 1] - targetY;
            const velocityX = velocities[offset];
            const velocityY = velocities[offset + 1];
            const nextX = targetX + decay * (differenceX * cosine + (velocityX + damping * differenceX) * sine);
            const nextY = targetY + decay * (differenceY * cosine + (velocityY + damping * differenceY) * sine);
            let nextVelocityX = decay * (velocityX * cosine - (damping * velocityX + frequency * frequency * differenceX) * sine);
            let nextVelocityY = decay * (velocityY * cosine - (damping * velocityY + frequency * frequency * differenceY) * sine);

            // Keep grains inside the viewport and dissipate outward momentum at its walls.
            if ((nextX < bounds.left && nextVelocityX < 0) || (nextX > bounds.right && nextVelocityX > 0)) {
                nextVelocityX *= -0.15;
            }

            if ((nextY < bounds.top && nextVelocityY < 0) || (nextY > bounds.bottom && nextVelocityY > 0)) {
                nextVelocityY *= -0.15;
            }

            positions[offset] = Math.max(bounds.left, Math.min(bounds.right, nextX));
            positions[offset + 1] = Math.max(bounds.top, Math.min(bounds.bottom, nextY));
            velocities[offset] = nextVelocityX;
            velocities[offset + 1] = nextVelocityY;
        }

        motion.step++;
    }

    const interpolation = motion.step === 0 ? 1 : Math.max(0, Math.min(1, progress * motion.steps - motion.step + 1));
    const settle = Math.max(0, Math.min(1, (progress - transition.assembleEnd) / (1 - transition.assembleEnd)));

    // A quintic finish has zero first/second derivatives at either end. Residual spring error
    // reaches exactly zero while the surface reappears, instead of snapping on the final frame.
    const remaining = 1 - settle * settle * settle * (settle * (settle * 6 - 15) + 10);

    for (let index = 0; index < particles.length; index++) {
        const offset = index * 2;
        const x = previous[offset] + (positions[offset] - previous[offset]) * interpolation;
        const y = previous[offset + 1] + (positions[offset + 1] - previous[offset + 1]) * interpolation;

        particles[index].x = Math.max(bounds.left, Math.min(bounds.right, to[index].x + (x - to[index].x) * remaining));
        particles[index].y = Math.max(bounds.top, Math.min(bounds.bottom, to[index].y + (y - to[index].y) * remaining));
    }
}
