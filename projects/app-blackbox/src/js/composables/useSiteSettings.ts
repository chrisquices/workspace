import type { SettingChange } from "@js/types/settings";
import { onMounted, onUnmounted } from "vue";
import { siteSettingKey, siteSettings } from "@/config/site-settings";
import { useStoredSetting } from "@composables/useStoredSetting";

export function useSiteSettings(site: keyof typeof siteSettings) {
    const rows = Object.fromEntries(Object
        .entries(siteSettings[site])
        .map(function ([name, { label, defaultValue }]) {
            const key = siteSettingKey(site, name);

            return [
                name,
                {
                    key: key,
                    label: label,
                    defaultValue: defaultValue,
                    setting: useStoredSetting({
                        key: key,
                        defaultValue: defaultValue,
                    }),
                },
            ] as const;
        }),
    );

    function sync(changes: Record<string, SettingChange>, area: string) {
        if (area !== "local") return;

        for (const row of Object.values(rows)) {
            if (!Object.hasOwn(changes, row.key)) continue;

            const value = changes[row.key].newValue;

            row.setting.value = typeof value === "boolean" ? value : row.defaultValue;
        }
    }

    onMounted(function () {
        globalThis.chrome?.storage?.onChanged.addListener(sync);

        for (const row of Object.values(rows)) void row.setting.get();
    });
    onUnmounted(function () { return (globalThis.chrome?.storage?.onChanged.removeListener(sync)); });

    return rows;
}
