#include "mm.hpp"
#include <cmath>
#include <functional>

namespace mm {
bool workflowValid(const J &v) {
    const auto &nodes=member(v,"nodes"), &links=member(v,"links");
    if (!v.is_object() || !nodes.is_array() || nodes.empty() || nodes.size()>graphNodes ||
        (!links.is_null() && (!links.is_array() || links.size()>graphEdges))) return false;
    set<string> ids;
    for (const auto &node : nodes) {
        string id=scalar(member(node,"id"));
        if ((!member(node,"id").is_string() && !member(node,"id").is_number_unsigned()) ||
            id.empty() || str(node,"type").empty() || !ids.insert(id).second) return false;
        if (node.contains("widgets_values") && !node["widgets_values"].is_array() &&
            !node["widgets_values"].is_object()) return false;
    }
    for (const auto &link : links) {
        if (link.is_array() && link.size()>=5) {
            if (!ids.contains(scalar(link[1])) || !ids.contains(scalar(link[3]))) return false;
        } else if (!link.is_object() || !ids.contains(scalar(member(link,"origin_id"))) ||
                   !ids.contains(scalar(member(link,"target_id")))) return false;
    }
    return true;
}

namespace {
optional<J> setting(const string &key,const J &v) {
    if (key=="seed") {
        if (auto n=integer<uint64_t>(scalar(v))) return std::to_string(*n);
    } else if (oneOf(key,{"width","height","steps","start_at_step","end_at_step"})) {
        if (auto n=integer<unsigned>(scalar(v)); n && (*n>0 || key.ends_with("_step"))) return *n;
    } else if (oneOf(key,{"cfg_scale","denoise","strength_model","strength_clip","upscale_by","switch_at"})) {
        if (auto n=decimal(v); n && (key!="denoise" || (*n>=0 && *n<=1))) return *n;
    } else if (v.is_string()) return v;
    return {};
}

struct Parsed {
    J value=J::object();
    Recipe edit;
};

struct Setting {
    string key, value;
    Token token;
};

string_view trim(string_view s) {
    while (!s.empty() && (s.front()==' ' || s.front()=='\t')) s.remove_prefix(1);
    while (!s.empty() && (s.back()==' ' || s.back()=='\t')) s.remove_suffix(1);
    return s;
}

// The final settings line is a small language of its own. Split only between
// settings, retaining original byte spans for surgical replacements.
vector<Setting> settings(string_view text,size_t start,size_t end) {
    vector<Setting> out;
    string nesting;
    bool quote=false;
    size_t begin=start;
    for (size_t i=start;i<=end;++i) {
        char c=i<end?text[i]:',';
        if (c=='\\' && i<end) {++i;continue;}
        if (c=='"') {quote=!quote;continue;}
        if (quote) continue;
        if (c=='(' || c=='[' || c=='{') {
            if (nesting.size()>=depthLimit) limit("normalize");
            nesting+=c=='('?')':c=='['?']':'}';
        } else if (!nesting.empty() && c==nesting.back()) nesting.pop_back();
        if (c!=',' || !nesting.empty()) continue;
        auto part=text.substr(begin,i-begin);
        begin=i+1;
        auto colon=part.find(':');
        if (colon==part.npos) continue;
        auto key=trim(part.substr(0,colon)), val=trim(part.substr(colon+1));
        if (key.empty()) continue;
        auto offset=size_t(val.data()-text.data());
        bool quoted=val.size()>=2 && val.front()=='"' && val.back()=='"';
        string decoded(val);
        if (quoted) {
            try {decoded=parse(val).get<string>();}
            catch (const Error &) {decoded=string(val.substr(1,val.size()-2));}
        }
        out.push_back({string(key),decoded,{offset,offset+val.size(),quoted}});
        if (out.size()>10000) limit("normalize");
    }
    return out;
}

optional<Parsed> infotext(const string &text,J &record) {
    size_t last=text.find_last_not_of("\r\n");
    if (last==text.npos) return {};
    size_t start=text.rfind('\n',last)+1;
    auto line=trim(string_view(text).substr(start,last-start+1));
    if (!line.starts_with("Steps:")) return {};
    auto fields=settings(text,start,last+1);
    bool steps=false, second=false;
    for (auto &s : fields) {
        if (s.key=="Steps" && setting("steps",s.value)) steps=true;
        if ((s.key=="Sampler" && !s.value.empty()) || (s.key=="Seed" && setting("seed",s.value)) ||
            (s.key=="CFG scale" && decimal(s.value))) second=true;
    }
    if (!steps || !second) return {};
    Parsed result;
    auto &g=result.value;
    g["format"]="a1111_infotext";
    result.edit.text=text;
    auto body=text.substr(0,start?start-1:0);
    if (!body.empty() && body.back()=='\r') body.pop_back();
    const string marker="Negative prompt:";
    size_t at=body.starts_with(marker)?0:body.find("\n"+marker);
    if (at!=body.npos) {
        size_t pos=at+(body[at]=='\n')+marker.size();
        if (pos<body.size() && body[pos]==' ') ++pos;
        g["negative_prompt"]=body.substr(pos);
        if (at && body[at-1]=='\r') --at;
        body.resize(at);
    }
    g["prompt"]=body;
    static const map<string,string> keys={{"Steps","steps"},{"Sampler","sampler"},{"Seed","seed"},
        {"CFG scale","cfg_scale"},{"Denoising strength","denoise"},{"Schedule type","scheduler"},
        {"Model hash","model_hash"},{"Model","model"},{"VAE","vae"},{"VAE hash","vae_hash"},
        {"Version","software_version"},{"Hires steps","hires.steps"},{"Hires upscale","hires.upscale_by"},
        {"Hires upscaler","hires.upscaler"},{"Hires sampler","hires.sampler"},{"Hires schedule type","hires.scheduler"},
        {"Hires checkpoint","hires.model"},{"Refiner","refiner.model"},{"Refiner switch at","refiner.switch_at"}};
    set<string> seen;
    J hires=J::object(),refiner=J::object();
    for (auto &f : fields) {
        auto it=keys.find(f.key);
        if (it==keys.end() && f.key!="Size") continue;
        string full=f.key=="Size"?"size":it->second;
        string key=full.substr(full.find('.')+1);
        J &stage=full.starts_with("hires.")?hires:full.starts_with("refiner.")?refiner:g;
        string path="generation."+full;
        if (!seen.insert(full).second) {
            stage.erase(key);
            if (key=="size") {stage.erase("width");stage.erase("height");}
            result.edit.tokens.erase(path);
            result.edit.ambiguous.insert(path);
            warn(record,"ambiguous_target","normalize",path,"parameters");
            continue;
        }
        if (key=="size") {
            auto x=f.value.find('x');
            if (x!=string::npos) {
                auto w=setting("width",f.value.substr(0,x)),h=setting("height",f.value.substr(x+1));
                if (w && h) {g["width"]=*w;g["height"]=*h;continue;}
            }
        } else if (auto value=setting(key,f.value)) {
            stage[key]=*value;
            if (oneOf(key,{"seed","steps","cfg_scale","denoise"}) && full==key)
                result.edit.tokens[path]=f.token;
            continue;
        }
        warn(record,"invalid_metadata","normalize",path,"parameters");
    }
    auto ver=lower(str(g,"software_version"));
    if (ver.starts_with("forge") || ver.starts_with("f2.") || ver.starts_with("f1.")) g["software"]="Forge";
    else if (ver.starts_with("automatic1111")) g["software"]="AUTOMATIC1111";
    if (!hires.empty() || !refiner.empty()) {
        J base=g;
        base["label"]="base";
        for (auto k : {"software_version","software","format"}) base.erase(k);
        g["stages"]=J::array({base});
        if (!hires.empty()) {hires["label"]="hires";g["stages"].push_back(hires);}
        if (!refiner.empty()) {refiner["label"]="refiner";g["stages"].push_back(refiner);}
    }
    return result;
}

// Run only after strict, duplicate-free parsing. Record scalar byte ranges
// without reserializing the graph, normalizing floats or changing escapes.
class Locations {
    const string &text;
    size_t pos=0;
    vector<string> path;
    bool editor;
    void space() {while (pos<text.size() && std::isspace(uint8_t(text[pos]))) ++pos;}
    void quoted() {
        if (text.at(pos++)!='"') invalid();
        while (text.at(pos)!='"') {if (text[pos]=='\\') ++pos; ++pos;}
        ++pos;
    }
    void walk() {
        space();
        char c=text.at(pos);
        size_t start=pos;
        if (c=='{' || c=='[') {
            ++pos;
            size_t index=0;
            space();
            while (text.at(pos)!='}' && text[pos]!=']') {
                space();
                if (c=='{') {
                    auto begin=pos;
                    quoted();
                    path.push_back(parse(string_view(text).substr(begin,pos-begin)).get<string>());
                    space();++pos;
                } else path.push_back(std::to_string(index++));
                walk();
                path.pop_back();
                space();
                if (text.at(pos)==',') ++pos;
            }
            ++pos;
        } else {
            if (c=='"') quoted();
            else while (pos<text.size() && string_view(",}] \r\n\t").find(text[pos])==string::npos) ++pos;
            if ((!editor && path.size()==3 && path[1]=="inputs" &&
                oneOf(path[2],{"seed","noise_seed","steps","cfg","denoise"})) ||
                (editor && path.size()==4 && path[0]=="nodes" && path[2]=="widgets_values")) {
                spans[{path[editor?1:0],path.back()}]={start,pos,c=='"'};
            }
        }
    }
public:
    map<std::pair<string,string>,Token> spans;
    Locations(const string &s,bool workflow):text(s),editor(workflow) {
        if (text.starts_with("\xef\xbb\xbf")) pos=3;
        walk();
    }
};

struct Link {
    string id;
    unsigned socket;
};

class Graph {
    const J &nodes;
    J &record;
    set<string> active,visited;
    size_t work=0, remaining=totalTextLimit;
    struct Scope {
        set<string> &active;
        string id;
        ~Scope(){active.erase(id);}
    };
    string type(const string &id) const {return str(nodes.at(id),"class_type");}
    const J &inputs(const string &id) const {return nodes.at(id).at("inputs");}
    void problem(string code,const string &id) {
        warn(record,code,"normalize","generation",nodes.contains(id)?
             type(id).substr(0,128)+"@"+id.substr(0,128):id.substr(0,128));
    }
    bool enter(const string &id) {
        if (++work>graphEdges || active.size()>=depthLimit) limit("normalize");
        if (!active.insert(id).second) {problem("cyclic_graph",id);return false;}
        // A small DAG can fan out to many copies of the same large prompt.
        // Bound the cost of projecting common ancestors into multiple stages.
        if (!visited.insert(id).second) {
            auto bytes=nodes.at(id).dump().size();
            if (bytes>remaining) limit("normalize");
            remaining-=bytes;
        }
        return true;
    }
    optional<Link> link(const string &id,const string &slot,unsigned expected=0) {
        auto &value=member(inputs(id),slot);
        if (value.is_null()) return {};
        if (!value.is_array() || value.size()!=2 || !(value[0].is_string() || value[0].is_number_unsigned()) ||
            !value[1].is_number_unsigned() || value[1].get<uint64_t>()>255) {
            problem("invalid_link",id);return {};
        }
        auto target=scalar(value[0]);
        if (!nodes.contains(target)) {problem("missing_node",target);return {};}
        unsigned socket=value[1].get<unsigned>();
        if (socket!=expected && expected!=UINT_MAX) {problem("invalid_socket",target);return {};}
        return Link{target,socket};
    }
    void fields(const string &id,J &stage,std::initializer_list<std::pair<string,string>> mapping) {
        auto &in=inputs(id);
        for (auto &[source,key] : mapping) if (in.contains(source)) {
            auto v=setting(key,in.at(source));
            if (v) stage[key]=*v;
            else problem(in.at(source).is_array()?"unsupported_link":"invalid_metadata",id);
        }
    }
    void model(const string &id,J &stage) {
        if (!enter(id)) return;
        Scope scope{active,id};
        auto cls=type(id);
        if (oneOf(cls,{"CheckpointLoaderSimple","CheckpointLoader"})) fields(id,stage,{{"ckpt_name","model"}});
        else if (cls=="UNETLoader") fields(id,stage,{{"unet_name","model"}});
        else if (oneOf(cls,{"LoraLoader","LoraLoaderModelOnly"})) {
            if (auto l=link(id,"model")) model(l->id,stage);
            J entry=J::object();
            fields(id,entry,{{"lora_name","name"},{"strength_model","strength_model"}});
            if (cls=="LoraLoader") fields(id,entry,{{"strength_clip","strength_clip"}});
            if (entry.contains("name")) stage["loras"].push_back(std::move(entry));
        } else problem("unsupported_node",id);
    }
    void clip(Link l) {
        if (!enter(l.id)) return;
        Scope scope{active,l.id};
        auto cls=type(l.id);
        if (oneOf(cls,{"CheckpointLoaderSimple","CheckpointLoader","LoraLoader"})) {
            if (l.socket!=1) {problem("invalid_socket",l.id);return;}
            if (cls!="LoraLoader") return;
        } else if (oneOf(cls,{"CLIPLoader","DualCLIPLoader","TripleCLIPLoader"})) {
            if (l.socket!=0) problem("invalid_socket",l.id);
            return;
        } else if (cls!="CLIPSetLastLayer") {problem("unsupported_node",l.id);return;}
        else if (l.socket!=0) {problem("invalid_socket",l.id);return;}
        if (auto previous=link(l.id,"clip",UINT_MAX)) clip(*previous);
    }
    void conditioning(const string &id,J &parts) {
        if (!enter(id)) return;
        Scope scope{active,id};
        auto cls=type(id);
        if (cls=="CLIPTextEncode") {
            auto &text=member(inputs(id),"text");
            if (text.is_string()) parts.push_back(text);
            else problem("unsupported_link",id);
            if (auto l=link(id,"clip",UINT_MAX)) clip(*l);
        } else if (cls=="ConditioningCombine" || cls=="ConditioningConcat") {
            for (string slot : cls=="ConditioningCombine"?vector<string>{"conditioning_1","conditioning_2"}:
                                                         vector<string>{"conditioning_to","conditioning_from"})
                if (member(inputs(id),slot).is_null()) problem("missing_node",id);
                else if (auto l=link(id,slot)) conditioning(l->id,parts);
        } else problem("unsupported_node",id);
    }
    void vae(const string &id,J &result) {
        if (auto l=link(id,"vae",UINT_MAX)) {
            auto cls=type(l->id);
            if (cls=="VAELoader" && l->socket==0) fields(l->id,result,{{"vae_name","vae"}});
            else if (!oneOf(cls,{"CheckpointLoader","CheckpointLoaderSimple"})) problem("unsupported_node",l->id);
            else if (l->socket!=2) problem("invalid_socket",l->id);
        }
    }

    void trace(const string &id,J &stages,J &geometry) {
        if (!enter(id)) return;
        Scope scope{active,id};
        auto cls=type(id);
        if (oneOf(cls,{"KSampler","KSamplerAdvanced"})) {
            if (auto up=link(id,"latent_image")) trace(up->id,stages,geometry);
            J stage=geometry;
            stage["node_id"]=id;
            stage["class_type"]=cls;
            if (!stages.empty()) stage["upstream_node_id"]=stages.back().at("node_id");
            fields(id,stage,{{"steps","steps"},{"cfg","cfg_scale"},{"sampler_name","sampler"},{"scheduler","scheduler"}});
            if (cls=="KSamplerAdvanced")
                fields(id,stage,{{"noise_seed","seed"},{"start_at_step","start_at_step"},{"end_at_step","end_at_step"},
                                 {"add_noise","add_noise"},{"return_with_leftover_noise","return_with_leftover_noise"}});
            else fields(id,stage,{{"seed","seed"},{"denoise","denoise"}});
            if (auto l=link(id,"model")) model(l->id,stage);
            for (string side : {"positive","negative"}) if (auto l=link(id,side)) {
                J parts=J::array();
                conditioning(l->id,parts);
                auto key=side=="positive"?"prompt":"negative_prompt";
                // A single surviving branch of a combine/concat is still
                // only one input. Never present it as the complete prompt.
                if (parts.size()==1 && type(l->id)=="CLIPTextEncode") stage[key]=parts[0];
                else if (!parts.empty()) stage[side+"_conditioning"]=std::move(parts);
            }
            stages.push_back(std::move(stage));
        } else if (oneOf(cls,{"EmptyLatentImage","EmptySD3LatentImage"})) {
            fields(id,geometry,{{"width","width"},{"height","height"}});
        } else if (oneOf(cls,{"VAEDecode","VAEDecodeTiled","VAEEncode","VAEEncodeTiled"})) {
            if (auto up=link(id,cls.starts_with("VAEDecode")?"samples":"pixels")) trace(up->id,stages,geometry);
            vae(id,geometry);
            if (geometry.contains("vae") && !stages.empty()) stages.back()["vae"]=geometry["vae"];
        } else if (oneOf(cls,{"LatentUpscale","LatentUpscaleBy","ImageScale","ImageScaleBy"})) {
            if (auto up=link(id,cls.starts_with("Latent")?"samples":"image")) trace(up->id,stages,geometry);
            if (cls.ends_with("By")) {
                auto factor=decimal(member(inputs(id),"scale_by"));
                for (auto key : {"width","height"}) {
                    auto n=decimal(member(geometry,key));
                    double scaled=n.value_or(0)*factor.value_or(0);
                    if (scaled<=0 || scaled>INT32_MAX || std::trunc(scaled)!=scaled ||
                        (cls.starts_with("Latent") && int(scaled)%8))
                        geometry.erase(key);
                    else geometry[key]=int(scaled);
                }
            } else {
                geometry.erase("width");geometry.erase("height");
                fields(id,geometry,{{"width","width"},{"height","height"}});
            }
        } else problem("unsupported_node",id);
    }

public:
    Graph(const J &nodes,J &record):nodes(nodes),record(record) {}
    J read(const vector<string> &outputs,Recipe &recipe) {
        J result=J::object();
        if (outputs.empty()) {problem("missing_output","SaveImage");return result;}
        bool unique=outputs.size()==1, initial=true;
        for (auto &save : outputs) {
            J stages=J::array(),geometry=J::object(),common=J::object();
            if (auto up=link(save,"images")) trace(up->id,stages,geometry);
            else problem("missing_node",save);
            if (!stages.empty()) {
                for (auto &[key,value] : stages[0].items()) {
                    if (oneOf(key,{"node_id","upstream_node_id","class_type"})) continue;
                    bool agrees=std::all_of(stages.begin(),stages.end(),[&](auto &s){return member(s,key)==value;});
                    if (agrees) common[key]=value;
                    if (stages.size()>1 && oneOf(key,{"seed","steps","cfg_scale","denoise"}))
                        recipe.ambiguous.insert("generation."+key);
                }
            } else problem("missing_sampler",save);
            for (auto &[k,v] : geometry.items()) common[k]=v;
            if (unique) {
                common["output_node_id"]=save;
                if (!stages.empty()) common["stages"]=std::move(stages);
                return common;
            }
            if (initial) {result=std::move(common);initial=false;}
            else for (auto it=result.begin();it!=result.end();) {
                if (member(common,it.key())!=it.value()) it=result.erase(it);
                else ++it;
            }
        }
        recipe.ambiguous.insert("generation");
        warn(record,"ambiguous_output","normalize","generation");
        return result;
    }
};

bool graphValid(const J &nodes,vector<string> &outputs) {
    if (!nodes.is_object() || nodes.empty()) return false;
    if (nodes.size()>graphNodes) limit("normalize");
    size_t edges=0;
    for (auto &[id,node] : nodes.items()) {
        auto &in=member(node,"inputs");
        if (id.empty() || str(node,"class_type").empty() || !in.is_object()) return false;
        if (str(node,"class_type")=="SaveImage") outputs.push_back(id);
        for (auto &v : in) if (v.is_array() && v.size()==2 && ++edges>graphEdges) limit("normalize");
    }
    return true;
}

void bindGraph(Parsed &p,const J &workflow) {
    auto &recipe=p.edit;
    if (!p.value.contains("stages")) return;
    Locations graph(recipe.text,false);
    optional<Locations> editor;
    if (!recipe.workflow.empty()) editor.emplace(recipe.workflow,true);
    auto &stages=p.value.at("stages");
    for (size_t i=0; i<stages.size(); ++i) {
        auto &stage=stages[i];
        auto id=str(stage,"node_id");
        bool advanced=str(stage,"class_type")=="KSamplerAdvanced";
        for (auto &[key,slot] : map<string,string>{{"seed",advanced?"noise_seed":"seed"},{"steps","steps"},
                                                  {"cfg_scale","cfg"},{"denoise","denoise"}}) {
            auto it=graph.spans.find({id,slot});
            if (!stage.contains(key) || it==graph.spans.end()) continue;
            string prefix="generation.stages["+std::to_string(i)+"].";
            vector<string> paths{prefix+key};
            if (stages.size()==1) paths.push_back("generation."+key);
            for (auto &path : paths) recipe.tokens[path]=it->second;
            if (!editor) continue;

            // Only the verified seven-widget layout has known mirror slots.
            bool bound=false;
            const auto &nodes=member(workflow,"nodes");
            for (size_t j=0; j<nodes.size(); ++j) {
                auto &n=nodes.at(j), &widgets=member(n,"widgets_values");
                if (scalar(member(n,"id"))!=id || str(n,"type")!="KSampler" || advanced ||
                    !widgets.is_array() || widgets.size()!=7) continue;
                if (!widgets[1].is_boolean() && !oneOf(scalar(widgets[1]),{"fixed","increment","decrement","randomize"})) continue;
                bool matches=true;
                size_t index=0;
                for (auto [name,k] : {std::pair{"seed",0},{"steps",2},{"cfg_scale",3},{"sampler",4},{"scheduler",5},{"denoise",6}}) {
                    if (key==name) index=k;
                    auto v=setting(name,widgets[k]);
                    if (!v || *v!=member(stage,name)) matches=false;
                }
                auto mirror=editor->spans.find({std::to_string(j),std::to_string(index)});
                if (matches && mirror!=editor->spans.end()) {
                    for (auto &path : paths) recipe.mirrors[path]=mirror->second;
                    bound=true;
                }
                break;
            }
            if (!bound) for (auto &path : paths) recipe.ambiguous.insert(path);
        }
    }
}

Target sourceOf(const J &tag) {
    if (tag.contains("chunk_index")) return {"PNG",tag.at("chunk_index").get<size_t>()};
    return {str(tag,"group")+":"+str(tag,"name")};
}
}

void generation(const J &raw,Model &model,J &record) {
    vector<Parsed> candidates;
    J workflow;
    string workflowText;
    Target editor;
    size_t bytes=0;
    bool duplicateEditor=false;
    for (auto &tag : raw.at("exiftool")) {
        auto keyword=str(tag,"keyword");
        string group=str(tag,"group"), name=str(tag,"name");
        bool png=group=="PNG" && oneOf(keyword,{"prompt","workflow","parameters"});
        bool exif=group=="ExifIFD" && name=="UserComment" && !tag.contains("object") && str(tag,"storage").find("IFD1")==string::npos;
        if ((!png && !exif) || !tag.at("value").is_string()) continue;
        auto &text=tag.at("value").get_ref<const string &>();
        try {
            if (text.size()>textLimit || (bytes+=text.size())>totalTextLimit) limit("normalize");
            if (exif || keyword=="parameters") {
                auto parsed=infotext(text,record);
                if (!parsed) continue;
                parsed->edit.source=sourceOf(tag);
                candidates.push_back(std::move(*parsed));
            } else if (keyword=="workflow") {
                if (text.find_first_not_of(" \t\r\n")==text.npos || text[text.find_first_not_of(" \t\r\n")]!='{') continue;
                auto document=parse(text);
                if (!workflowValid(document)) {
                    if (document.contains("nodes")) warn(record,"invalid_metadata","normalize","generation.workflow");
                    continue;
                }
                if (!workflow.is_null()) {duplicateEditor=true;continue;}
                workflow=std::move(document);
                workflowText=text;
                editor=sourceOf(tag);
            } else {
                auto pos=text.find_first_not_of(" \t\r\n");
                if (pos==text.npos || text[pos]!='{') continue;
                auto nodes=parse(text);
                vector<string> outputs;
                if (!graphValid(nodes,outputs)) {
                    if (text.find("\"class_type\"")!=text.npos) warn(record,"invalid_metadata","normalize","generation.prompt_graph");
                    continue;
                }
                Parsed p;
                p.edit.text=text;
                p.edit.source=sourceOf(tag);
                p.value=Graph(nodes,record).read(outputs,p.edit);
                p.value["format"]="comfyui_prompt";
                p.value["software"]="ComfyUI";
                p.value["prompt_graph"]=std::move(nodes);
                candidates.push_back(std::move(p));
            }
        } catch (const Error &e) {
            if (e.exit==130) throw;
            warn(record,e.exit==6?"resource_limit":"invalid_metadata","normalize","generation",keyword);
        }
    }
    if (duplicateEditor || candidates.size()>1 || (!workflow.is_null() && !candidates.empty() &&
        str(candidates.front().value,"format")!="comfyui_prompt")) {
        J conflicts=J::array();
        for (auto &p : candidates) conflicts.push_back({{"source",p.edit.source.native},{"value",p.value}});
        if (!workflow.is_null()) conflicts.push_back({{"source","workflow"},{"value",workflow}});
        model.data["conflicts"].push_back({{"field","generation"},{"values",conflicts}});
        model.conflicts.insert("generation");
        warn(record,"conflicting_values","normalize","generation");
        return;
    }
    if (candidates.empty() && workflow.is_null()) return;
    Parsed p;
    if (!candidates.empty()) p=std::move(candidates.front());
    else p.value={{"format","comfyui_workflow"},{"software","ComfyUI"}};
    if (!workflow.is_null()) {
        p.edit.editor=editor;
        p.edit.workflow=std::move(workflowText);
        p.value["workflow"]=std::move(workflow);
    }
    if (str(p.value,"format")=="comfyui_prompt") bindGraph(p,member(p.value,"workflow"));
    if (str(p.value,"format")=="a1111_infotext") p.value["parameters"]=p.edit.text;
    model.recipe=std::move(p.edit);
    model.data["generation"]=std::move(p.value);
}
}
