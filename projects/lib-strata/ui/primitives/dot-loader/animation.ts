type Paint = (position: number) => void;
type Subscriber = {
    paint: Paint
    startTime: number | null
};

const basePeriod = 1.6;
const brightness = 0.5;
const idleOpacity = 0.025;
const brushWidth = 0.385;
const trailWidth = 0.935;
const brushTilt = 0.3;
const vignette = 0.3;
const baseSpeed = (1 + brushWidth + trailWidth + brushTilt) / basePeriod;
const repeatDistance = 1 + brushTilt;
const period = repeatDistance / (baseSpeed * 0.7);
const subscribers = new Map<Element, Subscriber>();
const visible = new Set<Element>();
let observer: IntersectionObserver | null = null;
let reducedMotion: MediaQueryList | null = null;
let frame: number | null = null;
let previous: number | null = null;
let elapsedTime = 0;

const initialPosition = -brushTilt / 2 - brushWidth;
const reducedMotionPosition = -brushTilt / 2 + (4 / period) * repeatDistance;

export function createDotGrid(width: number, height: number) {
    if (width <= 0 || height <= 0) return [];

    const spacing = 10;
    const columns = Math.max(1, Math.round(width / spacing));
    const rows = Math.max(1, Math.round(height / spacing));

    return Array.from(
        {
            length: columns * rows,
        },
        function (_, index) {
            const x = (index % columns + 0.5) / columns;
            const y = (Math.floor(index / columns) + 0.5) / rows;
            const radius = Math.hypot(x * 2 - 1, y * 2 - 1);
            const edge = Math.max(0, Math.min(1, (radius - 0.55) / (Math.SQRT2 - 0.55)));

            return {
                cx: x * width,
                cy: y * height,
                phase: x - brushTilt * (y - 0.5),
                strength: brightness * (1 - vignette * edge * edge * (3 - 2 * edge)),
            };
        },
    );
}

export function dotOpacity(dot: ReturnType<typeof createDotGrid>[number], position: number): string {
    const distance = dot.phase - position;
    const offset = ((distance % repeatDistance) + repeatDistance) % repeatDistance;
    const fade = distance > 0
        ? Math.min(1, distance / brushWidth)
        : Math.min(1, offset / brushWidth, (repeatDistance - offset) / trailWidth);
    const intensity = 1 - fade * fade * (3 - 2 * fade);

    return (dot.strength * (idleOpacity + (1 - idleOpacity) * intensity)).toFixed(3);
}

function paintVisible(): void {
    for (const element of visible) {
        const subscriber = subscribers.get(element);

        if (!subscriber) continue;

        subscriber.startTime ??= elapsedTime;
        const position = initialPosition + (elapsedTime - subscriber.startTime) / period * repeatDistance;

        subscriber.paint(reducedMotion?.matches ? reducedMotionPosition : position);
    }
}

function tick(time: number): void {
    frame = null;

    if (previous === null) previous = time;

    const elapsed = time - previous;

    if (elapsed >= 1000 / 30) {
        elapsedTime += Math.min(elapsed / 1000, 0.1);
        previous = time;

        paintVisible();
    }

    frame = requestAnimationFrame(tick);
}

function sync(): void {
    if (frame !== null) cancelAnimationFrame(frame);

    frame = null;
    previous = null;

    if (document.hidden || visible.size === 0) return;

    paintVisible();

    if (!reducedMotion?.matches) {
        frame = requestAnimationFrame(tick);
    }
}

export function subscribeDotLoader(element: SVGSVGElement, paint: Paint): () => void {
    if (subscribers.size === 0) {
        reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

        reducedMotion.addEventListener("change", sync);
        document.addEventListener("visibilitychange", sync);

        if (typeof IntersectionObserver !== "undefined") {
            observer = new IntersectionObserver(function (entries) {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        visible.add(entry.target);
                    } else {
                        visible.delete(entry.target);
                    }
                }

                sync();
            });
        }
    }

    subscribers.set(element, {
        paint: paint,
        startTime: null,
    });
    paint(reducedMotion?.matches ? reducedMotionPosition : initialPosition);

    if (observer) {
        observer.observe(element);
    } else {
        visible.add(element);
        sync();
    }

    return function () {
        observer?.unobserve(element);
        visible.delete(element);
        subscribers.delete(element);
        sync();

        if (subscribers.size === 0) {
            observer?.disconnect();

            observer = null;

            reducedMotion?.removeEventListener("change", sync);

            reducedMotion = null;

            document.removeEventListener("visibilitychange", sync);
        }
    };
}
