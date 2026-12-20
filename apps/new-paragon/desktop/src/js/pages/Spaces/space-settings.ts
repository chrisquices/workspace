import { icons, Layers, Lens } from "@lucide/vue";

export function spaceIcon(name?: string) {
    return icons[name as keyof typeof icons] ?? Lens;
}

export function collectionIcon(name?: string | null) {
    return icons[name as keyof typeof icons] ?? Layers;
}

export const spaceTypes: Record<string, { label: string; description: string; allowsUploads: boolean; singleFamily: boolean }> = {
    multimedia: {
        label: "Multimedia",
        description: "Upload any supported file format. Mix images, videos, audio and documents in one space.",
        allowsUploads: true, singleFamily: false,
    },
    monomedia: {
        label: "Monomedia",
        description: "Choose one file family and allow all its formats or just a few. For example, allow only MP3 files from Audio.",
        allowsUploads: true, singleFamily: true,
    },
    database: {
        label: "Database",
        description: "Organize records in tables with columns you define. For example, a Company Data collection could contain a Customers table with first name, last name and birth date. Media uploads are disabled.",
        allowsUploads: false, singleFamily: false,
    },
};
