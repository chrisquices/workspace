
// Small, lossless muxer for the complete fragmented MP4 tracks supplied by DASH SegmentBase.
// Codec configuration and compressed samples are copied verbatim; unsupported files fall back.

// region --- Boxes ----------------------------------------------------------------------------------------------------
function view(bytes) {
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function integer(bytes, offset, wide = false) {
    const value = wide ? Number(view(bytes).getBigUint64(offset)) : view(bytes).getUint32(offset);

    if (!Number.isSafeInteger(value)) {
        throw new Error("MP4 offset exceeds supported precision.");
    }

    return value;
}

function write(bytes, offset, value, wide = false) {
    if (!Number.isSafeInteger(value) || value < 0 || (!wide && value > 0xffffffff)) {
        throw new Error("Invalid MP4 size or duration.");
    }

    if (wide) {
        view(bytes).setBigUint64(offset, BigInt(value));
    } else {
        view(bytes).setUint32(offset, value);
    }
}

export function readMp4Boxes(bytes, start = 0, end = bytes.length) {
    const boxes = [];

    for (let offset = start; offset < end;) {
        if (end - offset < 8) {
            throw new Error("Truncated MP4 box.");
        }

        const size = integer(bytes, offset);
        const header = size === 1 ? 16 : 8;
        const length = size === 1 ? integer(bytes, offset + 8, true) : size || end - offset;

        if (length < header || offset + length > end) {
            throw new Error("Invalid MP4 box length.");
        }

        boxes.push({
            type: String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)),
            start: offset,
            end: offset + length,
            data: offset + header,
        });

        offset += length;
    }

    return boxes;
}

function children(bytes, box) {
    return readMp4Boxes(bytes, box.data, box.end);
}

function required(boxes, type) {
    const box = boxes.find(function (box) { return (box.type === type); });

    if (!box) throw new Error(`MP4 is missing ${type}.`);

    return box;
}

function copy(bytes, box) {
    return bytes.slice(box.start, box.end);
}

function box(type, parts) {
    const length = 8 + parts.reduce(function (sum, part) { return (sum + part.length); }, 0);
    const bytes = new Uint8Array(length);

    write(bytes, 0, length);
    bytes.set([...type].map(function (letter) { return (letter.charCodeAt(0)); }), 4);

    let offset = 8;

    for (const part of parts) {
        bytes.set(part, offset);

        offset += part.length;
    }

    return bytes;
}

function timing(bytes, header) {
    const wide = bytes[header.data] === 1;

    if (bytes[header.data] > 1) {
        throw new Error("Unsupported MP4 timing version.");
    }

    const scale = integer(bytes, header.data + (wide ? 20 : 12));

    if (!scale) throw new Error("Invalid MP4 timescale.");

    return {
        scale: scale,
        wide: wide,
        durationOffset: header.data + (wide ? 24 : 16),
    };
}
// endregion

// region --- Tracks ---------------------------------------------------------------------------------------------------
function readTrack(input, handler, trackId) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const top = readMp4Boxes(bytes);
    const movie = children(bytes, required(top, "moov"));
    const tracks = movie.filter(function (box) { return (box.type === "trak"); });

    if (tracks.length !== 1) {
        throw new Error("Expected one track per DASH file.");
    }

    const track = children(bytes, tracks[0]);
    const media = children(bytes, required(track, "mdia"));
    const hdlr = required(media, "hdlr");

    if (String.fromCharCode(...bytes.subarray(hdlr.data + 8, hdlr.data + 12)) !== handler) {
        throw new Error("Unexpected DASH track type.");
    }

    const sampleTable = children(bytes, required(children(bytes, required(media, "minf")), "stbl"));
    const stsd = required(sampleTable, "stsd");
    const codec = String.fromCharCode(...bytes.subarray(stsd.data + 12, stsd.data + 16));

    if (!(handler === "vide" ? ["avc1", "avc3", "vp09", "hvc1", "hev1", "av01"] : ["mp4a", "Opus"]).includes(codec)) {
        throw new Error("Unsupported or encrypted DASH codec.");
    }

    if (sampleTable.some(function (box) { return (["stco", "co64", "stts"].includes(box.type) && integer(bytes, box.data + 4)); })) {
        throw new Error("DASH file is not fragmented.");
    }

    const trex = required(children(bytes, required(movie, "mvex")), "trex");
    const tkhd = required(track, "tkhd");
    const oldId = integer(bytes, tkhd.data + (bytes[tkhd.data] === 1 ? 20 : 12));
    const clock = timing(bytes, required(media, "mdhd"));
    const movieClock = timing(bytes, required(movie, "mvhd"));
    const fragments = [];
    let duration = 0;

    for (let index = 0; index < top.length; index++) {
        const moof = top[index];

        if (moof.type !== "moof") continue;

        const mdat = top[index + 1];

        if (mdat?.type !== "mdat") {
            throw new Error("Unsupported DASH fragment layout.");
        }

        const fragment = children(bytes, moof);
        const trafs = fragment.filter(function (box) { return (box.type === "traf"); });

        if (trafs.length !== 1) {
            throw new Error("Expected one track in each fragment.");
        }

        const traf = children(bytes, trafs[0]);

        if (traf.some(function (box) { return (["senc", "saiz", "saio"].includes(box.type)); })) {
            throw new Error("Encrypted DASH tracks are unsupported.");
        }

        const tfhd = required(traf, "tfhd");
        const flags = integer(bytes, tfhd.data) & 0xffffff;

        if (integer(bytes, tfhd.data + 4) !== oldId) {
            throw new Error("DASH track IDs do not match.");
        }

        let position = tfhd.data + 8;
        const base = flags & 1 ? integer(bytes, position, true) : moof.start;

        if (flags & 1) position += 8;
        if (flags & 2) position += 4;

        const defaultDuration = flags & 8 ? integer(bytes, position) : integer(bytes, trex.data + 12);

        if (flags & 8) position += 4;

        const defaultSize = flags & 16 ? integer(bytes, position) : integer(bytes, trex.data + 16);
        const tfdt = required(traf, "tfdt");
        const decodeTime = integer(bytes, tfdt.data + 4, bytes[tfdt.data] === 1);
        let elapsed = 0;
        let dataEnd = mdat.data;

        for (const run of traf.filter(function (box) { return (box.type === "trun"); })) {
            const runFlags = integer(bytes, run.data) & 0xffffff;
            const count = integer(bytes, run.data + 4);
            let cursor = run.data + 8;
            let dataStart = dataEnd;

            if (runFlags & 1) {
                dataStart = base + view(bytes).getInt32(cursor);
                cursor += 4;
            }

            if (runFlags & 4) cursor += 4;

            if (count > 1000000) {
                throw new Error("Invalid DASH sample count.");
            }

            let sampleBytes = 0;

            for (let sample = 0; sample < count; sample++) {
                const sampleDuration = runFlags & 256 ? integer(bytes, cursor) : defaultDuration;

                if (runFlags & 256) cursor += 4;

                const sampleSize = runFlags & 512 ? integer(bytes, cursor) : defaultSize;

                if (runFlags & 512) cursor += 4;
                if (runFlags & 1024) cursor += 4;
                if (runFlags & 2048) cursor += 4;

                if (!sampleDuration || !sampleSize || cursor > run.end) {
                    throw new Error("Invalid DASH sample table.");
                }

                elapsed += sampleDuration;
                sampleBytes += sampleSize;
            }

            dataEnd = dataStart + sampleBytes;

            if (dataStart < mdat.data || dataEnd > mdat.end) {
                throw new Error("DASH sample points outside its media data.");
            }
        }

        if (!elapsed) {
            throw new Error("Empty DASH fragment.");
        }

        duration = Math.max(duration, decodeTime + elapsed);
        const output = copy(bytes, moof);

        write(output, tfhd.data - moof.start + 4, trackId);
        fragments.push({
            bytes: output,
            payload: bytes.subarray(mdat.start, mdat.end),
            time: decodeTime / clock.scale,
            originalOffset: moof.start,
            baseOffset: flags & 1 ? tfhd.data - moof.start + 8 : null,
            sequenceOffset: required(fragment, "mfhd").data - moof.start + 4,
        });
    }

    if (!fragments.length) {
        throw new Error("No complete DASH fragments found.");
    }

    const output = copy(bytes, tracks[0]);

    write(output, tkhd.data - tracks[0].start + (bytes[tkhd.data] === 1 ? 20 : 12), trackId);
    write(output, clock.durationOffset - tracks[0].start, duration, clock.wide);

    const defaults = copy(bytes, trex);

    write(defaults, trex.data - trex.start + 4, trackId);

    return {
        bytes: bytes,
        top: top,
        movie: movie,
        track: output,
        trex: defaults,
        fragments: fragments,
        duration: duration,
        clock: clock,
        movieClock: movieClock,
    };
}

function setMovieTiming(track, movieScale) {
    const childrenOfTrack = readMp4Boxes(track.track, 8);
    const tkhd = required(childrenOfTrack, "tkhd");
    const wide = track.track[tkhd.data] === 1;

    write(track.track, tkhd.data + (wide ? 28 : 20), Math.ceil(track.duration / track.clock.scale * movieScale), wide);

    const edits = childrenOfTrack.find(function (box) { return (box.type === "edts"); });

    if (!edits) return;

    const elst = children(track.track, edits).find(function (box) { return (box.type === "elst"); });

    if (!elst) return;

    const extended = track.track[elst.data] === 1;
    const count = integer(track.track, elst.data + 4);

    for (let index = 0; index < count; index++) {
        const offset = elst.data + 8 + index * (extended ? 20 : 12);
        const duration = integer(track.track, offset, extended);

        write(track.track, offset, Math.round(duration / track.movieClock.scale * movieScale), extended);
    }
}
// endregion

export function muxMp4Tracks(video, audio) {
    const tracks = [readTrack(video, "vide", 1)];

    if (audio) tracks.push(readTrack(audio, "soun", 2));

    const primary = tracks[0];
    const header = copy(primary.bytes, required(primary.movie, "mvhd"));
    const clock = timing(header, readMp4Boxes(header)[0]);
    const duration = Math.max(...tracks.map(function (track) { return (track.duration / track.clock.scale); }));

    write(header, clock.durationOffset, Math.ceil(duration * clock.scale), clock.wide);
    write(header, header.length - 4, tracks.length + 1);
    tracks.forEach(function (track) { return (setMovieTiming(track, clock.scale)); });

    const movie = box("moov", [header, ...tracks.map(function (track) { return (track.track); }), box("mvex", tracks.map(function (track) { return (track.trex); }))]);
    const parts = [copy(primary.bytes, required(primary.top, "ftyp")), movie];
    let offset = parts.reduce(function (sum, part) { return (sum + part.length); }, 0);
    let sequence = 1;

    for (const fragment of tracks
        .flatMap(function (track) { return (track.fragments); })
        .sort(function (a, b) { return (a.time - b.time); })) {
        write(fragment.bytes, fragment.sequenceOffset, sequence++);

        if (fragment.baseOffset !== null) {
            const base = integer(fragment.bytes, fragment.baseOffset, true);

            write(fragment.bytes, fragment.baseOffset, base + offset - fragment.originalOffset, true);
        }

        parts.push(fragment.bytes, fragment.payload);

        offset += fragment.bytes.length + fragment.payload.length;
    }

    // Source sidx/mfra offsets no longer apply to the combined file, so omit those optional indexes.
    return new Blob(parts, {
        type: "video/mp4",
    });
}
