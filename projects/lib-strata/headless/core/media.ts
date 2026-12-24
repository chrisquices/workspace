
/** Keep media session metadata independent of caller-owned artwork. */
export function createMediaSessionSnapshot(session: MediaMetadataInit | null | undefined): MediaMetadataInit | null {
    if (!session) return null;

    const copy: MediaMetadataInit = {
        artwork: session.artwork?.map(function (item) {
            const image: MediaImage = {
                src: item.src,
            };

            if (Object.hasOwn(item, "sizes")) {
                image.sizes = item.sizes;
            }

            if (Object.hasOwn(item, "type")) {
                image.type = item.type;
            }

            return image;
        }),
    };

    if (Object.hasOwn(session, "title")) {
        copy.title = session.title;
    }

    if (Object.hasOwn(session, "artist")) {
        copy.artist = session.artist;
    }

    if (Object.hasOwn(session, "album")) {
        copy.album = session.album;
    }

    return copy;
}
