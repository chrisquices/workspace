export function formatFileSize(bytes: number): string {
    const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
    let unit = 0;

    while (bytes >= 1000 && unit < units.length - 1) {
        bytes /= 1000;
        unit++;
    }

    return `${bytes.toFixed(1)} ${units[unit]}`;
}
