export type File = {
    categoryId: number;
    uid: string;
    name: string;
    slug: string;
    extension: string | null;
    path: string;
    mimeType: string | null;
    size: number | null;
    thumbUrl: string | null;
    metadata: Record<string, unknown> | null;
    isFolder: boolean;
    updatedAt: string;
};

export type SidebarItem = {
    uid: string;
    name: string;
    href: string;
    isCategory: boolean;
    children: SidebarItem[];
};
