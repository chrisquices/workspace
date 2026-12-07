import { createContext } from "reka-ui";
import { reactive, toValue } from "vue";
import type { FileViewerSourceItem, FileViewerActions, FileViewerItem, FileViewerSource } from "@/components/FileViewer/types";

function createFileViewer() {
    return reactive({
        isOpen: false,

        source: function (): readonly FileViewerSourceItem[] {
            return [];
        },

        currentUid: null as string | null,
        onCloseFocus: null as ((uid: string) => boolean) | null,
        actions: null as FileViewerActions | null,

        get files(): readonly FileViewerItem[] {
            return this
                .source()
                .filter(function (file): file is FileViewerItem {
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

        open(source: FileViewerSource, uid: string, onCloseFocus?: (uid: string) => boolean, actions?: FileViewerActions): void {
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
            this.actions = actions ?? null;
            this.isOpen = true;
        },

        close(): void {
            this.isOpen = false;
        },
    });
}

export const [useFileViewer, provideFileViewerContext] = createContext<ReturnType<typeof createFileViewer>>("FileViewer");

export function provideFileViewer(): void {
    provideFileViewerContext(createFileViewer());
}
