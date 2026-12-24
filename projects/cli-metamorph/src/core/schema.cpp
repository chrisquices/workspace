#include "music.hpp"

namespace mm {
namespace {
const J &build() {
    static const J info=J::parse(
#include "components.inc"
    );
    return info;
}

J objectSchema(J properties,vector<string> required,bool extra=true) {
    return {{"type","object"},{"properties",std::move(properties)},{"required",required},{"additionalProperties",extra}};
}

J fieldCatalog() {
    J fields=J::object();
    auto add=[&](const string &type,std::initializer_list<string> paths) {
        for (auto &field : paths) fields[field]={{"type",type}};
    };
    add("string",{"file.name","file.extension","file.kind","file.mime_type","file.container","file.permissions",
        "image.color_space","image.icc_profile_name","image.aspect_ratio","timestamps.captured_at",
        "timestamps.captured_local","timestamps.digitized_at","timestamps.media_created_at","timestamps.modified_at",
        "timestamps.file_created_at","timestamps.file_modified_at","document.title","document.subject",
        "document.application","document.created_at","document.modified_at","document.producer","document.last_modified_by",
        "generation.format","generation.software","generation.software_version","generation.model","generation.model_hash",
        "generation.vae","generation.prompt","generation.negative_prompt","generation.sampler","generation.scheduler",
        "generation.parameters","generation.loras[].name","artwork[].mime_type","artwork[].description","artwork[].sha256"});
    add("integer",{"file.size_bytes","image.width","image.height","image.encoded_width","image.encoded_height",
        "image.bit_depth","image.duration_us","image.frame_count","image.loop_count","document.pages","document.revision",
        "media.duration_us","media.start_us","media.bit_rate_bps","media.primary_audio_index","media.primary_video_index",
        "media.chapters[].start_us","media.chapters[].end_us","audio[].channels","audio[].sample_rate_hz",
        "audio[].bits_per_sample","video[].width","video[].height","video[].encoded_width","video[].encoded_height",
        "generation.width","generation.height","generation.steps","generation.stages[].steps","artwork[].size_bytes",
        "artwork[].width","artwork[].height","music.track_total","music.disc_total"});
    add("number",{"video[].rotation_degrees","generation.cfg_scale","generation.denoise","generation.loras[].strength_model",
                  "generation.loras[].strength_clip","generation.stages[].cfg_scale","generation.stages[].denoise"});
    add("boolean",{"image.has_alpha"});
    add("array",{"file.extended_attributes","document.creators","artwork","thumbnails","attachments","audio","video",
        "subtitles","media.chapters","comments","keywords","generation.loras","generation.stages","unrecognized","conflicts"});
    add("object",{"custom","file","document","image","media","timestamps","software","rights","camera","location",
                  "music","generation","generation.workflow","generation.prompt_graph"});
    add("binary",{"artwork[]","thumbnails[]"});
    add("string",{"file.created_at","file.modified_at","file.accessed_at","file.changed_at",
        "file.extended_attributes[].name","file.extended_attributes[].value","file.extended_attributes[].encoding",
        "media.duration_source","media.chapters[].title","media.chapters[].language","attachments[].name",
        "attachments[].mime_type","attachments[].kind","subtitles[].kind","thumbnails[].mime_type",
        "thumbnails[].sha256","generation.output_node_id","generation.vae_hash","generation.stages[].node_id",
        "generation.stages[].upstream_node_id","generation.stages[].class_type","generation.stages[].label",
        "generation.stages[].prompt","generation.stages[].negative_prompt","generation.stages[].model",
        "generation.stages[].sampler","generation.stages[].scheduler","generation.stages[].vae",
        "conflicts[].field","conflicts[].selected","unrecognized[].group","unrecognized[].key","unrecognized[].language"});
    add("integer",{"file.uid","file.gid","file.links","file.extended_attributes[].size_bytes","artwork[].index",
        "thumbnails[].size_bytes","attachments[].size_bytes","document.slides","document.words",
        "generation.stages[].width","generation.stages[].height","generation.stages[].start_at_step",
        "generation.stages[].end_at_step"});
    add("array",{"generation.stages[].loras","generation.positive_conditioning","generation.negative_conditioning",
        "generation.stages[].positive_conditioning","generation.stages[].negative_conditioning","conflicts[].values"});
    add("object",{"document.custom_types"});
    fields["file.kind"]["enum"]={"image","animation","video","audio","document","archive","font","executable","other","unknown"};
    fields["generation.format"]["enum"]={"comfyui_prompt","comfyui_workflow","a1111_infotext"};
    fields["unrecognized[].value"]=J::object();
    fields["document.subject"]["type"]={"string","array"};
    for (string name : {"audio","video","attachments","subtitles"}) {
        for (string k : {"codec","language","title"}) fields[name+"[]."+k]={{"type","string"}};
        for (string k : {"start_us","duration_us","bit_rate_bps","index"}) fields[name+"[]."+k]={{"type","integer"}};
        for (string k : {"default","forced"}) fields[name+"[]."+k]={{"type","boolean"}};
    }
    add("string",{"audio[].channel_layout","video[].average_frame_rate","video[].nominal_frame_rate","video[].profile",
        "video[].sample_aspect_ratio","video[].display_aspect_ratio","video[].color_primaries","video[].pixel_format",
        "video[].color_transfer","video[].color_range"});
    for (auto &rule : registry()) {
        fields[rule.field]={{"type",rule.type},{"sources_by_precedence",rule.sources},{"reversible",rule.writable}};
        if (rule.writable) {
            fields[rule.field]["create_at"]=rule.sources.front();
            fields[rule.field]["write_containers"]={"JPEG","TIFF"};
        }
        if (rule.type=="array") fields[rule.field]["items"]={{"type","string"}};
    }
    for (auto &spec : musicFields) {
        auto &f=fields[spec.path];
        if (spec.path.ends_with("_number")) f["type"]="integer";
        else if (spec.path!="comments") f["type"]=J::array({"string","array"});
        f["vorbis"]=spec.key;
        f["id3"]=spec.frame;
        f["itunes"]=spec.atom.starts_with("\251")?"©"+spec.atom.substr(1):spec.atom;
        if (spec.path!="comments") f["write_containers"]={"MP3","FLAC","M4A","MP4"};
    }
    for (auto k : {"generation.seed","generation.stages[].seed"})
        fields[k]={{"type","string"},{"pattern","^[0-9]+$"},{"maximum_decimal","18446744073709551615"}};
    fields["artwork[].type"]={{"type","string"},{"enum",roles}};
    for (auto key : {"music.track_number","music.track_total","music.disc_number","music.disc_total",
                     "camera.iso","camera.focal_length_35mm_mm","generation.steps","generation.stages[].steps"}) {
        fields[key]["write_range"]={{"minimum",1},{"maximum",65535}};
    }
    fields["location.latitude"]["write_range"]={{"minimum",-90},{"maximum",90}};
    fields["location.longitude"]["write_range"]={{"minimum",-180},{"maximum",180}};
    fields["comments"]["write_containers"]={"JPEG","TIFF","PNG","MP3","FLAC","M4A","MP4"};
    fields["comments"]["items"]={{"type","string"}};
    fields["comments"]["max_items_by_container"]={{"TIFF",1}};
    return fields;
}
}

string extractorId() {return str(build(),"extraction_id");}
string normalizerId() {return str(build(),"normalizer_id");}

string version() {
    auto &v=build().at("components");
    return "MetaMorph 1.0.0 ("+extractorId()+")\nExifTool "+str(v,"exiftool")+" · Perl "+str(v,"perl")+
           " · Archive::Zip "+str(v,"archive-zip")+" · FFprobe "+str(v,"ffmpeg")+
           " · TagLib "+str(v,"taglib")+" · utf8cpp "+str(v,"utf8cpp")+" · nlohmann/json "+str(v,"nlohmann-json");
}

J schema() {
    J s=build();
    s["schema"]=schemaId;
    s["name"]="MetaMorph";
    s["version"]="1.0.0";
    s["commands"]={{"read","FILE... | DIR... | --stdin"},{"get","get FILE FIELD"},{"capabilities","capabilities FILE"},
        {"normalize","--normalize"},{"schema","--schema"},{"version","--version"},{"help","--help"},{"describe","--describe"},
        {"set","set FILE FIELD VALUE"},{"update","update FILE FIELD VALUE | update FILE --from PATH"},
        {"add","add FILE FIELD VALUE"},{"delete","delete FILE FIELD"},{"copy","copy SOURCE DESTINATION [FIELD]"},
        {"extract","extract FILE FIELD --output PATH"}};
    s["options"]={{"read",{"--recursive","--parallel","--raw","--stdin"}},{"value",{"positional","--json","--file"}},
        {"mutation",{"--output","--dry-run","--if-revision"}},{"artwork",{"--type"}},{"end_of_options","--"}};
    s["limits"]={{"request_bytes",requestLimit},{"raw_request_bytes",lineLimit},{"result_bytes",lineLimit},
        {"helper_stdout_bytes",helperLimit},{"helper_stderr_bytes",65536},{"text_bytes",textLimit},
        {"aggregate_text_bytes",totalTextLimit},{"artwork_bytes",pictureLimit},{"artwork_pixels",40000000},
        {"artwork_axis",16384},{"id_bytes",256},{"workers",{{"minimum",1},{"maximum",maxWorkers},{"default",1}}},
        {"json_depth",depthLimit},{"field_depth",pathLimit},{"graph_nodes",graphNodes},{"graph_edges",graphEdges},
        {"directory_depth",directoryDepth},{"directory_entries",directoryLimit},{"probe_seconds",readSeconds},
        {"helper_preparation_seconds",prepareSeconds},{"writer_seconds",writeSeconds},{"probe_bytes",8*MiB},
        {"analysis_us",5000000},{"helper_resident_bytes",512*MiB},{"changed_paths",10000},
        {"changed_paths_bytes",MiB},{"jpeg_custom_bytes",60000},{"jpeg_comment_bytes",65533},
        {"capability_paths",100000},{"warnings",256},{"png_chunks",100000},{"json_events",2000000}};
    J text={{"type","string"}}, nonempty={{"type","string"},{"minLength",1}};
    J obj={{"type","object"}}, array={{"type","array"}};
    J id={{"type","string"},{"minLength",1},{"maxLength",256},{"maxUtf8Bytes",256}};
    J path={{"type","string"},{"minLength",1},{"pattern","^[^\\u0000]+$"}};
    s["input"]=objectSchema({{"id",id},{"path",path}},{"path"},false);
    s["changes"]=J{{"type","object"},{"minProperties",1},{"description","Literal object keys. Arrays replace complete existing values."}};
    auto file=objectSchema({{"name",text},{"size_bytes",{{"type","integer"},{"minimum",0}}}},{"name","size_bytes"});
    auto raw=objectSchema({{"file",file},{"exiftool",{{"type","array"},{"items",objectSchema(
        {{"name",text},{"group",text},{"value",J::object()}},{"group","name","value"})}}},
        {"ffprobe",obj},{"taglib",obj},{"omissions",array}},{"file","exiftool","omissions"});
    auto error=objectSchema({{"id",nonempty},{"stage",text},{"message",text},{"retryable",{{"type","boolean"}}}},
                            {"id","stage","message","retryable","record"});
    J warnings={{"type","array"},{"items",objectSchema({{"code",nonempty},{"stage",nonempty},{"source",text},
        {"field",text},{"message",text}},{"code","stage"})}};
    auto capability=objectSchema({{"type",text},{"present",{{"type","boolean"}}},{"reason",text},{"resource",obj},
        {"in_place",{{"type","boolean"}}},{"operations",{{"type","array"},{"items",{{"enum",
        {"get","set","add","update","delete","extract","copy"}}}}}}},{"type","present","operations"});
    auto output=objectSchema({{"schema",{{"const",schemaId}}},{"operation",nonempty},{"id",id},{"path",text},
        {"status",{{"enum",{"ok","partial","error"}}}},{"warnings",warnings},{"revision",text},
        {"extraction_id",text},{"normalizer_id",text},{"data",obj},{"raw",raw},{"error",false},
        {"fields",{{"type","object"},{"additionalProperties",capability}}},
        {"field",text},{"value",J::object()},{"output",text},{"changed",array},{"committed",{{"type",{"boolean","null"}}}},
        {"dry_run",{{"type","boolean"}}}},{"schema","operation","path","status","warnings"});
    auto responseSchema=[&](J record) {
        auto failed=record;
        failed.erase("oneOf");
        failed["properties"]["status"]={{"const","error"}};
        failed["properties"]["raw"]=false;
        failed["properties"]["data"]=false;
        error["properties"]["record"]=std::move(failed);
        J nil={{"type","null"}};
        return J{{"oneOf",J::array({
            objectSchema({{"result",record},{"error",nil}},{"result","error"},false),
            objectSchema({{"result",nil},{"error",error}},{"result","error"},false)})}};
    };
    auto success=[&](J operations,vector<string> required) {
        return objectSchema({{"operation",{{"enum",operations}}},{"status",{{"enum",{"ok","partial"}}}},
                             {"error",false}},required);
    };
    auto read=success({"read"},{"revision","extraction_id"});
    read["oneOf"]=J::array({J{{"required",{"raw"}}},J{{"required",{"data","normalizer_id"}}}});
    read["not"]={{"required",{"data","raw"}}};
    output["oneOf"]=J::array({read,success({"get"},{"field","value","revision"}),
        success({"capabilities"},{"format","fields","revision"}),
        success({"extract"},{"field","output","size_bytes","mime_type","encoding","committed"}),
        success({"set","update","add","delete","copy"},{"dry_run","committed","changed","revision"})});
    s["output"]=responseSchema(output);
    output["properties"]["operation"]={{"const","read"}};
    output["properties"]["extraction_id"]={{"const",extractorId()}};
    output["properties"]["data"]=false;
    output["oneOf"]=J::array({success({"read"},{"raw","revision","extraction_id"})});
    s["replay"]=responseSchema(output);
    s["fields"]=fieldCatalog();
    s["field_path"]={{"bare","[A-Za-z_][A-Za-z0-9_-]*"},{"index","0|[1-9][0-9]*"},
        {"quoted_key","[JSON string]"},{"relative_to","data"},{"separator","."}};
    s["integer_policy"]="Integers outside ±9007199254740991 use decimal strings in normalized data. Seeds always use strings.";
    s["families"]={{"image",{"JPEG","PNG","WEBP","TIFF","HEIC","AVIF"}},{"animation",{"GIF","APNG","WEBP"}},
        {"video",{"MP4","MOV","MKV","WEBM"}},{"audio",{"WAV","FLAC","MP3","M4A","OPUS"}},
        {"document",{"DOCX","PDF","XLSX","PPTX"}},{"archive",{"ZIP"}},{"executable",{"Mach-O"}},
        {"font",{"OTF","TTF"}},{"generation",{"comfyui_prompt","comfyui_workflow","a1111_infotext"}}};
    s["write"]={{"image",{"JPEG","TIFF","PNG"}},{"audio",{"MP3","FLAC","M4A","MP4"}},
        {"generation",{"PNG","JPEG","WEBP","TIFF"}},{"artwork_mime_types",{"image/jpeg","image/png"}},
        {"generation_settings",{"seed","steps","cfg_scale","denoise"}},{"workflow",{"PNG"}},
        {"roles",roles},{"without_roles",{"MP4","M4A"}},{"artwork_order","container order, zero-based"},
        {"default","verified in-place replacement"},{"discovery","capabilities FILE"}};
    s["exit_codes"]={{"0","success"},{"1","parse or fatal failure"},{"2","syntax"},{"3","file access or change"},
        {"4","incompatible replay"},{"5","partial or batch failure"},{"6","resource limit"},{"7","field or operation"},
        {"8","write conflict, verification or publication failure"},{"130","interrupted"}};
    return s;
}
}
