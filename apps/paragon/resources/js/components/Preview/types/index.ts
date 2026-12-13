import type { MaybeRefOrGetter } from "vue";
import type { SpaceItem } from "@/types/space";

export type PreviewItem = SpaceItem & {
    type: Exclude<SpaceItem["type"], "folder">
};

export interface PreviewItemSlot {
    file: PreviewItem
    index: number
}

export type PreviewSourceItem = SpaceItem;

export type PreviewSource = MaybeRefOrGetter<readonly PreviewSourceItem[]>;

export interface PreviewActions {
    isTrash: boolean
    rename: (uid: string) => void
    download: (uid: string) => void
    deleteFile: (uid: string) => void
}
