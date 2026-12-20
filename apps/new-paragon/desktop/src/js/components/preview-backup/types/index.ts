import type { MaybeRefOrGetter } from "vue";
import type { SpaceItem } from "@/pages/Spaces/space-browser";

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
    rename: (file: PreviewItem) => void
    download?: (file: PreviewItem) => void
    deleteFile: (file: PreviewItem) => void
}
