import { provide, watch, type InjectionKey } from "vue";
import { files } from "@/lib/file-actions";
import type { SpaceBrowser, SpaceItem } from "@/types/space";

export const rememberDeleteFocusKey: InjectionKey<(
    items: SpaceItem[],
    uids: string[],
    origin: string,
    focus: (uid?: string) => boolean,
) => void> = Symbol("rememberDeleteFocus");

// The item view can unmount before the dialog closes when its last item is deleted.
export function useDeleteFocus(props: { items: SpaceItem[] }, browser: SpaceBrowser) {
    let restore: (() => boolean) | undefined;

    provide(
        rememberDeleteFocusKey,
        function (items, uids, origin, focus) {
            const order = items.map(function (item) { return (item.uid); });
            const targets = new Set(uids);
            const location = browser.location;

            restore = function () {
                if (location !== browser.location) {
                    return false;
                }

                const remaining = new Set(props.items.map(function (item) { return (item.uid); }));

                for (const uid of targets) {
                    if (remaining.has(uid)) {
                        return remaining.has(origin) && focus(origin);
                    }
                }

                const index = order.findIndex(function (uid) { return (targets.has(uid)); });
                const next = order.find(function (uid, i) { return (i > index && remaining.has(uid)); })
                    ?? order.findLast(function (uid, i) { return (i < index && remaining.has(uid)); });

                return focus(next);
            };
        },
    );

    watch(
        function () { return (files.trash.length > 0 || browser.loading); },
        function (busy) {
            if (busy || !restore) return;

            const pending = restore;

            restore = undefined;

            pending();
        },
        {
            flush: "post",
        },
    );
}
