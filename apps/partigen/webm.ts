
/** One video track, millisecond timestamps and indexed keyframe clusters. No audio or browser recording clock. */
function getInteger(value: number, size = Math.max(1, Math.ceil(Math.log2(value + 1) / 8))): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(size);
    for (let i = size - 1; i >= 0; i--) {
        bytes[i] = value % 256;
        value = Math.floor(value / 256);
    }
    return bytes;
}

function getElement(id: number, ...parts: BlobPart[]): Blob {
    const data = new Blob(parts);
    let size = 1;
    while (data.size >= 2 ** (7 * size) - 1) size++;
    const length = getInteger(data.size, size);
    length[0] |= 1 << (8 - size);
    return new Blob([getInteger(id), length, data]);
}

export function createWebMTrack(width: number, height: number, fps: number, codec: 'VP9' | 'VP8') {
    const header = getElement(0x1a45dfa3,
        getElement(0x4286, getInteger(1)), getElement(0x42f7, getInteger(1)),
        getElement(0x42f2, getInteger(4)), getElement(0x42f3, getInteger(8)),
        getElement(0x4282, 'webm'), getElement(0x4287, getInteger(4)), getElement(0x4285, getInteger(2)));
    const track = getElement(0x1654ae6b, getElement(0xae,
        getElement(0xd7, getInteger(1)), getElement(0x73c5, getInteger(1)), getElement(0x83, getInteger(1)),
        getElement(0x86, 'V_' + codec), getElement(0x23e383, getInteger(Math.round(1e9 / fps))),
        getElement(0xe0, getElement(0xb0, getInteger(width)), getElement(0xba, getInteger(height)))));
    const clusters: {time: number; blob: Blob}[] = [];
    let blocks: Blob[] = [];
    let start = 0;

    function flush(): void {
        if (!blocks.length) return;
        const blob = getElement(0x1f43b675, getElement(0xe7, getInteger(start)), ...blocks);
        clusters.push({time: start, blob: blob});
        blocks = [];
    }

    function addFrame(milliseconds: number, key: boolean, payload: Uint8Array<ArrayBuffer>): void {
        const time = Math.round(milliseconds);

        if (key) {
            flush();
            start = time;
        }

        const delta = time - start;

        if (delta < -32768 || delta > 32767) {
            throw new RangeError('Video cluster timestamp is out of range.');
        }

        const block = new Uint8Array([0x81, delta >> 8, delta & 255, key ? 0x80 : 0]);
        blocks.push(getElement(0xa3, block, payload));
    }

    function getMovie(durationMs: number): Blob {
        flush();
        const duration = new ArrayBuffer(8);
        new DataView(duration).setFloat64(0, durationMs);
        const info = getElement(0x1549a966, getElement(0x2ad7b1, getInteger(1000000)),
            getElement(0x4489, duration), getElement(0x4d80, 'Partigen'), getElement(0x5741, 'Partigen'));

        function getSeekHead(cuesOffset: number): Blob {
            return getElement(0x114d9b74, getElement(0x4dbb,
                getElement(0x53ab, getInteger(0x1c53bb6b)), getElement(0x53ac, getInteger(cuesOffset, 8))));
        }

        let position = getSeekHead(0).size + info.size + track.size;
        const cues = [];
        for (const cluster of clusters) {
            cues.push(getElement(0xbb, getElement(0xb3, getInteger(cluster.time)),
                getElement(0xb7, getElement(0xf7, getInteger(1)), getElement(0xf1, getInteger(position)))));
            position += cluster.blob.size;
        }
        const segment = getElement(0x18538067, getSeekHead(position), info, track,
            ...clusters.map(function (cluster) {return cluster.blob;}), getElement(0x1c53bb6b, ...cues));
        return new Blob([header, segment], {type: 'video/webm'});
    }

    return {addFrame: addFrame, getMovie: getMovie};
}
