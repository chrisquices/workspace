#import <Foundation/Foundation.h>
#include "look.hpp"
#include <mach/mach.h>

namespace look {
unsigned workers(unsigned requested, size_t count) {
    requested = min<size_t>(requested, max<size_t>(1, count));
    if (requested <= 1)
        return 1;
    auto host = mach_host_self();
    vm_statistics64_data_t stats{};
    mach_msg_type_number_t n = HOST_VM_INFO64_COUNT;
    auto ok = host_statistics64(host, HOST_VM_INFO64, reinterpret_cast<host_info64_t>(&stats), &n);
    mach_port_deallocate(mach_task_self(), host);
    uint64_t available =
        ok == KERN_SUCCESS ? (uint64_t(stats.free_count) + stats.inactive_count) * vm_page_size : 0;
    unsigned allowed =
        max<uint64_t>(1, (max<uint64_t>(available, 512ULL << 20) - (512ULL << 20)) / (3ULL << 30));
    if (allowed < requested)
        cerr << "Memory budget reduced --parallel " << requested << " to " << allowed << " ("
             << (available >> 20) << " MiB estimated available).\n";
    return min(requested, allowed);
}

string b64(const void *ptr, size_t n) {
    @autoreleasepool {
        NSData *data = [NSData dataWithBytes:ptr length:n];
        return string([data base64EncodedStringWithOptions:0].UTF8String);
    }
}
Bytes unbase(const string &s) {
    @autoreleasepool {
        NSData *data = [[NSData alloc] initWithBase64EncodedData:[NSData dataWithBytes:s.data()
                                                                                length:s.size()]
                                                         options:0];
        if (!data || !data.length)
            throw runtime_error("Invalid Base64 fingerprint");
        auto p = static_cast<const uint8_t *>(data.bytes);
        return Bytes(p, p + data.length);
    }
}
string Digest::finish() const {
    array<uint8_t, 32> result;
    blake3_hasher_finalize(&h, result.data(), result.size());
    return b64(result.data(), result.size());
}
string fileHash(const fs::path &path) {
    ifstream file(path, ios::binary);
    if (!file)
        throw runtime_error("Cannot open file");
    Digest h;
    Bytes chunk(1 << 20);
    while (file) {
        file.read(reinterpret_cast<char *>(chunk.data()), chunk.size());
        h.add(chunk.data(), file.gcount());
    }
    if (!file.eof() || file.bad())
        throw runtime_error("Cannot read complete file");
    return h.finish();
}

Json Record::json() const {
    Json parts = Json::array();
    parts.push_back(
        {{"kind", "binary"}, {"space", binarySpace}, {"encoding", "base64"}, {"fingerprint", hash}});
    auto encode = [&](const vector<Sample> &samples, bool visual) {
        if (samples.empty())
            return;
        vector<uint16_t> buf;
        vector<int64_t> stamps;
        for (const auto &s : samples) {
            stamps.push_back(s.ms);
            for (float value : s.v) {
                __fp16 half = value;
                buf.push_back(bit_cast<uint16_t>(half));
            }
        }
        parts.push_back({{"kind", visual ? "visual" : "sound"},
                         {"model", visual ? "CopyNCE ViT-S" : "LAION Neural Audio Fingerprint"},
                         {"space", visual ? imageSpace : soundSpace},
                         {"encoding", "float16-le-base64"},
                         {"dimensions", visual ? 512 : 128},
                         {"times_ms", stamps},
                         {"fingerprint", b64(buf.data(), buf.size() * 2)}});
    };
    encode(frames, true);
    encode(audio, false);
    if (!terms.empty()) {
        vector<uint64_t> counts;
        for (auto [key, n] : terms) {
            counts.push_back(key);
            counts.push_back(n);
        }
        parts.push_back({{"kind", "text"},
                         {"space", textSpace},
                         {"encoding", "uint64-le-base64"},
                         {"fingerprint", b64(sketch.data(), 8 * sketch.size())},
                         {"counts", b64(counts.data(), 8 * counts.size())}});
    }
    Json result = {{"type", "fingerprint"}, {"id", id}, {"bytes", size}, {"media", kind}, {"parts", parts}};
    if (!decoded.empty())
        result["content_hash"] = decoded;
    if (!audioHash.empty())
        result["audio_hash"] = audioHash;
    if (duration)
        result["duration_ms"] = duration;
    if (!warning.empty())
        result["warning"] = warning;
    return result;
}

static string hashField(const string &value) {
    if (value.size() != 44 || unbase(value).size() != 32)
        throw runtime_error("Invalid digest");
    return value;
}
Record Record::parse(const Json &row) {
    if (!row.is_object() || row.size() != 2 || !row.contains("result") ||
        !row.contains("error") || !row.at("error").is_null() || !row.at("result").is_object())
        throw runtime_error("Expected a successful extract response. Check the catalog for failed files.");
    const auto &obj = row.at("result");
    Record r;
    if (obj.at("type") != "fingerprint" || !obj.at("parts").is_array())
        throw runtime_error("Expected a fingerprint record");
    r.id = obj.at("id");
    r.kind = obj.at("media");
    if (!obj.at("bytes").is_number_unsigned())
        throw runtime_error("Invalid byte count");
    r.size = obj.at("bytes");
    if (obj.contains("duration_ms") && !obj.at("duration_ms").is_number_unsigned())
        throw runtime_error("Invalid duration");
    r.duration = obj.value("duration_ms", int64_t(0));
    if (r.id.empty() || r.id.size() > 8192 || r.duration < 0 || r.duration > 31536000000LL ||
        !set<string>{"binary", "image", "audio", "video", "text", "document"}.contains(r.kind))
        throw runtime_error("Invalid fingerprint metadata");
    if (obj.contains("warning"))
        r.warning = obj.at("warning");
    if (obj.contains("content_hash"))
        r.decoded = hashField(obj.at("content_hash"));
    if (obj.contains("audio_hash"))
        r.audioHash = hashField(obj.at("audio_hash"));
    set<string> seen;
    for (auto &p : obj.at("parts")) {
        string kind = p.at("kind"), space = p.at("space"), encoding = p.at("encoding");
        if (!seen.insert(kind).second)
            throw runtime_error("Repeated fingerprint component");
        if (kind == "binary" && space == binarySpace && encoding == "base64") {
            r.hash = hashField(p.at("fingerprint"));
        } else if ((kind == "visual" && space == imageSpace) || (kind == "sound" && space == soundSpace)) {
            bool visual = kind == "visual";
            size_t dims = visual ? 512 : 128;
            auto &dest = visual ? r.frames : r.audio;
            const Json &times = p.at("times_ms");
            Bytes data = unbase(p.at("fingerprint"));
            if (encoding != "float16-le-base64" || p.at("dimensions") != dims || !times.is_array() ||
                times.size() > 1024 || data.size() != 2 * dims * times.size())
                throw runtime_error("Invalid vector layout");
            size_t offset = 0;
            for (auto &time : times) {
                if (!time.is_number_unsigned())
                    throw runtime_error("Invalid timestamp");
                int64_t ms = time.get<int64_t>();
                if (ms < 0 || ms > r.duration || (!dest.empty() && dest.back().ms >= ms))
                    throw runtime_error("Invalid timestamp");
                Vec v(dims);
                for (float &x : v) {
                    __fp16 half;
                    memcpy(&half, data.data() + offset, 2);
                    offset += 2;
                    x = half;
                }
                float norm = inner_product(v.begin(), v.end(), v.begin(), 0.f);
                if (!(norm > .97f && norm < 1.03f))
                    throw runtime_error("Invalid vector norm");
                dest.push_back({ms, move(v)});
            }
        } else if (kind == "text" && space == textSpace && encoding == "uint64-le-base64") {
            auto s = unbase(p.at("fingerprint")), c = unbase(p.at("counts"));
            if (s.size() != 128 * 8 || c.size() % 16 || c.size() > 16 * 65536)
                throw runtime_error("Invalid text sketch");
            r.sketch.resize(128);
            memcpy(r.sketch.data(), s.data(), s.size());
            for (size_t i = 0; i < c.size(); i += 16) {
                uint64_t key, count;
                memcpy(&key, &c[i], 8);
                memcpy(&count, &c[i + 8], 8);
                if (!count || count > UINT32_MAX || (!r.terms.empty() && key <= r.terms.back().first))
                    throw runtime_error("Invalid text counts");
                r.terms.emplace_back(key, count);
            }
        } else
            throw runtime_error(
                "incompatible_fingerprint: Rescan the original file with this version of LookAlike.");
    }
    if ((r.kind == "audio" && (r.audioHash.empty() || (!r.decoded.empty() && r.decoded != r.audioHash))) ||
        ((r.kind == "audio" || r.kind == "video") && !r.duration) ||
        (!r.audio.empty() && r.audioHash.empty()) ||
        (!r.decoded.empty() && (r.kind == "binary" || r.kind == "document")) ||
        (!r.audioHash.empty() && r.kind != "audio" && r.kind != "video") ||
        (!r.terms.empty() && r.kind != "text" && r.kind != "document") || r.hash.empty() ||
        (r.kind == "image" && r.frames.size() != 1) || (r.kind == "video" && r.frames.empty()) ||
        (!r.frames.empty() && r.kind != "video" && r.kind != "image") ||
        (!r.audio.empty() && r.kind != "audio" && r.kind != "video"))
        throw runtime_error("Inconsistent fingerprint parts");
    return r;
}
} // namespace look
