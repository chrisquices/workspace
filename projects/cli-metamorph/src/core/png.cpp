#include "mm.hpp"
#include <zlib.h>
#include <cmath>
#include <cstring>

namespace mm {
namespace {
uint32_t be(string_view s) {
    uint32_t n = 0;
    for (unsigned char c : s) n = (n<<8) | c;
    return n;
}

string pack32(uint32_t n) {
    return {char(n>>24),char(n>>16),char(n>>8),char(n)};
}

string latin1(string_view s) {
    string value;
    for (unsigned char c : s) {
        if (c<128) value += c;
        else {
            value += char(0xc0|(c>>6));
            value += char(0x80|(c&63));
        }
    }
    return value;
}

string base64(string_view bytes) {
    constexpr auto alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    string out;
    out.reserve(4*((bytes.size()+2)/3));
    for (size_t i=0;i<bytes.size();i+=3) {
        auto n=be(bytes.substr(i,3))<<((3-std::min<size_t>(3,bytes.size()-i))*8);
        out+=alphabet[n>>18];
        out+=alphabet[(n>>12)&63];
        out+=i+1<bytes.size()?alphabet[(n>>6)&63]:'=';
        out+=i+2<bytes.size()?alphabet[n&63]:'=';
    }
    return out;
}

string toLatin1(string_view s) {
    string bytes;
    for (size_t i=0; i<s.size(); ++i) {
        auto c = static_cast<unsigned char>(s[i]);
        if (c < 128) bytes += char(c);
        else if ((c == 0xc2 || c == 0xc3) && i+1<s.size()) {
            ++i;
            bytes += char(((c & 3)<<6)|(s[i]&63));
        } else fieldError("unsupported_operation","custom","This PNG chunk requires Latin-1 text.");
    }
    return bytes;
}

[[noreturn]] void corrupt() {
    throw Error{1,"invalid_metadata","extract","Invalid PNG structure."};
}

string inflateBounded(string_view bytes, size_t cap) {
    z_stream z{};
    if (inflateInit(&z)!=Z_OK) corrupt();
    struct End { z_stream *p; ~End(){inflateEnd(p);} } end{&z};
    z.next_in = (Bytef *)bytes.data();
    z.avail_in = uInt(bytes.size());
    string out;
    int status;
    do {
        char buf[16384];
        z.next_out = reinterpret_cast<Bytef *>(buf);
        z.avail_out = sizeof(buf);
        status = inflate(&z,Z_NO_FLUSH);
        if (z.total_out > cap) limit("extract");
        out.append(buf,sizeof(buf)-z.avail_out);
    } while (status==Z_OK);
    if (status!=Z_STREAM_END || z.avail_in) corrupt();
    return out;
}

string compressText(const string &s) {
    uLongf n = compressBound(s.size());
    string out(n,'\0');
    if (compress2((Bytef *)out.data(),&n,(const Bytef *)s.data(),s.size(),6)!=Z_OK) writeError();
    out.resize(n);
    return out;
}

void emit(int fd, const string &type, const string &body) {
    auto crc = crc32(0,(const Bytef *)type.data(),4);
    crc = crc32(crc,(const Bytef *)body.data(),uInt(body.size()));
    writeAll(fd,pack32(uint32_t(body.size()))+type);
    writeAll(fd,body);
    writeAll(fd,pack32(uint32_t(crc)));
}

J decode(Chunk &chunk, const string &body, size_t &remaining) {
    size_t pos = 0;
    auto field = [&](){
        auto end = body.find('\0',pos);
        if (end == string::npos) corrupt();
        auto v = body.substr(pos,end-pos);
        pos = end+1;
        return v;
    };
    auto keyword = field();
    if (keyword.empty() || keyword.size()>79) corrupt();
    chunk.keyword = latin1(keyword);
    J result = {{"group","PNG"},{"family","PNG"},{"name",chunk.keyword},{"id",chunk.keyword},
                {"keyword",chunk.keyword},{"chunk",chunk.kind}};
    if (chunk.kind == "iTXt") {
        if (pos+2>body.size() || (body[pos]!=0 && body[pos]!=1) || body[pos+1]!=0) corrupt();
        chunk.compressed = body[pos]!=0;
        pos += 2;
        auto language = field(), translated = field();
        if (!utf8(language) || !utf8(translated)) corrupt();
        if (!language.empty()) result["language"] = language;
        if (!translated.empty()) result["translated_keyword"] = translated;
    } else if (chunk.kind == "zTXt" || chunk.kind == "iCCP") {
        if (pos==body.size() || body[pos++]!=0) corrupt();
        chunk.compressed = true;
    }
    chunk.prefix = pos;
    result["compressed"] = chunk.compressed;
    size_t max = std::min(remaining,textLimit);
    auto payload = string_view(body).substr(pos);
    if (!chunk.compressed && payload.size()>max) limit("extract");
    string value = chunk.compressed ? inflateBounded(payload,max) : string(payload);
    remaining -= value.size();
    if (chunk.kind=="iCCP") return {};
    if (chunk.kind=="iTXt") {
        if (!utf8(value)) {
            result["value"]={{"encoding","base64"},{"bytes",base64(value)}};
            return result;
        }
    } else value = latin1(value);
    result["value"] = std::move(value);
    return result;
}
}

void Png::scan(int fd, off_t length, J &record) {
    off_t pos = 8;
    size_t remaining = totalTextLimit;
    bool end = false, idat = false;
    uint32_t frames = 0;
    long double duration = 0;
    bool timing = true;
    try {
        while (pos < length) {
            if (chunks.size()>=100000) limit("extract");
            if (length-pos<12) corrupt();
            auto prefix = readAt(fd,pos,8);
            uint32_t len = be(prefix.substr(0,4));
            string type = prefix.substr(4);
            if (len>0x7fffffff || length-pos-12<len || (chunks.empty() && type!="IHDR")) corrupt();
            auto crc = crc32(0,(const Bytef *)type.data(),4);
            for (uint32_t offset=0; offset<len;) {
                auto block = readAt(fd,pos+8+offset,std::min(len-offset,262144u));
                crc = crc32(crc,(const Bytef *)block.data(),uInt(block.size()));
                offset += block.size();
            }
            if (crc != be(readAt(fd,pos+8+len,4))) corrupt();
            chunks.push_back({pos,len,type,{}});
            auto &chunk = chunks.back();
            pos += 12LL+len;
            if (type=="IHDR") {
                if (len!=13 || chunks.size()!=1) corrupt();
                auto b = readAt(fd,chunk.pos+8,13);
                uint32_t w = be(b.substr(0,4)), h = be(b.substr(4,4));
                if (!w || !h) corrupt();
                header = {{"encoded_width",w},{"encoded_height",h},{"bit_depth",uint8_t(b[8])},
                          {"has_alpha",b[9]==4 || b[9]==6}};
            } else if (type=="IDAT") idat = true;
            else if (type=="caBX") header["jumbf"]=true;
            else if (type=="tRNS") header["has_alpha"] = true;
            else if (type=="sRGB") header["color_space"] = "sRGB";
            else if (type=="acTL" && len==8) {
                auto b = readAt(fd,chunk.pos+8,8);
                header["frame_count"] = be(b.substr(0,4));
                header["loop_count"] = be(b.substr(4,4));
            } else if (type=="fcTL" && len==26) {
                ++frames;
                auto b = readAt(fd,chunk.pos+8+20,4);
                auto n=be(b.substr(0,2)), d=be(b.substr(2,2));
                if (!n) timing=false;
                duration += 1000000.L*n/(d?d:100);
            } else if (type=="IEND") {
                if (len || pos!=length) corrupt();
                end = true;
                break;
            } else if (oneOf(type,{"tEXt","iTXt","zTXt","iCCP"})) {
                try {
                    if (len>textLimit+65536) limit("extract");
                    J tag = decode(chunk,readAt(fd,chunk.pos+8,len),remaining);
                    if (!tag.is_null() && tag.at("value").is_object()) {
                        complete=false;
                        warn(record,"invalid_metadata","extract",{},"png");
                    }
                    if (!tag.is_null() && chunk.keyword!="XML:com.adobe.xmp" &&
                        !chunk.keyword.starts_with("Raw profile type ")) {
                        tag["chunk_index"] = chunks.size()-1;
                        text.push_back(std::move(tag));
                    }
                } catch (const Error &e) {
                    if (e.exit!=6 && e.code!="invalid_metadata") throw;
                    complete = false;
                    J omission = {{"source","png"},{"chunk",type},{"chunk_index",chunks.size()-1},
                                  {"reason",e.code},{"stored_size_bytes",len}};
                    if (!chunk.keyword.empty()) omission["keyword"] = chunk.keyword;
                    record["raw"]["omissions"].push_back(std::move(omission));
                    warn(record,e.code,"extract",{},"png");
                }
            }
        }
        if (!idat || !end || (header.contains("frame_count") && header["frame_count"]!=frames)) corrupt();
        if (timing && frames && header.contains("frame_count"))
            header["duration_us"] = llround(duration);
    } catch (const Error &e) {
        if (e.exit!=6 && e.code!="invalid_metadata") throw;
        complete = false;
        record["raw"]["omissions"].push_back({{"source","png"},{"reason",e.code}});
        warn(record,e.code,"extract",{},"png");
    }
}

string Chunk::encodeText(const J &value) const {
    const auto &text=value.get_ref<const string &>();
    if (text.size()>textLimit) limit("write");
    return kind=="iTXt"?text:toLatin1(text);
}

// ExifTool owns XMP only. Graft that packet into the original chunk stream,
// keeping unrelated text (including its original compression) byte-for-byte.
void Png::write(int src, int dst, const map<size_t,J> &changes, const J &appends, int xmp) const {
    if (!complete) writeError();
    string packet;
    if (xmp>=0) {
        struct stat st{};
        if (fstat(xmp,&st)) writeError();
        J record;
        Png edited;
        edited.scan(xmp,st.st_size,record);
        if (!edited.complete) writeError();
        for (auto &c : edited.chunks) if (c.keyword=="XML:com.adobe.xmp") {
            if (!packet.empty()) writeError();
            packet=readAt(xmp,c.pos,c.size+12);
        }
    }
    copyBytes(src,dst,0,8);
    // An existing comment after IDAT must still precede an appended one.
    size_t insert=0;
    for (size_t i=0;i<chunks.size();++i) {
        if (!insert && chunks[i].kind=="IDAT") insert=i;
        if (insert && oneOf(chunks[i].keyword,{"Comment","comment"})) insert=i+1;
    }
    bool inserted = false;
    for (size_t i=0; i<chunks.size(); ++i) {
        auto &c = chunks[i];
        if (c.kind=="IDAT" && !inserted) {
            inserted = true;
            if (!packet.empty()) writeAll(dst,packet);
        }
        if (i==insert) {
            for (const auto &item : appends) {
                auto key = str(item,"keyword");
                auto value = str(item,"value");
                if (value.size()>textLimit) limit("write");
                emit(dst,"iTXt",key+string(5,'\0')+value);
            }
        }
        if (xmp>=0 && c.keyword=="XML:com.adobe.xmp") continue;
        auto it = changes.find(i);
        if (it==changes.end()) copyBytes(src,dst,c.pos,12LL+c.size);
        else if (!it->second.is_null()) {
            string value = c.encodeText(it->second);
            if (c.compressed) value=compressText(value);
            emit(dst,c.kind,readAt(src,c.pos+8,c.prefix)+value);
        }
    }
}
}
