#include "mm.hpp"
#include <cmath>
#include <numeric>
#include <sstream>

namespace mm {
namespace {
optional<int64_t> rounded(__int128 n, __int128 d) {
    if (d<=0) return {};
    __int128 value=(n+(n<0?-d/2:d/2))/d;
    if (value<INT64_MIN || value>INT64_MAX) return {};
    return int64_t(value);
}

optional<int64_t> micros(string_view s) {
    if (s.empty()) return {};
    bool negative=s.front()=='-';
    if (negative) s.remove_prefix(1);
    auto dot=s.find('.');
    auto seconds=integer<uint64_t>(s.substr(0,dot));
    if (!seconds) return {};
    __int128 value=__int128(*seconds)*1000000;
    if (dot!=s.npos) {
        auto frac=s.substr(dot+1);
        if (frac.empty() || frac.find_first_not_of("0123456789")!=s.npos) return {};
        int mult=100000;
        for (char c : frac.substr(0,6)) { value+=(c-'0')*mult; mult/=10; }
        if (frac.size()>6 && frac[6]>='5') ++value;
    }
    return rounded(negative?-value:value,1);
}

optional<std::pair<int,int>> fraction(const string &s) {
    auto split=s.find_first_of("/:");
    if (split==s.npos) return {};
    auto a=integer<int>(s.substr(0,split)), b=integer<int>(s.substr(split+1));
    if (!a || !b || *a<=0 || *b<=0) return {};
    return {{*a,*b}};
}

optional<int64_t> timestamp(const J &stream, const string &name, const string &ticks) {
    auto n=integer<int64_t>(scalar(member(stream,ticks)));
    auto base=fraction(str(stream,"time_base"));
    if (n && base) return rounded(__int128(*n)*base->first*1000000,base->second);
    return micros(scalar(member(stream,name)));
}

void copyString(J &target, const J &source, const string &key, string name={}) {
    auto val=str(source,key);
    if (!val.empty() && val!="N/A" && val!="unknown") target[name.empty()?key:name]=val;
}

void number(J &target, const J &source, const string &key, string dest={}, bool zero=false) {
    auto n=integer<int64_t>(scalar(member(source,key)));
    if (n && *n>=(zero?0:1)) target[dest.empty()?key:dest]=*n;
}

void boundaries(const J &stream,J &track) {
    if (auto v=timestamp(stream,"duration","duration_ts"); v && *v>=0) track["duration_us"]=*v;
    if (auto v=timestamp(stream,"start_time","start_pts")) track["start_us"]=*v;
    number(track,stream,"bit_rate","bit_rate_bps");
}

void video(const J &s,J &track) {
    for (auto k : {"color_primaries","color_transfer","color_range","profile"}) copyString(track,s,k);
    copyString(track,s,"pix_fmt","pixel_format");
    for (auto [key,name] : {std::pair{"sample_aspect_ratio","sample_aspect_ratio"},
        {"display_aspect_ratio","display_aspect_ratio"},{"avg_frame_rate","average_frame_rate"},
        {"r_frame_rate","nominal_frame_rate"}})
        if (fraction(str(s,key))) copyString(track,s,key,name);
    number(track,s,"width","encoded_width");
    number(track,s,"height","encoded_height");
    optional<double> rotation;
    bool simple=true, matrix=false;
    for (auto &side : member(s,"side_data_list")) if (str(side,"side_data_type")=="Display Matrix") {
        matrix=true;
        rotation=decimal(member(side,"rotation"));
        // FFprobe reports the angle even for skewed or perspective matrices.
        // Require orthogonal unit axes for simple display dimensions.
        auto m=str(side,"displaymatrix");
        if (!m.empty()) {
            std::istringstream rows(m);
            string label;
            long long a,b,u,c,d,v,x,y,w;
            if (!(rows>>label>>a>>b>>u>>label>>c>>d>>v>>label>>x>>y>>w) ||
                u!=0 || v!=0 || w!=1073741824 || std::abs(double(a))+std::abs(double(b))!=65536 ||
                std::abs(double(c))+std::abs(double(d))!=65536 || double(a)*c+double(b)*d!=0) simple=false;
        }
        break;
    }
    if (!matrix) rotation=decimal(member(member(s,"tags"),"rotate"));
    if (rotation) track["rotation_degrees"]=*rotation;
    if (!simple || (matrix && !rotation) || !track.contains("encoded_width") || !track.contains("encoded_height"))
        return;
    auto degrees=std::fmod(std::abs(rotation.value_or(0)),360.);
    if (std::fmod(degrees,90.)!=0) return;
    bool swap=degrees==90 || degrees==270;
    track["width"]=track[swap?"encoded_height":"encoded_width"];
    track["height"]=track[swap?"encoded_width":"encoded_height"];
}

void choosePrimary(J &media,const J &tracks,string name) {
    optional<int> lowest, preferred;
    int defaults=0;
    for (auto &track : tracks) {
        int index=track.at("index");
        if (!lowest || index<*lowest) lowest=index;
        if (track.value("default",false)) { preferred=index; ++defaults; }
    }
    if (lowest) media["primary_"+name+"_index"]=defaults==1?*preferred:*lowest;
}
}

void normalizeStreams(const J &probe, Model &model, J &record) {
    auto &data=model.data;
    J media=J::object();
    const J &format=member(probe,"format");
    boundaries(format,media);
    size_t picture=0;
    optional<int64_t> first,last;
    bool known=true;
    for (auto &stream : member(probe,"streams")) {
        auto kind=str(stream,"codec_type");
        J track=J::object();
        auto index=integer<int>(scalar(member(stream,"index")));
        if (!index || *index<0) {warn(record,"invalid_metadata","normalize","media","ffprobe");continue;}
        track["index"]=*index;
        copyString(track,stream,"codec_name","codec");
        const auto &tags=member(stream,"tags"), &disp=member(stream,"disposition");
        for (auto k : {"language","title"}) copyString(track,tags,k);
        for (auto k : {"default","forced"}) if (disp.contains(k)) track[k]=disp[k]==1 || disp[k]==true;
        if (kind=="video" && member(disp,"attached_pic")==1) {
            if (!data.contains("artwork")) data["artwork"]=J::array();
            auto &images=data["artwork"];
            if (picture==images.size()) {
                J image=J::object();
                number(image,stream,"width");number(image,stream,"height");
                auto codec=str(stream,"codec_name");
                if (codec=="png" || codec=="mjpeg") image["mime_type"]=codec=="png"?"image/png":"image/jpeg";
                images.push_back(std::move(image));
            }
            images.at(picture++)["index"]=*index;
            continue;
        }
        boundaries(stream,track);
        if (kind=="audio" || kind=="video" || kind=="subtitle") {
            if (!track.contains("duration_us") || !track.contains("start_us")) known=false;
            else {
                int64_t start=track["start_us"];
                auto end=rounded(__int128(start)+track["duration_us"].get<int64_t>(),1);
                if (!end) known=false;
                else {
                    if (!first || start<*first) first=start;
                    if (!last || *end>*last) last=*end;
                }
            }
        }
        if (kind=="video") {
            video(stream,track);
            data["video"].push_back(std::move(track));
        } else if (kind=="audio") {
            number(track,stream,"sample_rate","sample_rate_hz");
            number(track,stream,"channels");
            number(track,stream,"bits_per_sample");
            if (!track.contains("bits_per_sample")) number(track,stream,"bits_per_raw_sample","bits_per_sample");
            copyString(track,stream,"channel_layout");
            data["audio"].push_back(std::move(track));
        } else if (kind=="subtitle") {
            track["kind"]="subtitle";
            data["subtitles"].push_back(std::move(track));
        } else if (kind=="attachment") {
            track["kind"]="attachment";
            copyString(track,tags,"mimetype","mime_type");
            copyString(track,tags,"filename","name");
            number(track,stream,"extradata_size","size_bytes");
            data["attachments"].push_back(std::move(track));
        }
    }
    if (data.contains("video")) data["file"]["kind"]="video";
    else if (data.contains("audio")) data["file"]["kind"]="audio";
    for (string k : {"audio","video"}) choosePrimary(media,member(data,k),k);
    if (!media.contains("duration_us") && known && first && last) {
        if (auto span=rounded(__int128(*last)-*first,1)) {
            media["duration_us"]=*span;
            media["duration_source"]="track_span";
        }
    }
    for (auto &c : member(probe,"chapters")) {
        J chapter=J::object();
        if (c.contains("id")) chapter["id"]=c["id"];
        if (auto t=timestamp(c,"start_time","start")) chapter["start_us"]=*t;
        if (auto t=timestamp(c,"end_time","end")) chapter["end_us"]=*t;
        copyString(chapter,member(c,"tags"),"title");
        copyString(chapter,member(c,"tags"),"language");
        media["chapters"].push_back(std::move(chapter));
    }
    if (!media.empty()) data["media"]=std::move(media);
}
}
