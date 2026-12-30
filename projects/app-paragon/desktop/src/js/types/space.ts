import type { Folder, FolderOpen } from "@lucide/vue";
import type { provideSpaceActions } from "@/lib/file-actions";
import type { useSpaceBrowser } from "@/pages/Spaces/space-browser";
import type { VirtualizerEngine, VirtualizerState } from "lib-strata/headless/virtualize";
import type { useSpaceItems } from "@/pages/Spaces/space-grid";
import type { LocalPreferences } from "@/types/local-preferences";
import type { UploadFile } from "@/components/blocks/upload-panel/types";

export type SpaceActions = ReturnType<typeof provideSpaceActions>;

export type SpaceBrowser = ReturnType<typeof useSpaceBrowser>;

export type SortDirection = "asc" | "desc";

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
    collections: (SpaceCollection & { itemCount: number, folders: SpaceFolder[] })[]
};

export type SpaceCollection = {
    uid: string
    recordId?: string
    name: string
    icon: string | null
    position: number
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
    itemCount: number
    children: SpaceFolder[]
};

export type SpaceFolderMenuItem = Pick<SpaceFolder, "uid" | "name" | "collectionUid"> & {
    type: "folder"
};

export type SpaceFolderNode = {
    id: string
    recordId?: string
    label: string
    count: string
    linkProps?: { href: string } & Record<string, unknown>
    icon: typeof Folder
    activeIcon: typeof FolderOpen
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
    collectionUid?: string | null
    name: string
    extension: string
    mimeType?: string
    type: "image" | "video" | "audio" | "file" | "folder"
    thumbnailUrl?: string | null
    previewFiles?: string[]
    thumbnailAnimatedUrl?: string | null
    supportsThumbnail?: boolean
    thumbnailPending?: boolean
    size: number
    sizeFormatted?: string
    createdAt?: number
    createdAtFormatted?: string
    metadata?: Record<string, string | number>
    source: string
    width?: number | null
    height?: number | null
    dimensions?: string
    duration?: number | null
    durationFormatted?: string
    artist?: string | null
    album?: string[]
    tags?: FileTag[]
    tagStatus?: "queued" | "generating" | "completed" | "failed" | null
    tagStatusFormatted?: string | null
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

export type SpaceMovePayload = {
    items: SpaceItem[]
    uids: string[]
    sourceTarget: string
};

export type SpaceItemEvents = {
    "sort": [column: "name" | "type" | "size" | "createdAt"]
    "open": [item: SpaceItem]
    "rename": [item: SpaceItem]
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
    element: HTMLElement | null
    state: VirtualizerState<SpaceItem> | null
    engine: VirtualizerEngine<SpaceItem> | null
};

export type SpaceItemsView = ReturnType<typeof useSpaceItems>;

export type SpaceItemsViewProps = Pick<SpaceNavigationProps, "items" | "isTrash"> & {
    mode: LocalPreferences["space.view-mode"]
};

export type SpaceNavigationProps = {
    items: SpaceItem[]
    selectedSpace: Space
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    isTrash: boolean
};
