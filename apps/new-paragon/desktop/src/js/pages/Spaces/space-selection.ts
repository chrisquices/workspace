import { provide, type InjectionKey } from "vue";
import type { SpaceItem, SpaceNavigationProps } from "@/types/space";

export const rememberDeleteFocusKey: InjectionKey<(
    items: SpaceItem[],
    uids: string[],
    origin: string,
    focus: (uid?: string) => boolean,
) => void> = Symbol("rememberDeleteFocus");

// The item view can unmount before the dialog closes when its last item is deleted.
export function useDeleteFocus(props: Pick<SpaceNavigationProps, "items">) {
    let restore: (() => boolean) | undefined;

    provide(
        rememberDeleteFocusKey,
        function (items, uids, origin, focus) {
            const order = items.map(function (item) { return (item.uid); });
            const targets = new Set(uids);
            const location = window.location.href;

            restore = function () {
                if (location !== window.location.href) {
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

    return function restoreDeleteFocus(event: Event): void {
        const pending = restore;

        restore = undefined;

        if (pending?.()) event.preventDefault();
    };
}
