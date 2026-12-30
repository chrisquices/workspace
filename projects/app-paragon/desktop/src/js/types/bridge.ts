import type { PreviewItem } from "@/components/blocks/preview/types";

export interface PreviewState {
    session: number
    file: PreviewItem
    index: number
    count: number
    isTrash: boolean
}

type PreviewMessage = ((PreviewState & { open: boolean }) | { session: number, file: null }) & {
    anchor: Pick<DOMRect, "x" | "y" | "width" | "height"> | null
};

export interface PreviewAction {
    session: number
    uid?: string
    action: "previous" | "next" | "rename" | "deleteFile" | "close"
}

export type LibraryEdit
    = | { icon: { uid: string, icon: string | null } }
        | { order: { spaceUid: string, uids: string[] } }
        | { space: { uid: string
            originalName: string
            name: string
            description: string
            type: string
            allowedExtensions: string[]
            profileImage: string | null
            bannerImage: string | null } };

export interface FolderTreeEntry {
    uid: string
    name: string
    parent?: string
    itemCount: string
}

export interface FolderEntry {
    name: string
    recordId?: string
    icon?: string
    color?: string
    position?: string
    description?: string
    spaceType?: string
    allowedExtensions?: string
    profileImageUrl?: string
    bannerImageUrl?: string
    size?: string
    createdAt?: string
    kind: "space" | "collection" | "folder" | "file"
}

export type FolderCommand
    = | { action: "create" | "rename", path: string[], name: string }
        | { action: "copy" | "move", path: string[], destination: string[] }
        | { action: "trash", path: string[] }
        | { action: "upload", path: string[], name: string, upload: { id: string, offset: number, total: number, data: string } }
        | { action: "cancelUpload", path: string[], name: string };

declare global {
    interface WindowEventMap {
        "paragon-preview-action": CustomEvent<PreviewAction>
    }

    interface Window {
        showPreview?: (state: PreviewState | null) => Promise<void>
        seekPreview?: (key: "ArrowLeft" | "ArrowRight") => void
        webkit: {
            messageHandlers: {
                showPreview: { postMessage(state: PreviewMessage): void }
                seekPreview: { postMessage(request: { session: number, uid: string, key: "ArrowLeft" | "ArrowRight" }): void }
                previewAction?: { postMessage(action: PreviewAction): void }
                editLibrary: { postMessage(edit: LibraryEdit): Promise<boolean> }
                openTrash: { postMessage(message: null): Promise<boolean> }
                editFolder: { postMessage(command: FolderCommand): Promise<boolean> }
                folderTree: { postMessage(spaceUid: string): Promise<FolderTreeEntry[]> }
                listFolder: { postMessage(path: string[]): Promise<{ path: string[], entries: FolderEntry[] }> }
            }
        }
    }
}
