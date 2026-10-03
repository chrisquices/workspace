export function getItem<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);

        return raw !== null ? (JSON.parse(raw) as T) : fallback;
    } catch {
        return fallback;
    }
}

export function setItem<T>(key: string, value: T): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage may be unavailable (private mode, quota exceeded, etc.)
    }
}

export function removeItem(key: string): void {
    try {
        localStorage.removeItem(key);
    } catch {
        // noop
    }
}
