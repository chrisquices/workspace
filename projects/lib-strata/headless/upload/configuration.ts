import { captureEngineConfig } from "#headless/core/index.js";
import type { UploadConfig, UploadConfigFields } from "#headless/upload/types.js";

export const configurationLayout = {
    enabled: {
        path: ["queue", "enabled"],
    },
    concurrency: {
        path: ["queue", "concurrency"],
    },
    accept: {
        path: ["files", "accept"],
        optional: true,
    },
    exclude: {
        path: ["files", "exclude"],
        optional: true,
    },
    minSize: {
        path: ["files", "minSize"],
        optional: true,
    },
    maxSize: {
        path: ["files", "maxSize"],
        optional: true,
    },
    onChange: {
        path: ["events", "onChange"],
        optional: true,
    },
    onError: {
        path: ["events", "onError"],
        optional: true,
    },
} as const;

/** Capture source settings before comparing or applying them; never retain reactive input objects. */
function readUploadConfig<TResult>(input: UploadConfig<TResult>): UploadConfig<TResult> {
    const config = captureEngineConfig(input, configurationLayout);

    validateUploadConfigFields({
        enabled: config.queue?.enabled,
        concurrency: config.queue?.concurrency,
        accept: config.files?.accept,
        exclude: config.files?.exclude,
        minSize: config.files?.minSize,
        maxSize: config.files?.maxSize,
        onChange: config.events?.onChange,
        onError: config.events?.onError,
    });

    if (config.files?.accept) {
        config.files.accept = config.files.accept.slice();
    }

    if (config.files?.exclude) {
        config.files.exclude = config.files.exclude.slice();
    }

    return config;
}

export function validateUploadConfigFields(values: Partial<Record<keyof UploadConfigFields, unknown>>): void {
    if (values.enabled !== undefined && typeof values.enabled !== "boolean") {
        throw new TypeError(`queue.enabled must be a boolean.`);
    }

    if (values.concurrency !== undefined && (typeof values.concurrency !== "number" || !Number.isSafeInteger(values.concurrency) || values.concurrency <= 0)) {
        throw new TypeError(`queue.concurrency must be a positive safe integer.`);
    }

    for (const key of ["accept", "exclude"] as const) {
        const patterns = values[key];

        if (patterns !== undefined && (!Array.isArray(patterns) || !patterns.every(isFilePattern))) {
            throw new TypeError(`files.${key} must contain extensions, MIME types, or MIME wildcards.`);
        }
    }

    for (const key of ["minSize", "maxSize"] as const) {
        const size = values[key];

        if (size !== undefined && (typeof size !== "number" || !Number.isSafeInteger(size) || size < 0)) {
            throw new TypeError(`files.${key} must be a nonnegative safe integer of bytes.`);
        }
    }

    if (typeof values.minSize === "number" && typeof values.maxSize === "number" && values.minSize > values.maxSize) {
        throw new TypeError(`files.minSize cannot exceed files.maxSize.`);
    }

    if (values.onChange !== undefined && typeof values.onChange !== "function") {
        throw new TypeError(`events.onChange must be a function when provided.`);
    }

    if (values.onError !== undefined && typeof values.onError !== "function") {
        throw new TypeError(`events.onError must be a function when provided.`);
    }
}

export function isFilePattern(value: unknown): boolean {
    return typeof value === "string" && (value === "*/*"
        || /^\.[^\s/\\*]+$/u.test(value)
        || /^[a-z0-9!#$&^_.+-]+\/(?:[a-z0-9!#$&^_.+-]+|\*)$/iu.test(value));
}

export { readUploadConfig as captureUploadConfig };
