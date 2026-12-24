#include "edit.hpp"
#include <deque>
#include <fcntl.h>
#include <sys/file.h>

namespace mm {
namespace {
using namespace std::string_view_literals;
string recognize(string_view b) {
    if (b.starts_with("\x89PNG\r\n\x1a\n")) return "PNG";
    if (b.starts_with("\xff\xd8\xff")) return "JPEG";
    if (b.starts_with("GIF87a") || b.starts_with("GIF89a")) return "GIF";
    if (b.starts_with("II*\0"sv) || b.starts_with("MM\0*"sv)) return "TIFF";
    if (b.starts_with("RIFF") && b.size()>=12) {
        if (b.substr(8,4)=="WEBP") return "WEBP";
        if (b.substr(8,4)=="WAVE") return "WAV";
        if (b.substr(8,4)=="AVI ") return "AVI";
    }
    if (b.starts_with("fLaC")) return "FLAC";
    if (b.starts_with("ID3")) return "MP3";
    if (b.starts_with("OggS")) return b.size()>36 && b.substr(28,8)=="OpusHead" ? "OPUS" : "OGG";
    if (b.starts_with("\x1a\x45\xdf\xa3")) return "MKV";
    if (b.starts_with("%PDF-")) return "PDF";
    if (b.starts_with("PK\x03\x04")) return "ZIP";
    if (b.size()>=12 && b.substr(4,4)=="ftyp") {
        auto brand=b.substr(8,4);
        if (oneOf(brand,{"avif","avis"})) return "AVIF";
        if (oneOf(brand,{"heic","heix","hevc","hevx","mif1","msf1","heif"})) return "HEIC";
        if (brand=="M4A ") return "M4A";
        if (brand=="qt  ") return "MOV";
        return "MP4";
    }
    return {};
}

void omission(J &r, const string &source, const string &code) {
    r["raw"]["omissions"].push_back({{"source",source},{"reason",code}});
    warn(r,code,"extract",{},source);
}

// ExifTool may canonicalize keyword spelling, strip whitespace or combine
// the language with the key. Match one physical occurrence at a time.
void mergePng(J &tags, J &text) {
    map<string,std::deque<size_t>> candidates;
    for (size_t i=0; i<text.size(); ++i)
        candidates[str(text[i],"keyword")].push_back(i);
    for (auto &tag : tags) {
        if (str(tag,"group")!="PNG" || !oneOf(str(tag,"storage"),
            {"PNG-TextualData","PNG-CompressedText","PNG-InternationalText"})) continue;
        string key=str(tag,"id"), lang=str(tag,"language");
        if (!lang.empty() && key.ends_with("-"+lang)) key.resize(key.size()-lang.size()-1);
        auto it=candidates.find(key);
        if (it==candidates.end() || it->second.empty()) continue;
        auto &entry=text[it->second.front()];
        it->second.pop_front();
        entry.erase("name");
        entry.erase("id");
        tag.update(entry);
        entry=nullptr;
    }
    for (auto &tag : text) if (tag.is_object()) tags.push_back(std::move(tag));
    text.clear();
}

uint32_t little(string_view bytes) {
    uint32_t n=0;
    for (size_t i=bytes.size(); i>0; --i) n=(n<<8)|uint8_t(bytes[i-1]);
    return n;
}

void webp(const Input &file, J &record) {
    off_t pos=12;
    uint64_t duration=0;
    size_t count=0, chunks=0;
    J data=J::object();
    while (pos+8<=file.st.st_size && chunks++<100000) {
        auto h=readAt(file.fd,pos,8);
        auto len=little(h.substr(4));
        pos+=8;
        if (len>file.st.st_size-pos) {omission(record,"webp","invalid_metadata");return;}
        if (h.starts_with("C2PA")) data["jumbf"]=true;
        else if (h.starts_with("ANMF") && len>=16) {
            ++count;
            duration+=little(readAt(file.fd,pos+12,3));
        } else if (h.starts_with("ANIM") && len>=6) data["loop_count"]=little(readAt(file.fd,pos+4,2));
        else if (h.starts_with("VP8X") && len>=10) {
            auto vp=readAt(file.fd,pos,10);
            data["has_alpha"]=bool(vp[0]&16);
            data["encoded_width"]=little(vp.substr(4,3))+1;
            data["encoded_height"]=little(vp.substr(7,3))+1;
        }
        pos+=uint64_t(len)+(len%2);
    }
    if (pos!=file.st.st_size) {omission(record,"webp","invalid_metadata");return;}
    if (count) {
        data["frame_count"]=count;
        data["duration_us"]=duration*1000;
    }
    if (!data.empty()) record["raw"]["webp"]=std::move(data);
}

bool risky(const string &sig, string_view header, off_t size) {
    if (sig=="MP3" && header.size()>=10) {
        size_t n=0;
        for (int i=6; i<10; ++i) {
            if (uint8_t(header[i])>127) return true;
            n=(n<<7)|header[i];
        }
        if (n>64*MiB || off_t(n+10)>size) return true;
    }
    return false;
}

void validateRaw(const J &r) {
    auto fail = [](const string &code = "schema_incompatible") {
        throw Error{4,code,"normalize","A compatible raw read record is required."};
    };
    if (!r.is_object() || str(r,"schema")!=schemaId || str(r,"operation")!="read" ||
        !member(r,"path").is_string() || !member(r,"warnings").is_array()) fail();
    if (r.contains("id") && (str(r,"id").empty() || str(r,"id").size()>256)) fail();
    for (const auto &warning : r.at("warnings"))
        if (str(warning,"code").empty() || str(warning,"stage").empty()) fail();
    if (str(r,"status")=="error") {
        const auto &error=member(r,"error");
        if (str(error,"id").empty() || str(error,"stage").empty() || !member(error,"retryable").is_boolean() ||
            !member(error,"message").is_string() || r.contains("raw") || r.contains("data")) fail();
        return;
    }
    if (!r.contains("raw") && r.contains("data")) fail("raw_required");
    if (r.contains("error") || r.contains("data") || !oneOf(str(r,"status"),{"ok","partial"}) ||
        str(r,"revision").empty() || str(r,"extraction_id")!=extractorId()) fail();
    const auto &raw=r.at("raw");
    if (!raw.is_object() || !member(raw,"file").is_object() || !member(raw,"exiftool").is_array() ||
        !member(raw,"omissions").is_array() || !member(raw.at("file"),"size_bytes").is_number_unsigned() ||
        !member(raw.at("file"),"name").is_string()) fail();
    for (auto &tag : raw.at("exiftool")) {
        if (str(tag,"group").empty() || str(tag,"name").empty() || !tag.contains("value")) fail();
        if (tag.contains("keyword") && (!member(tag,"keyword").is_string() ||
            !member(tag,"chunk_index").is_number_unsigned() || str(tag,"group")!="PNG")) fail();
    }
    for (const auto &o : raw.at("omissions")) {
        if (str(o,"source").empty() || str(o,"reason").empty()) fail();
        if (o.value("required",false)) fail("reextract_required");
    }
    for (auto key : {"taglib","ffprobe","png","webp"})
        if (raw.contains(key) && !raw[key].is_object()) fail();
    auto objects=[&](const J &v) {
        if (!v.is_array() || !std::all_of(v.begin(),v.end(),[](auto &item){return item.is_object();})) fail();
    };
    if (raw.contains("document_custom")) objects(raw.at("document_custom"));
    if (raw.contains("taglib")) {
        const auto &tags=raw.at("taglib");
        objects(member(tags,"artwork"));
        if (tags.contains("comments")) objects(tags.at("comments"));
        auto &fields=member(tags,"fields");
        if (!fields.is_object()) fail();
        for (auto &values : fields)
            if (!values.is_array() || !std::all_of(values.begin(),values.end(),[](auto &v){return v.is_string();})) fail();
    }
    if (raw.contains("ffprobe")) {
        const auto &probe=raw.at("ffprobe");
        objects(member(probe,"streams"));
        if (!member(probe,"format").is_object()) fail();
        if (probe.contains("chapters")) objects(probe.at("chapters"));
        for (auto &stream : probe.at("streams")) {
            if (!member(stream,"index").is_number_unsigned()) fail();
            if (stream.contains("side_data_list")) objects(stream.at("side_data_list"));
        }
    }
}
}

Evidence capture(Runtime &runtime, const Input &file, bool verify) {
    Evidence result;
    auto &record=result.record;
    record=envelope("read",file.path);
    record["revision"]=revision(file.st);
    record["extraction_id"]=extractorId();
    record["raw"]={{"exiftool",J::array()},{"omissions",J::array()}};
    auto &raw=result.raw();
    raw["file"]=file.facts(record);
    auto header=readAt(file.fd,0,std::min<off_t>(file.st.st_size,64));
    auto sig=recognize(header);
    if (!sig.empty()) raw["signature"]=sig;
    if (sig=="PNG") {
        result.png.scan(file.fd,file.st.st_size,record);
        raw["png"]=result.png.header;
    }
    if (sig=="WEBP") webp(file,record);
    auto probe = [&](const string &source, auto operation) {
        try { operation(); }
        catch (const Error &e) {
            if (e.exit==130 || e.exit==3 || e.code=="package_invalid") throw;
            omission(record,source,e.code);
        } catch (const J::exception &) { omission(record,source,"invalid_metadata"); }
    };
    bool unsafe = risky(sig,header,file.st.st_size);
    if (unsafe || !result.png.complete) {
        omission(record,"exiftool",unsafe?"resource_limit":"unsafe_input");
    } else probe("exiftool",[&] {
        auto ext=file.extension();
        if (ext.size()>16 || !std::all_of(ext.begin(),ext.end(),[](unsigned char c){return std::isalnum(c);})) ext="";
        auto info=runtime.run("perl",{verify?"verify":"read",ext},file.fd);
        raw["exiftool"]=std::move(info.at("tags"));
        if (!info.at("document_custom").empty()) raw["document_custom"]=std::move(info["document_custom"]);
        for (auto &om : info.at("omissions")) {
            warn(record,str(om,"reason","resource_limit"),"extract",{},str(om,"source"));
            raw["omissions"].push_back(om);
        }
        for (auto &w : info.at("warnings")) {
            auto code=w.get<string>();
            if (code=="unknown_format" && sig.empty()) continue;
            if (code=="unknown_segment" && sig=="JPEG") {
                warn(record,code,"extract",{},"exiftool",false);
                continue;
            }
            warn(record,"invalid_metadata","extract",{},"exiftool");
        }
    });
    if (sig=="PNG") mergePng(raw["exiftool"],result.png.text);
    string mime;
    for (auto &tag : raw["exiftool"]) if (str(tag,"group")=="File") {
        if (str(tag,"name")=="FileType" && result.format.empty()) result.format=str(tag,"value");
        if (str(tag,"name")=="MIMEType" && mime.empty()) mime=str(tag,"value");
    }
    auto &fmt=result.format;
    if (fmt.empty()) fmt=sig;
    if (sig=="WEBP") fmt="WEBP";
    if (sig=="OPUS") fmt="OPUS";
    if (sig=="PNG") fmt="PNG";
    if (fmt.empty() && str(record,"status")=="ok") warn(record,"unknown_format","extract",{},"exiftool",false);
    if (!fmt.empty()) raw["container"]=fmt;
    if (!unsafe && oneOf(fmt,{"MP3","FLAC","M4A","MP4","OPUS","OGG"}))
        probe("taglib",[&] {raw["taglib"]=runtime.run("tags",{"read",fmt},file.fd);});

    static const set<string> streams={"MP3","FLAC","M4A","M4V","MP4","MOV","MKV","MKA","WEBM","OGG",
        "OPUS","WAV","AVI","AIFF","AAC","AC3","DTS","MPEG","M2TS","WMV","WMA","ASF","APE","CAF",
        "WV","DSF","FLV","MKV","MXF","AMR","TTA","3GP","3G2","M4B","M4P","VOB","MPG"};
    if (!unsafe && (streams.contains(fmt) || ((mime.starts_with("audio/") || mime.starts_with("video/")) &&
            !oneOf(fmt,{"HEIF","HEIC","AVIF"})))) {
        probe("ffprobe",[&] {
            auto technical=runtime.run("ffprobe",{"-v","error","-of","json","-show_error","-show_format",
                "-show_streams","-show_chapters","-protocol_whitelist","fd","-max_alloc","67108864",
                "-probesize","8388608","-analyzeduration","5000000","-threads","1","-fd","3","-i","fd:"},file.fd);
            auto &format=technical.at("format");
            format.erase("filename");
            if (!technical.at("streams").is_array() || technical.at("streams").empty())
                warn(record,"invalid_metadata","extract",{},"ffprobe");
            raw["ffprobe"]=std::move(technical);
        });
    }
    file.check();
    return result;
}

Row replay(const J &line) {
    if (!line.is_object() || line.size()!=2 || !line.contains("result") || !line.contains("error"))
        return failure(envelope("read",""),{4,"schema_incompatible","normalize","Expected a raw response."});
    const auto &error=line.at("error");
    bool failed=!error.is_null();
    J input=failed?member(error,"record"):line.at("result");
    if (!input.is_object() || input.contains("error") || failed!=(str(input,"status")=="error") ||
        (failed && !line.at("result").is_null()))
        return failure(envelope("read",""),{4,"schema_incompatible","normalize","Invalid raw response."});
    if (failed) {
        input["error"]=error;
        input["error"].erase("record");
    }
    J record=envelope("read",str(input,"path"));
    if (member(input,"id").is_string()) record["id"]=input.at("id");
    try {
        validateRaw(input);
        if (str(input,"status")=="error") return {input,1};
        for (auto key : {"revision","extraction_id","status","warnings","raw"}) record[key]=input.at(key);
        auto model=normalize(record);
        record.erase("raw");
        exactNumbers(model.data);
        record["data"]=std::move(model.data);
        record["normalizer_id"]=normalizerId();
        int code=str(record,"status")=="partial"?5:0;
        return {std::move(record),code};
    } catch (const Error &e) { return failure(std::move(record),e); }
      catch (const std::exception &) {
        return failure(std::move(record),{4,"schema_incompatible","normalize","Malformed raw extraction evidence."});
    }
}

Row inspect(Runtime &runtime, const Options &o, const string &path, const string &id) {
    J record=envelope(o.op,path);
    if (!id.empty()) record["id"]=id;
    try {
        Input file(path);
        if (o.mutation()) {
            if (flock(file.fd,LOCK_EX|LOCK_NB)) writeError("write_conflict");
            file.check();
            if (!o.revision.empty() && o.revision!=revision(file.st)) writeError("stale_revision");
        }
        auto evidence=capture(runtime,file,o.mutation());
        if (!id.empty()) evidence.record["id"]=id;
        evidence.record["operation"]=o.op;
        if (o.raw) {
            int status=str(evidence.record,"status")=="ok" ? 0 : 5;
            return {std::move(evidence.record),status};
        }
        auto model=normalize(evidence.record);
        if (o.op=="capabilities" || o.dryRun) checkWriteLayout(file,model);
        record=std::move(evidence.record);
        evidence.record=J{{"raw",std::move(record["raw"])}};
        record.erase("raw");
        record["normalizer_id"]=normalizerId();
        if (o.op=="read") {
            exactNumbers(model.data);
            record["data"]=std::move(model.data);
        }
        else if (o.op=="get") {
            auto parts=pathOf(o.field);
            expandNativeText(model,model.data,parts);
            auto v=at(model.data,parts);
            if (!v) fieldError("field_missing",o.field);
            record["field"]=o.field;
            record["value"]=*v;
            exactNumbers(record["value"]);
        } else if (o.op=="capabilities") {
            record["format"]=model.format.empty()?"unknown":model.format;
            record["fields"]=capabilities(file,model,str(record,"status")=="partial");
        } else {
            if (o.mutation() && str(record,"status")=="partial") {
                if (!o.field.empty()) {
                    auto field=formatPath(pathOf(o.field));
                    if (model.conflicts.contains(field) ||
                        (field.starts_with("generation.") && (model.conflicts.contains("generation") ||
                        model.recipe.ambiguous.contains("generation") || model.recipe.ambiguous.contains(field))))
                        fieldError("ambiguous_target",field);
                }
                fieldError("unsupported_operation",o.field,"Incomplete metadata prevents safe verification.");
            }
            record.update(operate(runtime,o,file,evidence,model));
        }
        if (!o.mutation()) file.check();
        int status=str(record,"status")=="ok"?0:5;
        return {std::move(record),status};
    } catch (const Error &e) { return failure(std::move(record),e); }
      catch (const J::exception &) {
        return failure(std::move(record),{1,"invalid_metadata","extract","Invalid metadata structure."});
    }
}
}
