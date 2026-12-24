#include "music.hpp"
#include <chrono>
#include <cmath>
#include <numeric>

namespace mm {
// In precedence order. The first entry is also the creation destination
// when the container writer explicitly permits that field.
const vector<Rule> &registry() {
    static const vector<Rule> fields = {
        {"camera.make","string",{"IFD0:Make","XMP-tiff:Make"},true},
        {"camera.model","string",{"IFD0:Model","XMP-tiff:Model"},true},
        {"camera.lens_make","string",{"ExifIFD:LensMake","XMP-exifEX:LensMake"},true},
        {"camera.lens_model","string",{"ExifIFD:LensModel","XMP-exifEX:LensModel","XMP-aux:Lens"},true},
        {"camera.serial_number","string",{"ExifIFD:SerialNumber","XMP-aux:SerialNumber"},false},
        {"camera.iso","integer",{"ExifIFD:ISO","XMP-exif:ISO"},true},
        {"camera.f_number","number",{"ExifIFD:FNumber","XMP-exif:FNumber"},true},
        {"camera.exposure_seconds","number",{"ExifIFD:ExposureTime","XMP-exif:ExposureTime"},true},
        {"camera.focal_length_mm","number",{"ExifIFD:FocalLength","XMP-exif:FocalLength"},true},
        {"camera.focal_length_35mm_mm","integer",{"ExifIFD:FocalLengthIn35mmFormat","XMP-exif:FocalLengthIn35mmFormat"},true},
        {"camera.exposure_bias_ev","number",{"ExifIFD:ExposureCompensation","XMP-exif:ExposureCompensation"},true},
        {"camera.flash_fired","boolean",{"ExifIFD:Flash","XMP-exif:FlashFired","XMP-exif:Flash"},false},
        {"location.latitude","number",{"GPS:GPSLatitude","XMP-exif:GPSLatitude"},true},
        {"location.longitude","number",{"GPS:GPSLongitude","XMP-exif:GPSLongitude"},true},
        {"location.altitude_m","number",{"GPS:GPSAltitude","XMP-exif:GPSAltitude"},true},
        {"location.accuracy_m","number",{"GPS:GPSHPositioningError","XMP-exif:GPSHPositioningError"},true},
        {"location.datum","string",{"GPS:GPSMapDatum","XMP-exif:GPSMapDatum"},true},
        {"rights.title","string",{"XMP-dc:Title","IPTC:ObjectName"},true},
        {"rights.description","string",{"XMP-dc:Description","IPTC:Caption-Abstract","IFD0:ImageDescription"},true},
        {"rights.creators","array",{"XMP-dc:Creator","IPTC:By-line","IFD0:Artist"},true},
        {"rights.copyright","string",{"XMP-dc:Rights","IPTC:CopyrightNotice","IFD0:Copyright"},true},
        {"rights.credit","string",{"XMP-photoshop:Credit","IPTC:Credit"},true},
        {"rights.license_url","string",{"XMP-xmpRights:WebStatement"},false},
        {"rights.usage_terms","string",{"XMP-xmpRights:UsageTerms"},false},
        {"keywords","array",{"XMP-dc:Subject","IPTC:Keywords"},true},
        {"image.orientation","integer",{"IFD0:Orientation","XMP-tiff:Orientation"},false},
        {"software.creator","string",{"XMP-xmp:CreatorTool"},false},
        {"software.editor","string",{"IFD0:Software","XMP-tiff:Software"},false},
        {"software.encoder","string",{"QuickTime:Encoder","ItemList:Encoder","Vorbis:Encoder","RIFF:Software"},false}
    };
    return fields;
}

namespace {
using Index=map<string,vector<const J *>>;
const J &converted(const J &t) {return t.contains("machine")?t.at("machine"):t.at("value");}
const J &first(const Index &index,std::initializer_list<string> names) {
    static const J none=nullptr;
    for (auto &n : names) {
        auto it=index.find(n);
        if (it!=index.end()) return converted(*it->second.front());
    }
    return none;
}

string kindOf(const string &fmt,const string &mime) {
    if (fmt.empty()) return "unknown";
    if (mime.starts_with("image/") || oneOf(fmt,{"JPEG","TIFF","PNG","GIF","WEBP","HEIC","AVIF","HEIF"})) return "image";
    if (oneOf(fmt,{"MP3","FLAC","M4A","M4B","OPUS","WAV","AIFF","APE","OGG","MKA"}) || mime.starts_with("audio/")) return "audio";
    if (mime.starts_with("video/") || oneOf(fmt,{"MOV","MP4","WEBM","AVI","MKV"})) return "video";
    if (oneOf(fmt,{"DOCX","PPTX","XLSX","XLS","PPT","DOC","PDF","ODT","ODP","ODS","PAGES","RTF","EPUB","DOCM","XLSM","PPTM"})) return "document";
    if (oneOf(fmt,{"ZIP","7Z","RAR","TAR","GZIP","GZ","BZ2","XZ","DMG","ISO"})) return "archive";
    if (oneOf(fmt,{"TTF","OTF","TTC","WOFF","WOFF2","DFONT","PFB","PFA"}) || mime.starts_with("font/")) return "font";
    if (oneOf(fmt,{"Mach-O","MACHO","EXE","ELF","DLL","DYLIB","SO","Mach-O executable","Mach-O universal binary"}) || fmt.starts_with("Mach-O") || mime.find("mach-binary")!=string::npos) return "executable";
    return "other";
}

J listOf(const J &value) {
    return value.is_array()?value:J::array({value});
}

bool mainImageTag(const J &tag) {
    auto storage=str(tag,"storage");
    return !tag.contains("object") && storage.find("-IFD1")==string::npos &&
           storage.find("Thumbnail")==string::npos && storage.find("Preview")==string::npos;
}

optional<J> convert(const Rule &rule,const J &tag,const Index &idx) {
    const auto &v=converted(tag);
    if (rule.type=="string") {
        if (v.is_string()) return v;
        return {};
    }
    if (rule.type=="array") {
        auto list=listOf(v);
        for (auto &s : list) if (!s.is_string()) return {};
        return list;
    }
    auto rational=str(tag,"rational");
    for (size_t i=0;(i=rational.find('/',i))!=string::npos;) {
        auto n=rational.find(' ',++i);
        if (integer<int64_t>(rational.substr(i,n-i))==0) return {};
    }
    if (rule.type=="boolean") {
        if (auto n=integer<unsigned>(scalar(v))) return bool(*n&1);
        auto s=lower(scalar(v.is_object()?member(v,"Fired"):v));
        if (oneOf(s,{"true","false"})) return s=="true";
        return {};
    }
    auto number=decimal(v.is_array() && v.size()==1 ? v[0] : v);
    if (!number) return {};
    if (rule.type=="integer") {
        if (std::trunc(*number)!=*number || *number<0 || *number>INT32_MAX) return {};
        if (rule.field=="image.orientation" && (*number<1 || *number>8)) return {};
        return int(*number);
    }
    if (rule.field.starts_with("location.")) {
        bool lat=rule.field=="location.latitude", lon=rule.field=="location.longitude";
        if ((lat && std::abs(*number)>90) || (lon && std::abs(*number)>180)) return {};
        auto group=str(tag,"group");
        auto ref=scalar(first(idx,{group+":"+str(tag,"name")+"Ref"}));
        if (lat || lon) {
            if (group=="GPS" && (lat?!oneOf(ref,{"N","S"}):!oneOf(ref,{"W","E"}))) return {};
            if (!ref.empty()) *number=std::abs(*number)*(oneOf(ref,{"W","S"})?-1:1);
        }
        if (rule.field=="location.altitude_m" && !ref.empty()) {
            if (!oneOf(ref,{"0","1","2","3"})) return {};
            *number=std::abs(*number)*(oneOf(ref,{"1","3"})?-1:1);
        }
    }
    return *number;
}

// Compare validated times at the precision shared by both sources. A
// floating wall clock is never converted using the host's local time zone.
bool sameDate(string_view a,string_view b) {
    auto za=a.find_first_of("Z+-",19),zb=b.find_first_of("Z+-",19);
    auto instant=[](string_view s,size_t zone) {
        using namespace std::chrono;
        auto n=[&](size_t pos,int len=2){return *integer<int>(s.substr(pos,len));};
        auto day=sys_days(year{n(0,4)}/n(5)/n(8));
        int offset=s[zone]=='Z'?0:(n(zone+1)*60+n(zone+4))*(s[zone]=='-'?-1:1);
        return day+hours(n(11))+minutes(n(14)-offset)+seconds(n(17));
    };
    if (za==a.npos || zb==b.npos) {
        if (a.substr(0,19)!=b.substr(0,19)) return false;
    } else if (instant(a,za)!=instant(b,zb)) return false;
    auto x=a.substr(0,za).substr(19), y=b.substr(0,zb).substr(19);
    return x.starts_with(y) || y.starts_with(x);
}

// Values arrive in source-precedence order. Incompatible claims at the
// highest rank have no winner, even if a lower-ranked copy agrees.
void resolve(Model &m,J &record,const string &field,const J &values) {
    if (values.empty()) return;
    const auto &first=values.front();
    bool tied=false,conflict=false;
    for (size_t i=1;i<values.size();++i) {
        const auto &other=values[i];
        if (first.at("value")==other.at("value")) continue;
        if (field.starts_with("timestamps.") && sameDate(str(first,"value"),str(other,"value"))) continue;
        conflict=true;
        if (first.at("source")==other.at("source")) tied=true;
    }
    if (!tied) put(m.data,field,first.at("value"));
    if (conflict) {
        m.conflicts.insert(field);
        J item={{"field",field},{"values",values}};
        if (!tied) item["selected"]=first.at("source");
        m.data["conflicts"].push_back(std::move(item));
        warn(record,"conflicting_values","normalize",field,{},false);
    }
}

void mapped(const Index &idx,Model &m,J &record,set<const J *> &used,const string &kind) {
    for (const auto &rule : registry()) {
        if (kind=="document" && (rule.field.starts_with("rights.") || rule.field=="keywords")) continue;
        J values=J::array();
        for (const auto &key : rule.sources) {
            auto it=idx.find(key);
            if (it==idx.end()) continue;
            for (auto tag : it->second) {
                if (!mainImageTag(*tag) || (tag->contains("language") && str(*tag,"language")!="x-default")) continue;
                auto value=convert(rule,*tag,idx);
                if (!value) {
                    warn(record,"invalid_metadata","normalize",rule.field,key);
                    m.conflicts.insert(rule.field);
                    continue;
                }
                m.bindings[rule.field].push_back({key});
                values.push_back({{"source",key},{"value",*value}});
                if (!tag->at("value").is_object()) used.insert(tag);
            }
        }
        resolve(m,record,rule.field,values);
    }
}

string date(string s,string sub={},string zone={}) {
    if (s.size()<19 || (s[4]!=':' && s[4]!='-') || s[7]!=s[4] || (s[10]!=' ' && s[10]!='T') ||
        s[13]!=':' || s[16]!=':') return {};
    auto digits=[&](size_t pos,int n=2){return integer<unsigned>(s.substr(pos,n)).value_or(99999);};
    unsigned y=digits(0,4),m=digits(5),d=digits(8);
    const unsigned days[]={0,31,28,31,30,31,30,31,31,30,31,30,31};
    bool leap=(!(y%4) && (y%100 || !(y%400)));
    if (y==0 || y>9999 || !m || m>12 || !d || d>days[m]+(m==2 && leap) ||
        digits(11)>23 || digits(14)>59 || digits(17)>59) return {};
    s[4]=s[7]='-';s[10]='T';
    size_t pos=19;
    if (s.size()>pos && s[pos]=='.') {
        size_t begin=++pos;
        while (pos<s.size() && std::isdigit(uint8_t(s[pos]))) ++pos;
        if (pos==begin) return {};
        sub=s.substr(begin,pos-begin);
    }
    if (pos<s.size()) zone=s.substr(pos);
    if (!zone.empty() && zone!="Z") {
        if (zone.size()!=6 || (zone[0]!='-' && zone[0]!='+') || zone[3]!=':' ||
            integer<unsigned>(zone.substr(1,2)).value_or(99)>23 ||
            integer<unsigned>(zone.substr(4,2)).value_or(99)>59) return {};
    }
    if (sub.find_first_not_of("0123456789")!=sub.npos) return {};
    if (s.starts_with("1904-01-01T00:00:00")) return {};
    return s.substr(0,19)+(sub.empty()?"":"."+sub)+zone;
}

void timestamps(const Index &idx,Model &m,J &record) {
    auto &data=m.data;
    auto text=[&](string key){return scalar(first(idx,{key}));};
    auto collect=[&](string field,std::initializer_list<string> sources,string suffix=""){
        J values=J::array();
        for (const auto &source : sources) {
            auto it=idx.find(source);
            if (it==idx.end()) continue;
            bool exif=source.starts_with("ExifIFD:") || source.starts_with("IFD0:");
            auto sub=exif?text("ExifIFD:SubSecTime"+suffix):"";
            auto offset=exif?text("ExifIFD:OffsetTime"+suffix):"";
            for (auto tag : it->second) {
                if (!mainImageTag(*tag)) continue;
                auto time=date(scalar(converted(*tag)),sub,offset);
                if (!time.empty()) values.push_back({{"source",source},{"value",time}});
            }
        }
        if (values.empty()) return;
        if (field=="captured_at" && str(values.front(),"value").find_first_of("Z+-",19)==string::npos)
            field="captured_local";
        resolve(m,record,"timestamps."+field,values);
    };
    collect("captured_at",{"ExifIFD:DateTimeOriginal","XMP-exif:DateTimeOriginal"},"Original");
    collect("digitized_at",{"ExifIFD:CreateDate","XMP-exif:DateTimeDigitized"},"Digitized");
    collect("media_created_at",{"QuickTime:CreateDate"});
    collect("modified_at",{"IFD0:ModifyDate","XMP-xmp:ModifyDate","XMP-tiff:DateTime"});
    auto &t=data["timestamps"];
    for (string name : {"created_at","modified_at"}) if (data["file"].contains(name))
        t["file_"+name]=data["file"][name];
    if (t.empty()) data.erase("timestamps");
}

void image(const J &raw,const Index &idx,Model &m) {
    auto &img=m.data["image"];
    if (img.is_null()) img=J::object();
    for (auto key : {"png","webp"}) if (raw.contains(key)) {
        for (auto field : {"encoded_width","encoded_height","bit_depth","frame_count","duration_us","loop_count"})
            if (auto n=integer<int64_t>(scalar(member(raw[key],field))); n && *n>=0) img[field]=*n;
        if (member(raw[key],"has_alpha").is_boolean()) img["has_alpha"]=raw[key]["has_alpha"];
        if (str(raw[key],"color_space")=="sRGB") img["color_space"]="sRGB";
    }
    for (string d : {"Width","Height"}) {
        auto key="encoded_"+lower(d);
        auto n=integer<unsigned>(scalar(first(idx,{"File:Image"+d,"IFD0:Image"+d,"PNG:Image"+d,
            "GIF:Image"+d,"RIFF:Image"+d,"HEIF:Image"+d,"Mini:Image"+d,"QuickTime:Image"+d,
            "JXL:Image"+d,"CanonRaw:Image"+d,"DjVu:Image"+d,"FLIR:Image"+d,"Lytro:Image"+d,
            "PSP:Image"+d,"PhotoCD:Image"+d,"SigmaRaw:Image"+d,
            "ExifIFD:ExifImage"+d,"XMP-tiff:Image"+d})));
        if (n && *n && !img.contains(key)) img[key]=*n;
    }
    auto width=integer<unsigned>(scalar(member(img,"encoded_width")));
    auto height=integer<unsigned>(scalar(member(img,"encoded_height")));
    if (width && height && *width && *height) {
        if (img.value("orientation",1)>=5) std::swap(width,height);
        img["width"]=*width;img["height"]=*height;
        auto gcd=std::gcd(*width,*height);
        img["aspect_ratio"]=std::to_string(*width/gcd)+":"+std::to_string(*height/gcd);
    }
    auto bits=scalar(first(idx,{"File:BitsPerSample","IFD0:BitsPerSample","PNG:BitDepth","GIF:BitsPerPixel",
        "QuickTime:BitDepthLuma","QuickTime:BitDepth"}));
    if (auto n=integer<int>(bits.substr(0,bits.find(' '))); n && *n>0 && *n<=64) img["bit_depth"]=*n;
    if (auto it=idx.find("ExifIFD:ColorSpace");it!=idx.end()) {
        auto label=str(*it->second.front(),"label");
        if (!label.empty() && label!="Uncalibrated") img["color_space"]=label;
    }
    auto profile=scalar(first(idx,{"ICC_Profile:ProfileDescription","ICC_Profile:ProfileDescriptionML","XMP-photoshop:ICCProfile"}));
    if (!profile.empty()) img["icc_profile_name"]=profile;
    if (idx.contains("GIF:TransparentColor") || idx.contains("IFD0:ExtraSamples") || idx.contains("RIFF:AlphaCompression"))
        img["has_alpha"]=true;
    if (m.format=="JPEG") img["has_alpha"]=false;
    for (auto [tag,field] : {std::pair{"GIF:FrameCount","frame_count"},{"GIF:AnimationIterations","loop_count"}})
        if (auto n=integer<unsigned>(scalar(first(idx,{tag})))) img[field]=*n;
    if (auto seconds=decimal(first(idx,{"GIF:Duration"})); seconds && *seconds>=0 && *seconds<1e12)
        img["duration_us"]=llround(*seconds*1000000);
    if (img.value("frame_count",0LL)>1 || img.contains("loop_count")) m.data["file"]["kind"]="animation";
    if (img.empty()) m.data.erase("image");
}

void document(const J &raw,const Index &idx,Model &m) {
    auto &doc=m.data["document"];
    for (auto &[field,sources] : map<string,vector<string>>{
        {"title",{"XMP-dc:Title","PDF:Title","FlashPix:Title"}},
        {"creators",{"XMP-dc:Creator","PDF:Author","XML:Author","FlashPix:Author"}},
        {"subject",{"XMP-dc:Subject","PDF:Subject","XMP-dc:Description","FlashPix:Subject"}},
        {"application",{"XML:Application","PDF:Creator","XMP-xmp:CreatorTool","FlashPix:Software"}},
        {"producer",{"PDF:Producer","XMP-pdf:Producer"}},{"revision",{"XML:RevisionNumber","FlashPix:RevisionNumber"}},
        {"pages",{"XML:Pages","PDF:PageCount","FlashPix:PageCount"}},{"slides",{"XML:Slides"}},
        {"words",{"XML:Words"}},{"last_modified_by",{"XML:LastModifiedBy"}},
        {"created_at",{"XMP-dcterms:CreateDate","XMP-xmp:CreateDate","PDF:CreateDate","FlashPix:CreateDate"}},
        {"modified_at",{"XMP-dcterms:ModifyDate","XMP-xmp:ModifyDate","PDF:ModifyDate","FlashPix:ModifyDate"}}
    }) {
        for (auto &key : sources) {
            auto &v=first(idx,{key});
            if (v.is_null()) continue;
            if (field=="creators") doc[field]=listOf(v);
            else if (field=="created_at" || field=="modified_at") {
                auto time=date(scalar(v));
                if (time.empty()) continue;
                doc[field]=time;
            } else if (oneOf(field,{"pages","slides","words","revision"})) {
                if (auto n=integer<unsigned>(scalar(v))) doc[field]=*n;
                else doc[field]=v;
            } else doc[field]=v;
            break;
        }
    }
    for (auto &entry : member(raw,"document_custom")) {
        auto key=str(entry,"name"), type=str(entry,"type"), text=str(entry,"value");
        if (key.empty()) continue;
        J v=text;
        if (oneOf(type,{"i1","i2","i4","i8","int","ui1","ui2","ui4","ui8","uint"})) {
            if (auto n=integer<int64_t>(text)) v=*n;
        } else if (type=="bool" && oneOf(text,{"true","false","0","1"})) v=text=="true" || text=="1";
        else if (type=="r4" || type=="r8") { if (auto n=decimal(v)) v=*n; }
        m.data["custom"][key]=v;
        doc["custom_types"][key]=type;
    }
    if (doc.empty()) m.data.erase("document");
}

void music(const J &raw,const Index &idx,Model &m,J &record) {
    const J &tags=member(raw,"taglib"), &fields=member(tags,"fields");
    map<string,J> totals;
    auto total=[&](const string &path,const string &key,string_view text) {
        auto n=integer<unsigned>(text);
        if (!n) {
            m.conflicts.insert(path);
            warn(record,"invalid_metadata","normalize",path,key);
            return;
        }
        totals[path].push_back({{"source",key},{"value",*n}});
        m.bindings[path].push_back({key});
    };
    if (tags.is_object()) {
        m.bindings["artwork"].push_back({"taglib"});
        m.data["artwork"]=tags.at("artwork");
        if (tags.value("restricted",false)) m.conflicts.insert("taglib");
        if (tags.value("id3v1",false) || tags.value("ape",false)) m.conflicts.insert("legacy_tags");
        if (tags.contains("version")) m.bindings["id3_version"].push_back({scalar(tags.at("version"))});
        set<string> frames;
        for (auto &entry : member(tags,"frames")) {
            auto id=str(entry,"id");
            if (frames.insert(id).second) continue;
            for (auto &spec : musicFields) if (spec.frame==id) m.conflicts.insert(spec.path);
        }
    }
    for (auto &spec : musicFields) {
        J values=member(fields,spec.key);
        if (spec.path=="comments" && tags.contains("comments")) {
            values=J::array();
            for (auto &c : tags.at("comments")) values.push_back(c.at("value"));
        }
        if (values.empty()) {
            static const map<string,string> keys={{"TITLE","Title"},{"ARTIST","Artist"},{"ALBUM","Album"},
                {"ALBUMARTIST","AlbumArtist"},{"GENRE","Genre"},{"TRACKNUMBER","TrackNumber"},{"DATE","DateTimeOriginal"},
                {"DISCNUMBER","DiskNumber"},{"COMMENT","Comment"}};
            auto name=keys.at(spec.key);
            auto &v=first(idx,{"Vorbis:"+name,"RIFF:"+name,"ItemList:"+name,"ID3v2_4:"+name,
                              "ID3v2_3:"+name,"ID3v2_2:"+name,"ID3v1:"+name,"QuickTime:"+name});
            if (!v.is_null()) values=listOf(v);
            if (values.empty()) {
                auto &dict=member(member(member(raw,"ffprobe"),"format"),"tags");
                auto key=lower(spec.key);
                if (key=="tracknumber") key="track";
                if (key=="albumartist") key="album_artist";
                if (dict.contains(key)) values=listOf(dict.at(key));
            }
        }
        if (values.empty()) continue;
        if (!values.is_array()) invalid();
        if (spec.key=="TRACKNUMBER" || spec.key=="DISCNUMBER") {
            auto text=scalar(values.at(0));
            auto slash=text.find('/');
            auto n=integer<unsigned>(text.substr(0,slash));
            if (n && *n) put(m.data,spec.path,*n);
            auto path=spec.key=="TRACKNUMBER"?"music.track_total":"music.disc_total";
            if (slash!=text.npos) total(path,spec.key,text.substr(slash+1));
            if (!n || values.size()>1) m.conflicts.insert(spec.path);
        } else put(m.data,spec.path,values.size()==1 && spec.path!="comments"?values.at(0):values);
        m.bindings[spec.path].push_back({spec.key});
    }
    for (auto key : {"TRACKTOTAL","TOTALTRACKS","DISCTOTAL","TOTALDISCS"}) {
        if (!fields.contains(key) || fields[key].empty()) continue;
        string path=string_view(key).find("DISC")!=string::npos?"music.disc_total":"music.track_total";
        for (auto &value : fields[key]) total(path,key,scalar(value));
        if (fields[key].size()>1) m.conflicts.insert(path);
    }
    for (auto &[path,claims] : totals) {
        const auto &first=claims.front().at("value");
        if (std::all_of(claims.begin(),claims.end(),[&](auto &c){return c.at("value")==first;}))
            put(m.data,path,first);
        else {
            m.conflicts.insert(path);
            m.data["conflicts"].push_back({{"field",path},{"values",claims}});
            warn(record,"conflicting_values","normalize",path,{},false);
        }
    }
    // The index and total may occupy one physical frame or atom.
    for (string prefix : {"music.track","music.disc"}) {
        if (m.conflicts.contains(prefix+"_total") || m.conflicts.contains(prefix+"_number")) {
            m.conflicts.insert(prefix+"_total");
            m.conflicts.insert(prefix+"_number");
        }
    }
}

void custom(const J &raw,Model &m,J &record,set<const J *> &used) {
    map<string,vector<const J *>> keywords;
    for (const auto &tag : raw.at("exiftool")) {
        auto key=str(tag,"keyword");
        if (!key.empty() && !tag.at("value").is_string()) continue;
        if (key.empty()) {
            if (str(tag,"group").starts_with("XMP-tmp") && str(tag,"name")=="Custom")
                m.conflicts.insert("custom");
            if (str(tag,"group")!="XMP-metamorph" || str(tag,"name")!="Custom") continue;
            try {
                auto object=parse(str(tag,"value"),"custom");
                if (!object.is_object()) invalid();
                if (!m.bindings["custom"].empty()) invalid();
                m.bindings["custom"].push_back({"XMP-metamorph:Custom"});
                for (auto &[k,v] : object.items()) m.data["custom"][k]=v;
                used.insert(&tag);
            } catch (const Error &) {
                m.conflicts.insert("custom");
                warn(record,"invalid_metadata","normalize","custom","XMP-metamorph:Custom");
            }
            continue;
        }
        if (key=="Comment" || key=="comment") {
            m.data["comments"].push_back(tag.at("value"));
            m.bindings["comments"].push_back({"PNG",tag.at("chunk_index")});
        } else if (!oneOf(key,{"parameters","prompt","workflow"})) keywords[key].push_back(&tag);
        else continue;
        used.insert(&tag);
    }
    for (auto &[key,tags] : keywords) {
        string path=childKey("custom",key);
        J list=J::array();
        for (auto t : tags) {
            list.push_back(t->at("value"));
            m.bindings[path].push_back({"PNG",t->at("chunk_index")});
        }
        J value=list.size()==1?list.at(0):list;
        if (member(m.data,"custom").contains(key)) {
            m.conflicts.insert(path);
            m.data["conflicts"].push_back({{"field",path},{"values",J::array({
                J{{"source","XMP-metamorph:Custom"},{"value",m.data["custom"][key]}},
                J{{"source","PNG"},{"value",value}}})}});
            m.data["custom"].erase(key);
            warn(record,"conflicting_values","normalize",path,{},false);
        } else m.data["custom"][key]=value;
    }
}

}

void exactNumbers(J &v) {
    if (v.is_structured()) { for (auto &child : v) exactNumbers(child); }
    else if (v.is_number_integer()) {
        constexpr int64_t safe=9007199254740991;
        if (v.is_number_unsigned()?v.get<uint64_t>()>safe:
            (v.get<int64_t>() < -safe || v.get<int64_t>() > safe)) v=v.dump();
    }
}

// Native PNG strings remain text in a whole record. An explicit deeper
// lookup opts into parsing that particular occurrence as complete JSON.
bool expandNativeText(const Model &model,J &data,const Path &path) {
    if (path.size()<3 || path[0].key!="custom" || path[1].indexed()) return false;
    auto key=childKey("custom",path[1].key);
    auto it=model.bindings.find(key);
    if (it==model.bindings.end() || it->second.size()!=1 || it->second[0].native!="PNG") return false;
    auto value=lookup(data,key);
    if (!value || !value->is_string()) return false;
    J parsed;
    try {parsed=parse(value->get_ref<const string &>(),key);}
    catch (const Error &e) {if (e.exit==6 || e.exit==7) throw;}
    if (!parsed.is_structured()) fieldError("type_mismatch",formatPath(path));
    data["custom"][path[1].key]=std::move(parsed);
    return true;
}

Model normalize(J &record) {
    const auto &raw=record.at("raw");
    Model m;
    auto &data=m.data;
    data["file"]=raw.at("file");
    for (auto key : {"png","webp"})
        if (member(member(raw,key),"jumbf")==true) m.conflicts.insert("protected");
    Index idx;
    set<const J *> used;
    for (auto &tag : raw.at("exiftool")) idx[str(tag,"group")+":"+str(tag,"name")].push_back(&tag);
    m.format=str(raw,"container",scalar(first(idx,{"File:FileType"})));
    auto mime=scalar(first(idx,{"File:MIMEType"}));
    string kind=kindOf(m.format,mime);
    data["file"]["kind"]=kind;
    if (!m.format.empty()) data["file"]["container"]=m.format;
    if (!mime.empty()) data["file"]["mime_type"]=mime;
    mapped(idx,m,record,used,kind);
    timestamps(idx,m,record);
    if (kind=="image") image(raw,idx,m);
    if (kind=="document") document(raw,idx,m);
    if (kind=="audio" || kind=="video" || raw.contains("taglib")) music(raw,idx,m,record);
    if (raw.contains("ffprobe")) normalizeStreams(raw.at("ffprobe"),m,record);
    custom(raw,m,record,used);
    generation(raw,m,record);
    for (auto &tag : raw.at("exiftool")) {
        if (used.contains(&tag)) continue;
        auto name=str(tag,"name"), group=str(tag,"group");
        if (oneOf(group,{"C2PA","JUMBF","JUMD"}) || str(tag,"family")=="JUMBF" || name=="JUMBF")
            m.conflicts.insert("protected");
        auto &value=tag.at("value");
        if (oneOf(name,{"PreviewImage","ThumbnailImage","PreviewPNG","JpgFromRaw"}) && value.is_object() &&
            value.contains("size_bytes") && value.contains("mime_type")) {
            data["thumbnails"].push_back(value);
        } else if (group=="File" && name=="Comment" && value.is_string() && kind!="audio") {
            data["comments"].push_back(value);
            m.bindings["comments"].push_back({"File:Comment"});
        } else if (group=="ExifIFD" && name=="UserComment" && value.is_string() &&
                   m.recipe.source.native!="ExifIFD:UserComment") {
            data["comments"].push_back(value);
            m.bindings["comments"].push_back({"ExifIFD:UserComment"});
        } else if (group=="File" && oneOf(name,{"FileType","FileTypeExtension","MIMEType","ImageDataHash"})) {
            continue;
        } else if (group=="PNG" && data.contains("generation") &&
                   oneOf(str(tag,"keyword"),{"prompt","workflow","parameters"})) {
            continue;
        } else if (group=="ExifIFD" && name=="UserComment" && m.recipe.source.native=="ExifIFD:UserComment") {
            continue;
        } else if (group=="Composite" || (kind=="image" &&
                   oneOf(group,{"File","GIF","PNG","IFD0"}) && oneOf(name,{"ImageWidth","ImageHeight","BitDepth","BitsPerSample"}))) {
            continue;
        } else {
            J unknown={{"group",group},{"key",str(tag,"keyword",name)},{"value",value}};
            for (auto k : {"id","language","object","storage"}) if (tag.contains(k)) unknown[k]=tag.at(k);
            data["unrecognized"].push_back(std::move(unknown));
        }
    }
    return m;
}
}
