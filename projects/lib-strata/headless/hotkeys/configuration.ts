import { captureEngineConfig } from "#headless/core/index.js";
import type { HotkeysConfig, HotkeysConfigFields, HotkeysPlatform, HotkeysTarget } from "#headless/hotkeys/types.js";

export const configurationLayout = {
    target: {
        path: ["input", "target"],
    },
    capture: {
        path: ["input", "capture"],
    },
    enabled: {
        path: ["input", "enabled"],
    },
    platform: {
        path: ["input", "platform"],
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

function readHotkeysConfig(input: HotkeysConfig): HotkeysConfig {
    const config = captureEngineConfig(input, configurationLayout);

    validateHotkeysConfig({
        target: config.input?.target,
        capture: config.input?.capture,
        enabled: config.input?.enabled,
        platform: config.input?.platform,
        onChange: config.events?.onChange,
        onError: config.events?.onError,
    });

    return config;
}

export function isHotkeysTarget(target: Partial<HotkeysTarget> | null): boolean {
    return target === null || (typeof target === "object"
        && [1, 9, 11].includes(target.nodeType ?? 0)
        && typeof target.addEventListener === "function" && typeof target.removeEventListener === "function"
        && (target.nodeType !== 11 || "host" in target));
}

export function validateHotkeysConfig(values: Partial<Record<keyof HotkeysConfigFields, unknown>>): void {
    const target = values.target as Partial<HotkeysTarget> | null | undefined;

    if (target !== undefined && !isHotkeysTarget(target)) {
        throw new TypeError(`input.target must be a Document, HTMLElement, ShadowRoot, or null.`);
    }

    for (const key of ["enabled", "capture"] as const) {
        if (values[key] !== undefined && typeof values[key] !== "boolean") {
            throw new TypeError(`input.${key} must be a boolean.`);
        }
    }

    if (values.platform !== undefined && !["auto", "mac", "standard"].includes(values.platform as string)) {
        throw new TypeError(`input.platform must be 'auto', 'mac', or 'standard'.`);
    }

    for (const key of ["onChange", "onError"] as const) {
        if (values[key] !== undefined && typeof values[key] !== "function") {
            throw new TypeError(`events.${key} must be a function when provided.`);
        }
    }
}

export function resolvePlatform(target: HotkeysTarget | null, platform: HotkeysPlatform): "mac" | "standard" {
    if (platform !== "auto") return platform;

    const document = target?.nodeType === 9 ? target as Document : target?.ownerDocument;
    const environment = document?.defaultView?.navigator ?? (typeof navigator === "undefined" ? null : navigator);

    return /Mac|iPhone|iPad|iPod/iu.test(environment?.platform ?? "") ? "mac" : "standard";
}

export { readHotkeysConfig as captureHotkeysConfig };
