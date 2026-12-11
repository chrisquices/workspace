import type { MaybeRefOrGetter } from "vue";
import type { FileTag } from "@/types/space";

export interface PreviewItem {
    uid: string
    name: string
    artist?: string | null
    type?: "image" | "video" | "audio" | "file"
    thumbnailUrl?: string | null
    metadata?: Record<string, string | number>
    tags?: readonly FileTag[]
}

export interface PreviewItemSlot {
    file: PreviewItem
    index: number
}

export interface PreviewSourceItem extends Omit<PreviewItem, "type"> {
    type?: PreviewItem["type"] | "folder"
}

export type PreviewSource = MaybeRefOrGetter<readonly PreviewSourceItem[]>;

export interface PreviewActions {
    isTrash: boolean
    rename: (uid: string) => void
    download: (uid: string) => void
    deleteFile: (uid: string) => void
}
