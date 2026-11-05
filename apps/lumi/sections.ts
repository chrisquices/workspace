import {onMounted, ref} from 'vue';

/** Each panel remembers its own sections; the first object inherits the old single-panel preferences. */
export function usePlaygroundSections(storageKey: string, defaults: Record<string, boolean>, fallbackKey?: string) {
    const expanded = ref({...defaults});

    onMounted(function () {
        try {
            const raw = window.localStorage.getItem(storageKey) ?? (fallbackKey ? window.localStorage.getItem(fallbackKey) : null);
            const saved: unknown = JSON.parse(raw ?? 'null');

            if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
                return;
            }

            for (const key of Object.keys(defaults)) {
                const value = (saved as Record<string, unknown>)[key];
                if (typeof value === 'boolean') expanded.value[key] = value;
            }
        } catch {

            // Invalid or unavailable storage leaves the panel's defaults intact.
        }
    });

    function setSectionOpen(section: string, open: boolean): void {
        if (!(section in defaults)) return;
        expanded.value[section] = open;

        try {
            window.localStorage.setItem(storageKey, JSON.stringify(expanded.value));
        } catch {

            // Persistence is optional; controls remain usable without storage.
        }
    }

    return {expanded: expanded, setSectionOpen: setSectionOpen};
}
