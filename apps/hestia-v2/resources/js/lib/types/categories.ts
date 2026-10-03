export type Category = {
    uid: string;
    name: string;
    url: string;
    icon: string;
    view: string;
    data?: {
        view?: 'list' | 'grid';
        urls?: string[];
    } | null;
    isDefault: boolean;
    hasChildren: boolean;
    items: Category[];
};
