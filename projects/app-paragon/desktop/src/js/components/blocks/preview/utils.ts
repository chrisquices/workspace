import { createContext } from "reka-ui";
import { reactive, toValue } from "vue";
import type { PreviewSourceItem, PreviewActions, PreviewItem, PreviewSource } from "@/components/blocks/preview/types";

function createPreview() {
    return reactive({
        isOpen: false,
        session: 0,

        source: function (): readonly PreviewSourceItem[] {
            return [];
        },

        currentUid: null as string | null,
        onCloseFocus: null as ((uid: string) => boolean) | null,
        actions: null as PreviewActions | null,

        get files(): readonly PreviewItem[] {
            return this
                .source()
                .filter(function (file): file is PreviewItem {
                    return file.type !== "folder";
                });
        },

        get index(): number {
            const currentUid = this.currentUid;

            return this.files.findIndex(function (file) {
                return file.uid === currentUid;
            });
        },

        set index(index: number) {
            const file = this.files[index];

            if (file) {
                this.currentUid = file.uid;
            }
        },

        open(source: PreviewSource, uid: string, actions: PreviewActions, onCloseFocus?: (uid: string) => boolean): void {
            if (!toValue(source).some(function (file) {
                return file.uid === uid && file.type !== "folder";
            })) {
                return;
            }

            this.source = function () {
                return toValue(source);
            };
            this.currentUid = uid;
            this.onCloseFocus = onCloseFocus ?? null;
            this.actions = actions;
            this.session++;
            this.isOpen = true;
        },

        close(): void {
            this.isOpen = false;
            this.source = () => [];
            this.currentUid = null;
            this.onCloseFocus = null;
            this.actions = null;
        },
    });
}

export const [usePreview, providePreviewContext] = createContext<ReturnType<typeof createPreview>>("Preview");

export function providePreview(): void {
    providePreviewContext(createPreview());
}
