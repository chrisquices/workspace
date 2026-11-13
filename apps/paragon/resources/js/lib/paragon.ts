import FileController from "@/actions/App/Http/Controllers/FileController";
import type { DownloadFormat } from "@/types/library";

export function downloadFile(uid: string, format: DownloadFormat): void {
    window.location.assign(FileController.download.url(uid, {
        query: {
            format: format,
        },
    }));
}

export function downloadFiles(uids: string[]): void {
    if (!uids.length) return;

    window.location.assign(FileController.downloadMultiple.url({
        query: {
            uids: uids,
        },
    }));
}
