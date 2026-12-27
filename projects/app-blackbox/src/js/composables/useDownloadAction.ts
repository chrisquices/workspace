import { shallowReactive } from "vue";
import { downloadErrorMessage } from "@services/media-download-service";

export function useDownloadAction<Key>() {
    const pending = shallowReactive(new Set<Key>());
    const errors = shallowReactive(new Map<Key, string>());

    async function run(key: Key, save: () => Promise<unknown>) {
        if (pending.has(key)) return;

        errors.delete(key);
        pending.add(key);

        try {
            await save();
        } catch (error) {
            errors.set(key, downloadErrorMessage(error));
        } finally {
            pending.delete(key);
        }
    }

    return {
        pending: pending,
        errors: errors,
        run: run,
    };
}
