import type { MaybeRefOrGetter } from "vue";
import type { FileTag } from "@/types/space";

export interface FileViewerItem {
    uid: string
    name: string
    artist?: string | null
    type?: "image" | "video" | "audio" | "file"
    thumbnailUrl?: string | null
    metadata?: Record<string, string | number>
    tags?: readonly FileTag[]
}

export interface FileViewerItemSlot {
    file: FileViewerItem
    index: number
}

export interface FileViewerSourceItem extends Omit<FileViewerItem, "type"> {
    type?: FileViewerItem["type"] | "folder"
}

export type FileViewerSource = MaybeRefOrGetter<readonly FileViewerSourceItem[]>;

export interface FileViewerActions {
    isTrash: boolean
    rename: (uid: string) => void
    download: (uid: string) => void
    deleteFile: (uid: string) => void
}
