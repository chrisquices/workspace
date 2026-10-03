export function isValidUrl(url: string): boolean {
    try {
        new URL(url.trim());

        return true;
    } catch {
        return false;
    }
}

export function isSystemJunkFile(name: string, size: number): boolean {
    const filename = name.toLowerCase();

    if (['.ds_store', '.dsstore', '.localized'].includes(filename)) {
        return true;
    }

    // AppleDouble resource fork files: ._filename
    if (name.startsWith('._')) {
        return true;
    }

    // Finder "Icon\r" metadata file — size must be 0
    if (name === 'Icon\r' && size === 0) {
        return true;
    }

    return false;
}
