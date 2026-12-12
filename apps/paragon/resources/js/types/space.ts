import type { InertiaLinkProps } from "@inertiajs/vue3";
import type { UploadFile } from "@/components/Upload";

export type SpaceImageField = "profileImage" | "bannerImage";

export type SpaceType = {
    label: string
    description: string
    allowsUploads: boolean
    singleFamily: boolean
};

export type Space = {
    uid: string
    name: string
    type: string
    description: string | null
    icon: string
    color: string
    profileImageUrl: string | null
    bannerImageUrl: string | null
    allowedExtensions: string[]
};

export type SpaceCollection = {
    uid: string
    name: string
    position: number
    empty: boolean
};

export type SelectedSpace = Space & {
    collections: (SpaceCollection & { folders: SpaceFolder[] })[]
};

export type SpaceUploadItem = UploadFile & {
    file: globalThis.File | null
    parentUid: string | null
    folderPath: string[]
};

type SpaceUploadAction = {
    disabled: boolean
    run: () => void
};

export type SpaceFileActions = {
    uploadFiles: SpaceUploadAction
    uploadFolder: SpaceUploadAction
    newFolder: {
        disabled: boolean
        run: (collectionUid?: string) => void
    }
};

export type SpaceFolder = Pick<SpaceItem, "uid" | "name"> & {
    collectionUid: string
    children: SpaceFolder[]
};

export type SpaceFolderMenuItem = Pick<SpaceFolder, "uid" | "name" | "collectionUid"> & {
    type: "folder"
};

export type SpaceFolderNode = {
    id: string
    label: string
    linkProps: Pick<InertiaLinkProps, "cacheTags" | "onError" | "preserveState"> & { href: string }
    icon: unknown
    activeIcon?: unknown
    children: SpaceFolderNode[]
    selectionDisabled?: boolean
};

export type SpaceFileTypeGroup = {
    type: string
    label: string
    formats: {
        key: string
        label: string
    }[]
};

export type SpaceFilterPage = {
    config: {
        fileTypeGroups: SpaceFileTypeGroup[]
    }
};

export type SpaceSearchScope = "folder" | "collection" | "space";

export type SpaceSearchScopeOption = {
    label: string
    name: string | null
};

export type FileTag = {
    name: string
    category: string
};

export type FileTagOption = FileTag & {
    id: number
};

export type SpaceItem = {
    uid: string
    collectionUid: string | null
    name: string
    extension: string
    mimeType: string
    type: "image" | "video" | "audio" | "file" | "folder"
    thumbnailUrl: string | null
    previewFiles?: string[]
    thumbnailAnimatedUrl: string | null
    supportsThumbnail: boolean
    thumbnailPending: boolean
    size: number
    sizeFormatted: string
    createdAt: string
    createdAtFormatted: string
    metadata: Record<string, string | number>
    source: string
    width: number | null
    height: number | null
    dimensions: string | null
    duration: number | null
    durationFormatted: string | null
    artist: string | null
    album?: string[]
    tags: FileTag[]
    tagStatus: "queued" | "generating" | "completed" | "failed" | null
    tagStatusFormatted: string | null
};

export type SpaceDropTarget = {
    collectionUid: string
    folderUid: string | null
};

export type NewFolderLocation = SpaceDropTarget & { spaceUid: string };

export type SpaceItemSection = {
    label: "Folders" | "Files"
    offset: number
    items: SpaceItem[]
};

export type SpaceDragPoint = { x: number, y: number };

export type RestoreFolderOption = { uid: string, label: string };

export type GridMovePayload = {
    items: SpaceItem[]
    uids: string[]
    sourceTarget: string
};

export type SpaceGridEvents = {
    "open": [item: SpaceItem]
    "open-folder": [uid: string]
    "move": [uids: string[], target: string]
    "rename": [item: SpaceItem]
    "generate-tags": [uid: string]
    "save-hash": [uid: string]
    "delete-file": [file: Pick<SpaceItem, "uid" | "name">]
    "delete-files": [files: { uids: string[] }]
};

export type SpaceSelectionSummary = {
    count: number
    files: number
    folders: number
    bytes: number
};

export type SpaceGridSection = {
    items: readonly SpaceItem[]
    state: { columns: number } | null
};

export type SpaceNavigationProps = {
    items: SpaceItem[]
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    isTrash: boolean
};
