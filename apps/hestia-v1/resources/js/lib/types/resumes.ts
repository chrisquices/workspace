export interface Resume {
    uid: string;
    name: string;
    data: Record<string, unknown> | null;
    thumbUrl: string | null;
}
