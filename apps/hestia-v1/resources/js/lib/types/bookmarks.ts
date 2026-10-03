export type BookmarkCategory = {
    uid: string;
    name: string;
    tags: string | null;
};

export type Bookmarks = {
    uid: string;
    title: string;
    url: string;
    favicon: string | null;
};
