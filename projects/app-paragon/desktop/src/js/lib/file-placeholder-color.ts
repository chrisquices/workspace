import { computed, toValue, type MaybeRefOrGetter } from "vue";

const palette = [
    {
        bg: "#1f2a3a",
        accent: "#7a9cc6",
    },
    {
        bg: "#2a2238",
        accent: "#a08cc8",
    },
    {
        bg: "#1e2f2b",
        accent: "#78b0a0",
    },
    {
        bg: "#33282a",
        accent: "#c48f96",
    },
    {
        bg: "#302b22",
        accent: "#c4a878",
    },
    {
        bg: "#232b22",
        accent: "#8fb27e",
    },
    {
        bg: "#2c2433",
        accent: "#b88cc0",
    },
    {
        bg: "#22292f",
        accent: "#8aa4b4",
    },
];

export function useFilePlaceholderColor(uid: MaybeRefOrGetter<string | undefined>) {
    return computed(function () {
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
