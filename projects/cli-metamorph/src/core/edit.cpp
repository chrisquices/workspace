#include "edit.hpp"
#include <cmath>
#include <fcntl.h>

namespace mm {
namespace {
[[noreturn]] void mismatch(const string &field) { fieldError("type_mismatch",field); }
[[noreturn]] void unsupported(const string &field) {fieldError("unsupported_operation",field);}
[[noreturn]] void ambiguous(const string &field) {fieldError("ambiguous_target",field);}

void textValue(const J &v,const string &field) {
    if (!v.is_string() || v.get_ref<const string &>().find('\0')!=string::npos) mismatch(field);
    if (v.get_ref<const string &>().size()>textLimit) limit("request");
}

J typed(const string &path,const string &type,J v,bool plain) {
    if (path.ends_with(".seed")) {
        auto n=integer<uint64_t>(scalar(v));
        if (!n) mismatch(path);
        return std::to_string(*n);
    }
    if (type=="integer") {
        if (!plain && !v.is_number_integer()) mismatch(path);
        auto n=integer<unsigned>(scalar(v));
        if (!n || *n==0 || *n>65535) mismatch(path);
        return *n;
    }
    if (type=="number") {
        auto n=decimal(v);
        if ((!plain && !v.is_number()) || !n) mismatch(path);
        if ((path=="location.latitude" && std::abs(*n)>90) ||
            (path=="location.longitude" && std::abs(*n)>180) ||
            (path.ends_with(".denoise") && (*n<0 || *n>1)) ||
            (oneOf(path,{"camera.f_number","camera.focal_length_mm","camera.exposure_seconds"}) && *n<=0) ||
            (path=="location.accuracy_m" && *n<0)) mismatch(path);
        return *n;
    }
    if (type=="array") {
        if (plain || !v.is_array()) mismatch(path);
        for (auto &x : v) textValue(x,path);
    } else textValue(v,path);
    return v;
}

void assign(J &tree,const Path &path,const string &op,const J &value,string &assigned) {
    J *cursor=&tree;
    const auto field=formatPath(path);
    for (size_t i=0; i<path.size(); ++i) {
        bool leaf=i+1==path.size();
        auto &part=path[i];
        if (part.indexed()) {
            if (!cursor->is_array()) mismatch(field);
            if (part.index>=cursor->size()) fieldError("field_missing",field);
            if (leaf && op=="delete") {cursor->erase(part.index);return;}
            cursor=&cursor->at(part.index);
        } else {
            if (!cursor->is_object()) mismatch(field);
            if (!cursor->contains(part.key)) {
                if (!(op=="set" || (op=="add" && (leaf || i==0)))) fieldError("field_missing",field);
                if (!leaf && path[i+1].indexed()) fieldError("field_missing",field);
                (*cursor)[part.key]=leaf && op=="add"?J::array():J::object();
            }
            if (leaf && op=="delete") {cursor->erase(part.key);return;}
            cursor=&cursor->at(part.key);
        }
    }
    if (op=="add") {
        if (!cursor->is_array()) mismatch(field);
        assigned=field+"["+std::to_string(cursor->size())+"]";
        cursor->push_back(value);
    } else *cursor=value;
}

// Whole metadata and group transfers overlay properties. Arrays are values,
// and a JSON null has no special deletion meaning.
void overlay(J &destination,const J &source,const string &field) {
    if (destination.is_object()!=source.is_object()) mismatch(field);
    if (!source.is_object()) {destination=source;return;}
    for (auto &[key,value] : source.items()) {
        auto old=destination.find(key);
        if (old==destination.end()) destination[key]=value;
        else overlay(*old,value,childKey(field,key));
    }
}

const Rule *ruleFor(const string &name) {
    for (auto &rule : registry()) if (rule.field==name) return &rule;
    return nullptr;
}

bool hasRole(const string &format) {return format=="MP3" || format=="FLAC";}
string imageFormat(const string &mime) {
    if (mime=="image/png") return "PNG";
    if (mime=="image/jpeg") return "JPEG";
    fieldError("invalid_resource","artwork");
}

void references(const J &a,const J &b,const string &path) {
    if (!a.is_object() || !b.is_object()) mismatch(path);
    auto &nodes=member(a,"nodes"), &others=member(b,"nodes");
    if (nodes.size()!=others.size() || member(a,"links")!=member(b,"links")) ambiguous(path);
    for (size_t i=0; i<nodes.size(); ++i) {
        for (auto key : {"id","type","inputs","outputs","widgets_values"})
            if (member(nodes[i],key)!=member(others[i],key)) ambiguous(path);
    }
}

class Planner {
    Runtime &runtime;
    const Options &o;
    const Input &target;
    const Evidence &evidence;
    const Model &m;
    Plan &plan;
    J &tree;
    set<string> nestedText;
    set<std::pair<size_t,size_t>> physical;
    string format;
    bool audio;

    void checkPermission(const string &op,const string &field,const J *existing) const {
        auto permission=allowed(m,field,existing);
        if (permission.reason=="ambiguous_target") ambiguous(field);
        if (!existing && (op=="delete" || op=="update" || pathOf(field).back().indexed()))
            fieldError("field_missing",field);
        if (permission.has(op)) return;
        if (permission.reason=="read_only" || permission.reason=="derived") fieldError("read_only",field);
        if (permission.reason=="type_mismatch") mismatch(field);
        unsupported(field);
    }

    void applyValue(const string &op,const Path &path,J v,bool plain=false) {
        const string field=formatPath(path);
        const auto &top=path.front().key;
        bool index=path.back().indexed();
        string base=index?formatPath(Path(path.begin(),path.end()-1)):field;
        if (expandNativeText(m,tree,path)) nestedText.insert(childKey("custom",path[1].key));
        const J *old=at(tree,path);
        if (op=="delete" && path.size()==1 && old && old->is_object() &&
            oneOf(top,{"camera","rights","location","music","custom"})) {
            auto copy=*old;
            if (copy.empty()) fieldError("field_missing",field);
            for (auto &[key,_] : copy.items()) applyValue(op,pathOf(childKey(top,key)),nullptr);
            return;
        }
        if (op=="add" && old && old->is_array() && top=="music" && index) mismatch(field);
        if (op=="add" && index && top!="custom") unsupported(field);
        checkPermission(op,field,old);
        if (top=="artwork") unsupported(field);
        bool deleting=op=="delete",adding=op=="add";
        bool musicList=oneOf(base,{"music.artist","music.genre","music.album_artist"});
        if (!deleting) {
            if (top=="custom") {
                if (path.size()==1 && !v.is_object()) mismatch(field);
                if (old && old->is_array() && !adding && !v.is_array()) mismatch(field);
                if (!o.from.empty() && old && v.type()!=old->type() &&
                    !(v.is_number() && old->is_number())) mismatch(field);
                if (path.size()==2 && m.bindings.contains(base) && !nestedText.contains(base)) textValue(v,field);
                if (path.size()>1 && !path[1].indexed() && oneOf(path[1].key,{"parameters","prompt","workflow","XML:com.adobe.xmp"}) &&
                    format=="PNG") unsupported(field);
            } else if (field=="generation.workflow") {
                if (o.file.empty() || !workflowValid(v)) fieldError("invalid_resource",field);
                if (!m.recipe.text.empty()) references(*old,v,field);
            } else {
                auto perm=allowed(m,field,old);
                string type=perm.type;
                if (adding || index) type="string";
                if (musicList && !index && !adding && v.is_array()) type="array";
                if (musicList && old && old->is_array() && !adding && !index && !v.is_array()) mismatch(field);
                v=typed(field,type,std::move(v),plain);
                if (v.is_array() && v.empty() && top!="custom") mismatch(field);
                if (audio && v.is_string() && v.get_ref<const string &>().empty()) unsupported(field);
            }
        }
        if (!deleting && !adding && old && *old==v) return;
        if (top=="generation") {
            if (field!="generation.workflow") {
                auto token=m.recipe.tokens.at(field);
                if (!physical.emplace(token.start,token.end).second) ambiguous(field);
            }
            plan.recipeChanges[field]=v;
        }
        if (adding && old && old->is_string() && musicList) {
            auto list=J::array({*old});
            put(tree,field,list);
        }
        assign(tree,path,op,v,plan.assigned);
        if (top!="custom") {
            if (auto current=lookup(tree,base); current && current->is_array()) {
                if (current->empty()) assign(tree,pathOf(base),"delete",nullptr,plan.assigned);
                else if (musicList && current->size()==1) {J one=current->at(0);put(tree,base,one);}
            }
        } else if (member(tree,"custom").empty()) tree.erase("custom");
        plan.affected.insert(top=="custom"?"custom":base);
        plan.changed.push_back(adding?plan.assigned:field);
    }

    void sparse(const J &value,Path &path) {
        if (path.size()>pathLimit) limit();
        if (value.is_object()) {
            if (value.empty()) invalid("Empty changes are not allowed.");
            for (auto &[key,child] : value.items()) {
                if (key.empty() || (path.empty() && oneOf(key,{"schema","operation","path","raw","data","revision",
                        "id","status","warnings","error","extraction_id","normalizer_id"}))) invalid();
                path.push_back({key});
                sparse(child,path);
                path.pop_back();
            }
        } else {
            if (path.empty()) invalid();
            if (plan.changed.size()>=10000) limit();
            applyValue("update",path,value);
        }
    }

    void picture(const string &op,const Path &path,const Input *source=nullptr,
                 const Model *srcModel=nullptr,const J *saved=nullptr) {
        auto &images=tree["artwork"];
        const string field=formatPath(path);
        if (!images.is_array() || !audio || !m.bindings.contains("artwork")) unsupported(field);
        if (path.size()>1 && !indexedResource(path)) unsupported(field);
        if (path.size()==1 && !oneOf(op,{"add","delete"})) unsupported(field);
        size_t index=path.size()==1?images.size():path[1].index;
        bool append=op=="add" || (source && index==images.size());
        if (index>images.size() || (path.size()==2 && index==images.size() && !append))
            fieldError("field_missing",field);
        if (op=="add" && path.size()!=1) unsupported(field);
        if (append) checkPermission("add","artwork",&images);
        else checkPermission(op,field,at(tree,path));
        if (!plan.audio.contains("pictures")) {
            plan.audio["pictures"]=J::array();
            for (size_t i=0;i<images.size();++i) plan.audio["pictures"].push_back({{"keep",i}});
        }
        auto &items=plan.audio["pictures"];
        if (op=="delete") {
            if (path.size()==1) {
                if (images.empty()) fieldError("field_missing",field);
                for (size_t i=0;i<images.size();++i) plan.changed.push_back("artwork["+std::to_string(i)+"]");
                items.clear();images.clear();
                return;
            }
            items.erase(index);images.erase(index);
            plan.changed.push_back(field);
            return;
        }
        J image;
        if (source) {
            if (!allowed(*srcModel,field,saved).has("extract")) unsupported(field);
            image=runtime.run("tags",{"picture",srcModel->format},source->fd,-1,-1,J{{"index",index}});
            if (!image.value("valid",false) || image.contains("stored_mime_type") ||
                image.contains("role_id") || str(image,"sha256")!=str(*saved,"sha256"))
                fieldError("invalid_resource",field);
            image.erase("valid");
            if (!o.dryRun) {
                if (plan.resources<0) plan.resources=scratchFile();
                auto offset=lseek(plan.resources,0,SEEK_END);
                extractResource(runtime,*source,*srcModel,field,image,plan.resources);
                image["offset"]=offset;
            }
        } else {
            if (o.file.empty()) fieldError("invalid_resource",field);
            const auto &input=plan.hold(o.file);
            if (sameFile(input.st,target.st)) writeError("write_conflict");
            if (input.st.st_size>off_t(pictureLimit)) limit("request");
            try {image=runtime.run("tags",{"picture","resource"},input.fd);}
            catch (const Error &e) {
                if (e.exit==130 || e.code=="package_invalid") throw;
                fieldError("invalid_resource",field);
            }
            if (!image.value("valid",false)) fieldError("invalid_resource",field);
            image.erase("valid");
            auto ext=input.extension();
            if ((!ext.empty() && oneOf(ext,{"jpg","jpeg","png","gif","webp","bmp","tif","tiff","avif","heic"})) &&
                !(imageFormat(str(image,"mime_type"))=="JPEG"?oneOf(ext,{"jpg","jpeg"}):ext=="png"))
                fieldError("invalid_resource",field);
            plan.resources=Fd(fcntl(input.fd,F_DUPFD_CLOEXEC,10));
            if (plan.resources<0) writeError("write_failed");
        }
        if (!image.contains("width") || !image.contains("height") ||
            image.value("size_bytes",uint64_t(-1))>pictureLimit) fieldError("invalid_resource",field);
        if (format=="FLAC" && image.at("size_bytes").get<uint64_t>()+256>=16*MiB) limit("write");
        if (hasRole(format)) {
            auto role=o.role;
            if (role.empty()) role=str(image,"type",append?"front_cover":str(images.at(index),"type","front_cover"));
            if (std::find(roles.begin(),roles.end(),role)==roles.end()) unsupported(field);
            if (role=="file_icon" && (image["width"]!=32 || image["height"]!=32 || image["mime_type"]!="image/png"))
                fieldError("invalid_resource",field);
            if (oneOf(role,{"file_icon","other_icon"})) for (size_t i=0;i<images.size();++i)
                if (i!=index && str(images[i],"type")==role) ambiguous(field);
            image["type"]=role;
            if (!image.contains("description")) image["description"]=append?"":str(images.at(index),"description");
        } else {
            if (!o.role.empty() || (source && (image.contains("type") || !str(image,"description").empty()))) unsupported(field);
            image.erase("description");
        }
        string actual="artwork["+std::to_string(index)+"]";
        if (append) {
            images.push_back(image);items.push_back(image);
            plan.assigned=actual;
        } else {
            auto &old=images.at(index);
            if (str(old,"sha256")==str(image,"sha256") && str(old,"type")==str(image,"type") &&
                str(old,"description")==str(image,"description")) return;
            old=image;items.at(index)=image;
        }
        plan.changed.push_back(actual);
    }

    void transfer() {
        const auto &source=plan.hold(o.paths.front());
        if (sameFile(source.st,target.st)) writeError("write_conflict");
        auto captured=capture(runtime,source);
        auto from=normalize(captured.record);
        if (str(captured.record,"status")=="partial") unsupported(o.field);
        const string selected=o.field.empty()?string():formatPath(pathOf(o.field));
        auto copyOne=[&](const string &field,bool explicitField) {
            auto path=pathOf(field);
            if (from.conflicts.contains(field) || from.conflicts.contains(path[0].key)) ambiguous(field);
            expandNativeText(from,from.data,path);
            auto value=at(from.data,path);
            if (!value) fieldError("field_missing",field);
            if (path.front().key=="artwork") {
                if (!audio) {
                    if (explicitField) unsupported(field);
                    plan.excluded.push_back(field);return;
                }
                if (path.size()==1) {
                    if (value->empty() && explicitField) fieldError("field_missing",field);
                    for (size_t i=0;i<value->size();++i)
                        picture("set",pathOf("artwork["+std::to_string(i)+"]"),&source,&from,&value->at(i));
                } else picture("set",path,&source,&from,value);
                return;
            }
            if (!explicitField && !allowed(m,field,at(tree,path)).has("set")) {
                plan.excluded.push_back(field);return;
            }
            if (path.front().key=="custom" && (selected.empty() || selected=="custom")) {
                if (auto dest=at(tree,path)) {
                    J merged=*dest;
                    overlay(merged,*value,field);
                    applyValue("set",path,std::move(merged));
                    return;
                }
            }
            applyValue("set",path,*value);
        };
        auto group=[&](const string &key,bool explicitField) {
            if (from.conflicts.contains(key)) ambiguous(key);
            auto &value=member(from.data,key);
            if (!value.is_object() || value.empty()) fieldError("field_missing",key);
            for (auto &[sub,_] : value.items()) copyOne(childKey(key,sub),explicitField);
        };
        if (!selected.empty()) {
            if (oneOf(selected,{"music","camera","location","rights","custom"})) group(selected,true);
            else copyOne(selected,true);
            return;
        }
        for (auto &[key,value] : from.data.items()) {
            if (oneOf(key,{"music","camera","location","rights","custom"})) {
                group(key,false);
            } else if (oneOf(key,{"artwork","comments","keywords"})) {
                if (!value.empty()) copyOne(key,false);
            } else if (key=="generation") {
                for (auto &[field,token] : from.recipe.tokens)
                    if (!field.starts_with("generation.stages[")) copyOne(field,false);
                if (value.contains("workflow")) plan.excluded.push_back("generation.workflow");
            } else plan.excluded.push_back(key);
        }
    }

    void exifField(const string &field,const J *v) {
        auto rule=ruleFor(field);
        if (!rule || !rule->writable) unsupported(field);
        auto it=m.bindings.find(field);
        auto aliases=it==m.bindings.end()?vector<Target>{{rule->sources.front()}}:it->second;
        for (auto &binding : aliases) {
            auto &native=binding.native;
            if (std::find(rule->sources.begin(),rule->sources.end(),native)==rule->sources.end()) unsupported(field);
            if (plan.exif.contains(native)) ambiguous(field);
            J value=v?*v:J(nullptr);
            if (native=="IFD0:Artist" && v && v->is_array()) {
                if (v->size()!=1) unsupported(field);
                value=v->at(0);
            }
            // XMP stores the hemisphere in its coordinate string, but uses
            // the same separate altitude reference as EXIF.
            if (native=="XMP-exif:GPSAltitude" || (native.starts_with("GPS:") &&
                oneOf(field,{"location.latitude","location.longitude","location.altitude_m"}))) {
                J ref;
                if (v) {
                    double n=v->get<double>();
                    value=std::abs(n);
                    if (field=="location.latitude") ref=n<0?"S":"N";
                    else if (field=="location.longitude") ref=n<0?"W":"E";
                    else ref=n<0?"1":"0";
                }
                plan.exif[native+"Ref"]=ref;
            }
            if (native.starts_with("IPTC:") && value.is_string() && value.get_ref<const string &>().size()>2000)
                unsupported(field);
            plan.exif[native]=value;
        }
    }

    void custom() {
        for (auto &field : nestedText) {
            auto key=pathOf(field)[1].key;
            auto &v=tree["custom"][key];
            const auto &text=m.data.at("custom").at(key).get_ref<const string &>();
            v=parse(text,field)==v ? text : v.dump();
        }
        J xmp=member(tree,"custom"),old=member(m.data,"custom");
        if (xmp.is_null()) xmp=J::object();
        if (old.is_null()) old=J::object();
        if (format=="PNG") {
            for (auto &[key,bindings] : m.bindings) if (key.starts_with("custom.") || key.starts_with("custom[")) {
                auto name=pathOf(key)[1].key;
                if (m.conflicts.contains(key)) ambiguous(key);
                if (!xmp.contains(name)) {
                    for (auto &b : bindings) plan.png[b.index]=nullptr;
                } else if (old.at(name)!=xmp.at(name)) {
                    if (bindings.size()==1) {
                        textValue(xmp[name],key);
                        plan.png[bindings[0].index]=xmp[name];
                    } else {
                        auto &a=old.at(name), &b=xmp.at(name);
                        if (!b.is_array() || b.size()>a.size()) unsupported(key);
                        // Preserve the exact physical chunk selected by an
                        // indexed deletion, even for identical values.
                        size_t removed=string::npos;
                        if (b.size()!=a.size()) {
                            if (o.op!="delete" || b.size()+1!=a.size()) unsupported(key);
                            removed=pathOf(o.field).back().index;
                            if (removed>=a.size()) unsupported(key);
                        }
                        for (size_t i=0,j=0;i<bindings.size();++i) {
                            if (i==removed) {plan.png[bindings[i].index]=nullptr;continue;}
                            textValue(b.at(j),key);
                            if (a[i]!=b[j]) plan.png[bindings[i].index]=b[j];
                            ++j;
                        }
                        if (b.size()==1) tree["custom"][name]=b[0];
                    }
                }
                xmp.erase(name);old.erase(name);
            }
        }
        if (xmp==old) return;
        for (auto &[key,_] : xmp.items()) {
            if (key.empty()) mismatch("custom");
            if (format=="PNG" && oneOf(key,{"parameters","prompt","workflow","XML:com.adobe.xmp"})) unsupported("custom");
        }
        if (xmp.dump().size()>textLimit) limit("write");
        if (format=="JPEG" && xmp.dump().size()>60000) unsupported("custom");
        plan.exif["XMP-metamorph:Custom"]=xmp.empty()?J(nullptr):J(xmp.dump());
    }

    void comments() {
        const auto &values=member(tree,"comments");
        if (format=="TIFF") {
            if (values.size()>1) unsupported("comments");
            plan.exif["ExifIFD:UserComment"]=values.empty()?J(nullptr):values.at(0);
        } else if (format=="JPEG") {
            for (auto &v : values) if (v.get_ref<const string &>().size()>65533) limit("write");
            auto &original=member(m.data,"comments");
            auto removed=o.op=="delete" && !o.field.empty()?pathOf(o.field).back().index:string::npos;
            // One instruction per existing COM, followed by any appends.
            // A retained occurrence keeps even padding that ExifTool trimmed.
            auto &edits=plan.jpegComments.emplace(J::array());
            size_t j=0;
            for (size_t i=0;i<original.size();++i) {
                if (i==removed || j==values.size()) edits.push_back(nullptr);
                else {
                    edits.push_back(original.at(i)==values.at(j)?J(true):values.at(j));
                    ++j;
                }
            }
            while (j<values.size()) edits.push_back(values.at(j++));
        } else if (format=="PNG") {
            vector<Target> bindings;
            if (m.bindings.contains("comments")) bindings=m.bindings.at("comments");
            auto removed=o.op=="delete" && !o.field.empty()?pathOf(o.field).back().index:string::npos;
            size_t j=0;
            for (size_t i=0; i<bindings.size(); ++i) {
                if (i==removed || j==values.size()) plan.png[bindings[i].index]=nullptr;
                else {
                    if (values.at(j)!=m.data.at("comments").at(i)) plan.png[bindings[i].index]=values.at(j);
                    ++j;
                }
            }
            for (;j<values.size();++j) plan.appends.push_back({{"keyword","Comment"},{"value",values.at(j)}});
        }
    }

    void music() {
        auto &fields=plan.audio["fields"];
        for (auto &spec : musicFields) {
            if (spec.path.ends_with("_number")) {
                string total=spec.key=="TRACKNUMBER"?"music.track_total":"music.disc_total";
                if (!plan.affected.contains(total) && !plan.affected.contains(spec.path)) continue;
                auto n=lookup(tree,spec.path), count=lookup(tree,total);
                bool joined=!m.bindings.contains(total);
                if (!joined) for (auto &b : m.bindings.at(total)) {
                    if (b.native==spec.key) joined=true;
                    else if (plan.affected.contains(total))
                        fields[b.native]=count?J::array({scalar(*count)}):J::array();
                }
                if (joined || plan.affected.contains(spec.path)) {
                    string s=n?scalar(*n):"0";
                    if (count && joined) s+="/"+scalar(*count);
                    fields[spec.key]=n || (count && joined)?J::array({s}):J::array();
                }
                continue;
            }
            if (!plan.affected.contains(spec.path)) continue;
            auto v=lookup(tree,spec.path);
            fields[spec.key]=!v?J::array():v->is_array()?*v:J::array({*v});
            if (format=="MP3" && spec.key=="COMMENT" && o.op=="delete") {
                auto index=pathOf(o.field).back().index;
                if (index!=string::npos) plan.audio["remove_comment"]=index;
            }
            if (fields[spec.key].size()>1 && spec.path!="comments" && m.bindings.contains("id3_version") &&
                    m.bindings.at("id3_version")[0].native=="3") unsupported(spec.path);
        }
    }

    void recipe() {
        struct Patch {Token token;string value;};
        vector<Patch> graph,editor;
        auto &r=m.recipe;
        for (auto &[key,value] : plan.recipeChanges) {
            if (key=="generation.workflow") continue;
            auto add=[&](auto &patches,const auto &tokens){
                auto t=tokens.at(key);
                string number=scalar(value);
                patches.push_back({t,t.quoted?J(number).dump():number});
            };
            add(graph,r.tokens);
            if (r.mirrors.contains(key)) add(editor,r.mirrors);
        }
        auto emit=[&](const Target &where,string text,vector<Patch> &changes){
            if (changes.empty()) return;
            std::sort(changes.begin(),changes.end(),[](auto &a,auto &b){return a.token.start>b.token.start;});
            size_t bound=text.size();
            for (auto &p : changes) {
                if (p.token.end>bound) ambiguous("generation");
                text.replace(p.token.start,p.token.end-p.token.start,p.value);
                bound=p.token.start;
            }
            if (where.native=="PNG") plan.png[where.index]=text;
            else if (where.native=="ExifIFD:UserComment") plan.exif[where.native]=text;
            else unsupported("generation");
        };
        emit(r.source,r.text,graph);
        emit(r.editor,r.workflow,editor);
    }

public:
    Planner(Runtime &runtime,const Options &o,const Input &target,const Evidence &ev,const Model &model,Plan &p)
        : runtime(runtime),o(o),target(target),evidence(ev),m(model),plan(p),tree(p.expected),
          format(model.format),audio(audioWriter(format)) {}

    void run() {
        if (o.op=="copy") transfer();
        else if (!o.from.empty()) {
            auto &changes=plan.hold(o.from);
            if (sameFile(changes.st,target.st)) writeError("write_conflict");
            auto root=parse(changes.contents(textLimit),"changes");
            if (!root.is_object()) invalid("Expected a sparse object.");
            Path keys;
            sparse(root,keys);
        } else {
            auto p=pathOf(o.field);
            if (p[0].key=="artwork") {
                if (o.file.empty() && o.op!="delete") fieldError("invalid_resource",o.field);
                picture(o.op,p);
            } else {
                J value;
                if (!o.file.empty()) {
                    if (formatPath(p)!="generation.workflow") unsupported(o.field);
                    auto &input=plan.hold(o.file);
                    if (sameFile(input.st,target.st)) writeError("write_conflict");
                    auto text=input.contents(textLimit);
                    try {value=parse(text);}
                    catch (const Error &) {fieldError("invalid_resource",o.field);}
                    plan.png[m.recipe.editor.index]=std::move(text);
                } else if (o.json) value=parse(*o.json,o.field);
                else if (o.value) value=*o.value;
                applyValue(o.op,p,value,o.value.has_value());
            }
        }
        if (!plan.changed.empty()) {
            for (auto &key : plan.affected) {
                if (key=="custom") custom();
                else if (key=="comments" && !audio) comments();
                else if (ruleFor(key)) exifField(key,lookup(tree,key));
            }
            if (audio) music();
            recipe();
            if (o.dryRun) for (auto &[index,value] : plan.png)
                if (!value.is_null()) evidence.png.chunks.at(index).encodeText(value);
        }
        if (m.conflicts.contains("protected")) unsupported(o.field);
    }
};

J extract(Runtime &runtime,const Options &o,const Input &source,Model &model) {
    auto path=pathOf(o.field);
    auto field=formatPath(path);
    expandNativeText(model,model.data,path);
    auto value=at(model.data,path);
    if (!value) fieldError("field_missing",field);
    if (!allowed(model,field,value).has("extract")) unsupported(field);
    bool resource=indexedResource(path);
    string format,type,bytes,encoding;
    if (resource) {
        type=str(*value,"mime_type");
        format=imageFormat(type);
        encoding="binary";
    } else {
        if (field=="generation.workflow") bytes=model.recipe.workflow;
        else if (field=="generation.parameters" || field=="generation.prompt_graph") bytes=model.recipe.text;
        else if (value->is_string()) bytes=value->get<string>();
        else {
            J projection=*value;
            exactNumbers(projection);
            bytes=projection.dump();
        }
        format=value->is_string()?"text":"JSON";
        type=format=="JSON"?"application/json":"text/plain";
        encoding="utf-8";
    }
    checkOutputExtension(o.output,format);
    Output output(o.output,false);
    size_t n=resource?value->at("size_bytes").get<size_t>():bytes.size();
    output.create(n);
    if (resource) extractResource(runtime,source,model,field,*value,output.fd);
    else {
        writeAll(output.fd,bytes);
        if (digestRange(output.fd,0,n)!=sha256(bytes)) writeError();
    }
    output.publish(source,nullptr);
    return {{"field",o.field},{"output",o.output},{"size_bytes",n},{"mime_type",type},
            {"encoding",encoding},{"committed",true}};
}

void stage(Runtime &runtime,const Input &original,const Evidence &ev,const Plan &plan,int dst) {
    if (plan.changed.empty()) {
        copyBytes(original.fd,dst,0,original.st.st_size);
        return;
    }
    if (audioWriter(ev.format)) {
        copyBytes(original.fd,dst,0,original.st.st_size);
        runtime.run("tags",{"write",ev.format},original.fd,dst,plan.resources,plan.audio);
        return;
    }
    const bool native=ev.format=="PNG" || plan.jpegComments.has_value();
    Fd scratch;
    if (!plan.exif.empty()) {
        if (native) scratch=scratchFile();
        runtime.run("perl",{"write",ev.format},original.fd,native?scratch.fd:dst,-1,plan.exif);
    }
    if (ev.format=="PNG") ev.png.write(original.fd,dst,plan.png,plan.appends,scratch);
    else if (plan.jpegComments) rewriteComments(scratch>=0?scratch.fd:original.fd,dst,*plan.jpegComments);
    else if (plan.exif.empty()) writeError();
}
}

J operate(Runtime &runtime,const Options &o,const Input &file,Evidence &ev,Model &model) {
    if (o.op=="extract") return extract(runtime,o,file,model);
    bool replace=o.output.empty();
    if (replace && !writableInPlace(file)) writeError("write_conflict");
    checkOutputExtension(o.output,ev.format,file.extension());
    Output output(replace?file.path:o.output,replace);
    Plan plan(model);
    Planner(runtime,o,file,ev,model,plan).run();
    if (plan.changed.size()>10000 || plan.changed.dump().size()>MiB) limit("write");
    if (!audioWriter(ev.format) && !oneOf(ev.format,{"JPEG","TIFF","PNG","WEBP"})) unsupported(o.field);
    J receipt={{"committed",false},{"dry_run",o.dryRun},{"changed",plan.changed}};
    if (!replace) receipt["output"]=o.output;
    if (!plan.assigned.empty()) receipt["field"]=plan.assigned;
    if (o.op=="copy") {
        receipt["source"]=o.paths[0];
        if (!plan.excluded.empty()) receipt["excluded"]=plan.excluded;
    }
    if (o.dryRun || (replace && plan.changed.empty())) {
        plan.check();file.check();
        return receipt;
    }
    auto hash=payloadDigest(file,ev,plan);
    output.create(file.st.st_size);
    try {
        stage(runtime,file,ev,plan,output.fd);
        Input staged(output.path);
        struct stat written{};
        if (fstat(output.fd,&written) || !sameFile(written,staged.st) || staged.st.st_nlink!=1)
            writeError("write_conflict");
        if (plan.changed.empty()) {
            if (staged.st.st_size!=file.st.st_size ||
                digestRange(file.fd,0,file.st.st_size)!=digestRange(staged.fd,0,staged.st.st_size)) writeError();
        } else {
            auto checked=capture(runtime,staged,true);
            auto actual=normalize(checked.record);
            if (payloadDigest(staged,checked,plan)!=hash) writeError();
            checkRetained(ev,checked,model,actual,plan);
        }
        staged.check();
    } catch (const Error &e) {
        if (e.exit==130 || e.exit==8 || e.exit==7 || e.code=="package_invalid") throw;
        file.check();
        writeError();
    } catch (const std::exception &) {writeError();}
    receipt["revision"]=output.publish(file,&plan);
    receipt["committed"]=true;
    receipt["verified"]=true;
    return receipt;
}
}
