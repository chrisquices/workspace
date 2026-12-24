#include "edit.hpp"
#include <sys/mount.h>

namespace mm {
bool audioWriter(const string &format) {return oneOf(format,{"MP3","FLAC","M4A","MP4"});}
bool indexedResource(const Path &path) {
    return path.size()==2 && path.back().indexed() && oneOf(path.front().key,{"artwork","thumbnails","attachments"});
}

bool writableInPlace(const Input &file) {
    const auto &s=file.st;
    struct statfs volume{};
    auto dir=fs::path(file.path).parent_path();
    if (dir.empty()) dir=".";
    return s.st_uid==geteuid() && s.st_nlink==1 && !(s.st_flags&(UF_IMMUTABLE|SF_IMMUTABLE|UF_APPEND|SF_APPEND)) &&
        !(s.st_mode&(S_ISUID|S_ISGID)) && (s.st_mode&0222) && !access(file.path.c_str(),W_OK) &&
        !access(dir.c_str(),W_OK|X_OK) && !fstatfs(file.fd,&volume) && (volume.f_flags&MNT_LOCAL);
}

namespace {
string typeOf(const J *value) {
    if (!value) return "unknown";
    if (value->is_number_integer()) return "integer";
    if (value->is_number()) return "number";
    return value->type_name();
}
bool conflict(const Model &m,const string &field) {
    for (auto &k : m.conflicts)
        if (field==k || field.starts_with(k+".") || field.starts_with(k+"[")) return true;
    return false;
}
bool hasLegacyMirror(const Model &m,const string &field) {
    return m.conflicts.contains("legacy_tags") && (field.starts_with("music.") || field=="comments");
}
}

Permission allowed(const Model &m,const string &field,const J *value) {
    auto path=pathOf(field);
    bool present=value!=nullptr;
    auto top=path[0].key;
    const auto &fmt=m.format;
    bool audio=audioWriter(fmt);
    bool photos=oneOf(fmt,{"JPEG","TIFF"});
    bool xmp=photos || fmt=="PNG";
    bool index=path.back().indexed();
    string base=field;
    if (index) {
        auto p=path;
        p.pop_back();
        base=formatPath(p);
    }
    Permission result{typeOf(value),"",{}};
    auto &ops=result.ops;
    auto deny=[&](string reason){result.reason=reason;return result;};
    if (present) ops.push_back("get");
    bool resource=indexedResource(path);
    if (resource) {
        result.type="binary";
        if (present && value->contains("sha256") && oneOf(str(*value,"mime_type"),{"image/jpeg","image/png"}) &&
            (top=="thumbnails" || (top=="artwork" && m.bindings.contains("artwork") &&
             value->contains("width") && value->contains("height") && str(*value,"stored_mime_type")!="-->")) &&
            value->value("size_bytes",uint64_t(-1))<=pictureLimit) ops.push_back("extract");
    } else if (present && !oneOf(top,{"artwork","thumbnails","attachments"}) &&
               !oneOf(top,{"file","unrecognized","conflicts"})) ops.push_back("extract");
    if (m.conflicts.contains("protected")) return deny("protected_file");
    if (conflict(m,field) || hasLegacyMirror(m,base)) return deny("ambiguous_target");
    if (m.conflicts.contains("unsupported_layout") || (audio && m.conflicts.contains("taglib")))
        return deny("unsupported_layout");
    auto scalarOps=[&](bool remove=true){
        if (!index || present) ops.push_back("set");
        if (present) {
            ops.push_back("update");
            if (remove) ops.push_back("delete");
            ops.push_back("copy");
        }
        return result;
    };
    if (top=="artwork" && audio && m.bindings.contains("artwork")) {
        if (field=="artwork") {
            result.type="array";
            ops.push_back("add");
            if (present && !value->empty()) {
                ops.push_back("delete");ops.push_back("copy");
            }
            return result;
        }
        if (resource && present && result.has("extract")) {
            auto permission=scalarOps();
            if (value->contains("stored_mime_type") || value->contains("role_id"))
                std::erase(permission.ops,"copy");
            return permission;
        }
        return deny("derived");
    }
    if (oneOf(top,{"location","camera","rights","music"}) && path.size()==1 &&
        (top=="music"?audio:photos) && present && value->is_object()) {
        for (auto &[key,v] : value->items()) {
            auto perm=allowed(m,childKey(top,key),&v);
            if (!perm.has("delete")) return deny(perm.reason.empty()?"read_only":perm.reason);
        }
        ops.push_back("delete");ops.push_back("copy");
        return result;
    }
    if (top=="custom" && xmp) {
        if (path.size()==1) {
            result.type="object";
            ops.push_back("set");
            if (present) {
                ops.push_back("update");ops.push_back("copy");ops.push_back("delete");
            }
            return result;
        }
        if (path[1].indexed()) return deny("type_mismatch");
        auto k=childKey("custom",path[1].key);
        if (m.bindings.contains(k)) {
            auto &native=m.bindings.at(k);
            if (native.size()>1) {
                if (path.size()==2) {
                    result.type="array";
                    ops.push_back("delete");
                    return result;
                }
                if (path.size()!=3 || !index) return deny("type_mismatch");
            }
            if (path.size()==2 || native.size()>1) {
                result.type="string";
                return scalarOps();
            }
        }
        if (present && value->is_array()) ops.push_back("add");
        if (!present && !index) ops.push_back("add");
        return scalarOps();
    }
    if (top=="generation") {
        if (m.recipe.ambiguous.contains("generation") || m.recipe.ambiguous.contains(field))
            return deny("ambiguous_target");
        if (field=="generation.workflow" && fmt=="PNG" && present) {
            ops.push_back("update");ops.push_back("set");
            return result;
        }
        if (oneOf(fmt,{"PNG","JPEG","WEBP","TIFF"}) && present && m.recipe.tokens.contains(field))
            return scalarOps(false);
        return deny("read_only");
    }
    if (base=="comments" || base=="keywords") {
        result.type=index?"string":"array";
        if (base=="comments" && fmt=="TIFF") {
            // TIFF has one EXIF UserComment. A recipe may own that slot.
            if (m.recipe.source.native=="ExifIFD:UserComment" ||
                (m.bindings.contains(base) && (m.bindings.at(base).size()!=1 ||
                 m.bindings.at(base).front().native!="ExifIFD:UserComment"))) return deny("unsupported_layout");
            if (!index && !present) ops.push_back("add");
            return scalarOps();
        }
        bool supported=base=="comments" ? (fmt=="JPEG" || fmt=="PNG" || audio) : photos;
        if (!supported) return deny("unsupported_format");
        if (base=="comments" && m.bindings.contains(base))
            for (auto &binding : m.bindings.at(base))
                if (binding.native=="ExifIFD:UserComment") return deny("unsupported_layout");
        if (!index) ops.push_back("add");
        return scalarOps();
    }
    for (auto &spec : musicFields) if (base==spec.path && top=="music") {
        bool multiple=oneOf(spec.key,{"ARTIST","GENRE","ALBUMARTIST"});
        if (!present) result.type=spec.path.ends_with("_number")?"integer":"string";
        if (!audio) return deny("unsupported_format");
        if (index && !multiple) return deny("unsupported_layout");
        if (!index && multiple && !(fmt=="MP3" && m.bindings.contains("id3_version") &&
            m.bindings.at("id3_version")[0].native=="3")) ops.push_back("add");
        return scalarOps();
    }
    if (audio && oneOf(field,{"music.track_total","music.disc_total"})) {
        result.type="integer";
        return scalarOps();
    }
    for (auto &rule : registry()) if (base==rule.field) {
        result.type=index?"string":rule.type;
        if (!rule.writable) return deny("read_only");
        if (!photos) return deny("unsupported_format");
        if (index && rule.type!="array") return deny("type_mismatch");
        if (rule.type=="array" && !index) ops.push_back("add");
        return scalarOps();
    }
    return deny(oneOf(top,{"file","image","video","audio","subtitles","attachments","media","timestamps"})?
                "derived":"read_only");
}

J capabilities(const Input &file,const Model &model,bool partial) {
    J result=J::object();
    bool inPlace=writableInPlace(file);
    auto add=[&](const string &path,const J *v) {
        auto perm=allowed(model,path,v);
        if (!v && !perm.reason.empty() && perm.reason!="ambiguous_target") return;
        J entry={{"type",perm.type},{"present",v!=nullptr}};
        if (partial && perm.reason.empty()) {
            std::erase_if(perm.ops,[](auto &op){return op!="get" && op!="extract";});
            perm.reason="incomplete_evidence";
        }
        if (!perm.reason.empty()) entry["reason"]=perm.reason;
        if (perm.has("set") || perm.has("delete") || perm.has("add")) {
            entry["in_place"]=inPlace;
            if (!inPlace) entry["in_place_restriction"]=file.st.st_nlink>1?"multiple_links":"not_writable";
        }
        entry["operations"]=perm.ops;
        if (path=="artwork") {
            entry["roles"]=oneOf(model.format,{"MP3","FLAC"})?J(roles):J::array();
            entry["mime_types"]={"image/jpeg","image/png"};
            entry["max_size_bytes"]=pictureLimit;
        }
        if (perm.type=="binary" && v) entry["resource"]=*v;
        if (path=="custom") entry["supports_nested_keys"]=perm.has("set");
        result[path]=std::move(entry);
    };
    auto walk=[&](auto &self,const string &path,const J &v,size_t depth)->void {
        if (depth>pathLimit || result.size()>=100000 || path.size()>4096) limit("normalize");
        if (!path.empty()) add(path,&v);
        if (oneOf(path,{"generation.workflow","generation.prompt_graph","unrecognized","conflicts"})) return;
        if (v.is_object()) {
            for (auto &[key,item] : v.items()) if (!key.empty()) self(self,childKey(path,key),item,depth+1);
        } else if (v.is_array()) {
            for (size_t i=0; i<v.size(); ++i) self(self,path+"["+std::to_string(i)+"]",v[i],depth+1);
        }
    };
    walk(walk,"",model.data,0);
    for (auto &rule : registry()) if (rule.writable && !result.contains(rule.field)) add(rule.field,nullptr);
    for (auto &s : musicFields) if (!result.contains(s.path)) add(s.path,nullptr);
    for (string field : {"music.track_total","music.disc_total","artwork","custom","comments"})
        if (!result.contains(field)) add(field,nullptr);
    return result;
}
}
