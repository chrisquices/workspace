import { usePage } from "@inertiajs/vue3";
import { computed, toValue, type MaybeRefOrGetter } from "vue";

export function useFilePlaceholderColor(uid: MaybeRefOrGetter<string | undefined>) {
    const page = usePage<{
        config?: { filePlaceholderColors?: { bg: string, accent: string }[] }
    }>();

    return computed(function () {
        const palette = page.props.config?.filePlaceholderColors;
        const id = toValue(uid);

        if (!palette?.length || id === undefined) return;

        let hash = 2166136261;

        for (let index = 0; index < id.length; index++) {
            hash ^= id.charCodeAt(index);
            hash = Math.imul(hash, 16777619);
        }

        return palette[(hash >>> 0) % palette.length];
    });
}
