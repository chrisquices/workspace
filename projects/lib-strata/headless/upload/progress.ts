import type { UploadProgress } from "#headless/upload/types.js";

interface TransferSample {
    time: number
    loaded: number
}

export interface TransferMeter {
    startedAt: number
    observed: boolean
    samples: TransferSample[]
}

export interface ProgressValues {
    loaded: number
    total: number | null
    ratio: number | null
    elapsedSeconds: number
    remainingSeconds: number | null
    bytesPerSecond: number | null

    /** Show remaining-time text only while transfer estimation is active. */
    calculating?: boolean
}

const speedNumber = new Intl.NumberFormat("en", {
    maximumFractionDigits: 1,
});
const timeNumbers = {
    hour: new Intl.NumberFormat("en", {
        style: "unit",
        unit: "hour",
        unitDisplay: "long",
    }),
    minute: new Intl.NumberFormat("en", {
        style: "unit",
        unit: "minute",
        unitDisplay: "long",
    }),
    second: new Intl.NumberFormat("en", {
        style: "unit",
        unit: "second",
        unitDisplay: "long",
    }),
};

export function createMeter(now: number): TransferMeter {
    return {
        startedAt: now,
        observed: false,
        samples: [
            {
                time: now,
                loaded: 0,
            },
        ],
    };
}

/** Sample cumulative counters; retain the boundary needed for a five-second rolling average. */
function getTransferRate(meter: TransferMeter, loaded: number, now: number): number | null {
    if (!meter.observed) return null;

    const samples = meter.samples;
    const last = samples.at(-1)!;

    if (last.time === now && samples.length > 1) {
        last.loaded = loaded;
    } else {
        samples.push({
            time: now,
            loaded: loaded,
        });
    }

    const from = Math.max(meter.startedAt, now - 5000);
    let remove = 0;

    while (remove + 2 < samples.length && samples[remove + 1].time < from) remove++;
    if (remove) samples.splice(0, remove);
    if (now - meter.startedAt < 1000) return null;

    const first = samples[0];
    const next = samples[1];
    const baseline = from <= first.time
        ? first.loaded
        : first.loaded + (next.loaded - first.loaded) * ((from - first.time) / (next.time - first.time));

    return Math.max(0, (loaded - baseline) / ((now - from) / 1000));
}

/** All unit conversions and labels derive from the same raw duration. */
export function createProgress(values: ProgressValues): UploadProgress {
    const remaining = values.remainingSeconds !== null && Number.isFinite(values.remainingSeconds) ? Math.max(0, values.remainingSeconds) : null;
    const speed = values.bytesPerSecond !== null && Number.isFinite(values.bytesPerSecond) ? Math.max(0, values.bytesPerSecond) : null;
    const remainingMinutes = remaining === null ? null : remaining / 60;
    const remainingHours = remaining === null ? null : remaining / 3600;
    const speedFormatted = speed === null ? null : formatSpeed(speed);
    let remainingFormatted: string | null = null;

    if (values.calculating && remaining !== null) {
        remainingFormatted = `${formatDuration(Math.ceil(remaining))} remaining`;
    } else if (values.calculating) {
        remainingFormatted = "Calculating time remaining…";
    }

    return Object.freeze({
        loaded: values.loaded,
        total: values.total,
        ratio: values.ratio,
        elapsedSeconds: values.elapsedSeconds,
        elapsedMinutes: values.elapsedSeconds / 60,
        elapsedHours: values.elapsedSeconds / 3600,
        elapsedFormatted: `${formatDuration(Math.floor(values.elapsedSeconds))} elapsed`,
        remainingSeconds: remaining,
        remainingMinutes: remainingMinutes,
        remainingHours: remainingHours,
        remainingFormatted: remainingFormatted,
        bytesPerSecond: speed,
        speedFormatted: speedFormatted,
    });
}

function createEmptyProgress(): UploadProgress {
    return createProgress({
        loaded: 0,
        total: null,
        ratio: null,
        elapsedSeconds: 0,
        remainingSeconds: null,
        bytesPerSecond: null,
    });
}

function formatDuration(seconds: number): string {
    if (seconds >= 3600) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds % 3600 / 60);

        return timeNumbers.hour.format(hours) + (minutes ? ` ${timeNumbers.minute.format(minutes)}` : "");
    }

    if (seconds >= 60) {
        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;

        return timeNumbers.minute.format(minutes) + (remainder ? ` ${timeNumbers.second.format(remainder)}` : "");
    }

    return timeNumbers.second.format(seconds);
}

function formatSpeed(bytes: number): string {
    const units = ["B/s", "kB/s", "MB/s", "GB/s", "TB/s", "PB/s", "EB/s"];
    let unit = 0;

    while (bytes >= 1000 && unit < units.length - 1) {
        bytes /= 1000;
        unit++;
    }
    return `${speedNumber.format(bytes)} ${units[unit]}`;
}

export { getTransferRate as measureRate, createEmptyProgress as emptyProgress };
