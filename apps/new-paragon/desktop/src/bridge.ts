import type { PreviewItem } from "@/components/blocks/preview/types";

export interface PreviewState {
    session: number;
    file: PreviewItem;
    index: number;
    count: number;
    isTrash: boolean;
}

type PreviewMessage = ((PreviewState & { open: boolean }) | { session: number; file: null }) & {
    anchor: Pick<DOMRect, "x" | "y" | "width" | "height"> | null;
};

export interface PreviewAction {
    session: number;
    uid?: string;
    action: "previous" | "next" | "rename" | "download" | "deleteFile" | "close";
}

export type LibraryEdit =
    | { icon: { uid: string; icon: string | null } }
    | { order: { spaceUid: string; uids: string[] } }
    | { space: { uid: string; originalName: string; name: string; description: string; type: string; allowedExtensions: string[];
        profileImage: string | null; bannerImage: string | null } };

export interface FolderTreeEntry {
    uid: string;
    name: string;
    parent?: string;
    itemCount: string;
}

export interface FileTag {
    name: string;
    category: string;
}

export interface FileTagOption extends FileTag {
    id: number;
}

interface FileTagHandler {
    postMessage(command: { action: "list"; uid: string }): Promise<{ tags: FileTag[]; generating: boolean }>;
    postMessage(command: { action: "options"; uid: string; search: string }): Promise<FileTagOption[]>;
    postMessage(command: { action: "add"; uid: string; ids: number[] }): Promise<boolean>;
    postMessage(command: { action: "hash" | "generate"; uid: string }): Promise<boolean>;
}

export interface MediaProperties {
    width?: string;
    height?: string;
    duration?: string;
    dimensions?: string;
    durationFormatted?: string;
    artist?: string;
}

export interface IndexedEntry {
    name: string;
    identity: string;
    recordId: string;
    revision?: string;
    previews?: string;
}

export interface FolderEntry {
    identity?: string;
    name: string;
    recordId?: string;
    icon?: string;
    color?: string;
    position?: string;
    description?: string;
    spaceType?: string;
    allowedExtensions?: string;
    profileImageUrl?: string;
    bannerImageUrl?: string;
    size?: string;
    createdAt?: string;
    kind: "space" | "collection" | "folder" | "file";
}

export type FolderCommand =
    | { action: "create" | "rename"; path: string[]; name: string }
    | { action: "copy" | "move"; path: string[]; destination: string[] }
    | { action: "trash"; path: string[] }
    | { action: "upload"; path: string[]; name: string; upload: { id: string; offset: number; total: number; data: string } }
    | { action: "cancelUpload"; path: string[]; name: string };

declare global {
    interface WindowEventMap {
        "paragon-tags-changed": CustomEvent<string>;
        "paragon-media-info": CustomEvent<{ uid: string; revision: string; properties: MediaProperties }>;
        "paragon-preview-action": CustomEvent<PreviewAction>;
    }

    interface Window {
        showPreview?: (state: PreviewState | null) => Promise<void>;
        seekPreview?: (key: "ArrowLeft" | "ArrowRight") => void;
        webkit: {
            messageHandlers: {
                showPreview: { postMessage(state: PreviewMessage): void };
                seekPreview: { postMessage(request: { session: number; uid: string; key: "ArrowLeft" | "ArrowRight" }): void };
                previewAction?: { postMessage(action: PreviewAction): void };
                editLibrary: { postMessage(edit: LibraryEdit): Promise<boolean> };
                fileTags: FileTagHandler;
                download: { postMessage(paths: string[][]): Promise<boolean> };
                openTrash: { postMessage(message: null): Promise<boolean> };
                editFolder: { postMessage(command: FolderCommand): Promise<true | string> };
                mediaProperties: { postMessage(uids: string[]): Promise<Record<string, MediaProperties>> };
                directoryInfo: { postMessage(path: string[]): Promise<IndexedEntry[]> };
                folderTree: { postMessage(spaceUid: string): Promise<FolderTreeEntry[]> };
                listFolder: { postMessage(path: string[]): Promise<{ path: string[]; entries: FolderEntry[] }> };
            };
        };
    }
}

export async function editLibrary(edit: LibraryEdit) {
    await window.webkit.messageHandlers.editLibrary.postMessage(edit);
}

export function folderTree(spaceUid: string) {
    return window.webkit.messageHandlers.folderTree.postMessage(spaceUid);
}

export function listFolder(path: string[]) {
    return window.webkit.messageHandlers.listFolder.postMessage([...path]);
}

export async function editFolder(command: FolderCommand) {
    return window.webkit.messageHandlers.editFolder.postMessage(command);
}

export async function uploadFile(path: string[], file: File, id: string, signal: AbortSignal, progress: (loaded: number) => void) {
    let offset = 0;
    try {
        do {
            signal.throwIfAborted();
            const chunk = file.slice(offset, offset + 1024 * 1024);
            const data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(",")[1]);
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(chunk);
            });
            signal.throwIfAborted();
            await editFolder({ action: "upload", path, name: file.name, upload: { id, offset, total: file.size, data } });
            offset += chunk.size;
            progress(offset);
        } while (offset < file.size);
    } catch (error) {
        await editFolder({ action: "cancelUpload", path: [], name: id });
        throw error;
    }
}
