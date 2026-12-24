// An isolated native TagLib worker. All streams arrive already open. Only a
// private staging descriptor can be opened for modification.
#include "music.hpp"
#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <attachedpictureframe.h>
#include <commentsframe.h>
#include <flacfile.h>
#include <flacpicture.h>
#include <id3v2header.h>
#include <id3v2tag.h>
#include <iostream>
#include <mp4file.h>
#include <mp4tag.h>
#include <mpegfile.h>
#include <oggflacfile.h>
#include <opusfile.h>
#include <textidentificationframe.h>
#include <tfilestream.h>
#include <tpropertymap.h>
#include <vorbisfile.h>
#include <xiphcomment.h>

namespace {
using namespace mm;
namespace T = TagLib;
using APIC = T::ID3v2::AttachedPictureFrame;
using Comment = T::ID3v2::CommentsFrame;
using Frame = T::ID3v2::TextIdentificationFrame;
using Picture = T::FLAC::Picture;
using Cover = T::MP4::CoverArt;

string_view bytes(const T::ByteVector &v) { return {v.data(), v.size()}; }
T::String encoded(const string &s) { return {s,T::String::UTF8}; }
T::StringList strings(const J &list) {
    T::StringList result;
    for (const J &value : list) result.append(encoded(value.get<string>()));
    return result;
}

J pictureInfo(string_view b, bool validate) {
    J info = {{"size_bytes",b.size()},{"sha256",sha256(b)}};
    if (b.starts_with("\xff\xd8\xff")) info["mime_type"]="image/jpeg";
    else if (b.starts_with("\x89PNG\r\n\x1a\n")) info["mime_type"]="image/png";
    else return info;
    if (b.size()>pictureLimit) return info;
    auto data = CFDataCreateWithBytesNoCopy(nullptr,(const UInt8 *)b.data(),b.size(),kCFAllocatorNull);
    auto source = CGImageSourceCreateWithData(data,nullptr);
    CFRelease(data);
    if (!source) return info;
    if (auto properties=CGImageSourceCopyPropertiesAtIndex(source,0,nullptr)) {
        int w=0,h=0;
        auto width = (CFNumberRef)CFDictionaryGetValue(properties,kCGImagePropertyPixelWidth);
        auto height = (CFNumberRef)CFDictionaryGetValue(properties,kCGImagePropertyPixelHeight);
        if (width && height && CFNumberGetValue(width,kCFNumberIntType,&w) &&
            CFNumberGetValue(height,kCFNumberIntType,&h) && w>0 && h>0) {
            info["width"]=w;
            info["height"]=h;
            if (validate && w<=16384 && h<=16384 && int64_t(w)*h<=40000000 &&
                CGImageSourceGetCount(source)==1 && CGImageSourceGetStatus(source)==kCGImageStatusComplete) {
                const void *keys[] = {kCGImageSourceShouldCacheImmediately};
                const void *values[] = {kCFBooleanTrue};
                auto options = CFDictionaryCreate(nullptr,keys,values,1,nullptr,nullptr);
                if (auto image=CGImageSourceCreateImageAtIndex(source,0,options)) {
                    if (CGImageSourceGetStatusAtIndex(source,0)==kCGImageStatusComplete)
                        info["valid"]=true;
                    info["color_depth"]=CGImageGetBitsPerPixel(image);
                    CGImageRelease(image);
                }
                CFRelease(options);
            }
        }
        CFRelease(properties);
    }
    CFRelease(source);
    return info;
}

struct Job {
    string action, format;
    J request;
    J result = {{"fields",J::object()},{"artwork",J::array()}};
    bool writing() const { return action=="write"; }

    template<typename Fields>
    void properties(const Fields &fields) {
        for (const auto &[key,values] : fields) {
            for (const auto &value : values)
                result["fields"][key.to8Bit(true)].push_back(value.to8Bit(true));
        }
    }

    void picture(const T::ByteVector &data, int kind=-1, string description={}, string mime={}) {
        auto &art = result["artwork"];
        const bool validate=action=="picture" && request.at("index")==art.size();
        auto info = pictureInfo(bytes(data),validate);
        if (kind>=0) {
            if (size_t(kind)<roles.size()) info["type"]=roles[kind];
            else info["role_id"]=kind;
            info["description"]=description;
        }
        if (!mime.empty()) {
            if (!info.contains("mime_type")) info["mime_type"]=mime;
            else if (info["mime_type"]!=mime) info["stored_mime_type"]=mime;
        }
        if (validate) result["validated"]=info;
        if (action=="extract" && request.at("index")==art.size()) {
            if (!info.contains("width") || mime=="-->" || data.size()>pictureLimit) throw 1;
            writeAll(4,bytes(data));
            result["exported"]=true;
        }
        art.push_back(std::move(info));
    }

    T::ByteVector load(const J &item) const {
        auto length = item.at("size_bytes").get<size_t>();
        if (length>pictureLimit) throw 1;
        auto data = readAt(5,item.value("offset",int64_t(0)),length);
        if (sha256(data)!=str(item,"sha256")) throw 1;
        return {data.data(),static_cast<unsigned int>(data.size())};
    }

    template<class P>
    void configure(P *p, const J &item) const {
        auto role = str(item,"type","front_cover");
        auto it = std::find(roles.begin(),roles.end(),role);
        if (it==roles.end()) throw 1;
        p->setType(static_cast<typename P::Type>(it-roles.begin()));
        p->setMimeType(encoded(str(item,"mime_type")));
        p->setDescription(encoded(str(item,"description")));
    }

    void mp3(T::FileStream &stream) {
        T::MPEG::File file(&stream,false);
        if (!file.isValid()) throw 1;
        auto *tag = file.ID3v2Tag(true);
        auto version = file.hasID3v2Tag() ? tag->header()->majorVersion() : 4;
        result["version"]=version;
        result["id3v1"]=file.hasID3v1Tag();
        result["ape"]=file.hasAPETag();
        if (version<3 || version>4 || tag->extendedHeader() || tag->header()->unsynchronisation() ||
            tag->header()->experimentalIndicator() || tag->header()->footerPresent()) result["restricted"]=true;
        properties(tag->properties());
        vector<APIC *> images;
        vector<Comment *> comments;
        for (auto *frame : tag->frameList()) {
            if (auto *p=dynamic_cast<APIC *>(frame)) {
                images.push_back(p);
                picture(p->picture(),p->type(),p->description().to8Bit(true),p->mimeType().to8Bit(true));
            } else if (auto *c=dynamic_cast<Comment *>(frame)) {
                comments.push_back(c);
                result["comments"].push_back({{"description",c->description().to8Bit(true)},
                    {"language",string(bytes(c->language()))},{"value",c->text().to8Bit(true)}});
            } else {
                string id(bytes(frame->frameID()));
                result["frames"].push_back({{"id",id},{"sha256",sha256(bytes(frame->render()))}});
            }
        }
        if (!writing()) return;
        if (result.value("restricted",false)) throw 1;
        auto encoding = version==3 ? T::String::UTF16 : T::String::UTF8;
        auto &fields=request.at("fields");
        for (auto &spec : musicFields) if (fields.contains(spec.key)) {
            auto &values=fields.at(spec.key);
            if (spec.key=="COMMENT") {
                size_t index=0, original=0;
                auto removed=request.value("remove_comment",string::npos);
                for (auto *c : comments) {
                    if (original++==removed || index>=values.size()) {
                        tag->removeFrame(c);
                        continue;
                    }
                    if (c->text().to8Bit(true)!=values[index].get<string>()) {
                        c->setTextEncoding(encoding);
                        c->setText(encoded(values[index].get<string>()));
                    }
                    ++index;
                }
                while (index<values.size()) {
                    auto *c=new Comment(encoding);
                    c->setLanguage("eng");
                    c->setText(encoded(values[index++].get<string>()));
                    tag->addFrame(c);
                }
            } else {
                T::ByteVector id(spec.frame.c_str());
                if (tag->frameList(id).size()>1) throw 1;
                tag->removeFrames(id);
                if (!values.empty()) {
                    auto *frame=new Frame(id,encoding);
                    frame->setText(strings(values));
                    tag->addFrame(frame);
                }
            }
        }
        if (request.contains("pictures")) {
            for (auto *p : images) tag->removeFrame(p,false);
            for (const J &item : request.at("pictures")) {
                if (item.contains("keep")) {
                    auto &p=images.at(item.at("keep").get<size_t>());
                    if (!p) throw 1;
                    tag->addFrame(std::exchange(p,nullptr));
                } else {
                    auto p=std::make_unique<APIC>();
                    p->setTextEncoding(encoding);
                    configure(p.get(),item);
                    p->setPicture(load(item));
                    tag->addFrame(p.release());
                }
            }
            for (auto *p : images) delete p;
        }
        if (!file.save(T::MPEG::File::ID3v2,T::File::StripNone,
                       version==3?T::ID3v2::v3:T::ID3v2::v4,T::File::DoNotDuplicate)) throw 1;
    }

    void vorbis(T::Ogg::XiphComment *tags) {
        if (!tags) return;
        properties(tags->fieldListMap());
        for (auto *p : tags->pictureList())
            picture(p->data(),p->type(),p->description().to8Bit(true),p->mimeType().to8Bit(true));
    }

    void flac(T::FileStream &stream) {
        T::FLAC::File file(&stream,false);
        if (!file.isValid()) throw 1;
        auto *tag=file.xiphComment(true);
        vorbis(tag);
        if (!tag->pictureList().isEmpty() || file.hasID3v1Tag() || file.hasID3v2Tag())
            result["restricted"]=true;
        vector<Picture *> images;
        for (auto *p : file.pictureList()) {
            images.push_back(p);
            picture(p->data(),p->type(),p->description().to8Bit(true),p->mimeType().to8Bit(true));
        }
        if (!writing()) return;
        if (result.value("restricted",false)) throw 1;
        for (auto &[key,values] : request.at("fields").items()) {
            auto k=encoded(key);
            tag->removeFields(k);
            for (auto &s : strings(values)) tag->addField(k,s,false);
        }
        if (request.contains("pictures")) {
            for (auto *p : images) file.removePicture(p,false);
            for (const J &item : request.at("pictures")) {
                if (item.contains("keep")) {
                    auto &p=images.at(item.at("keep").get<size_t>());
                    if (!p) throw 1;
                    file.addPicture(std::exchange(p,nullptr));
                } else {
                    auto p=std::make_unique<Picture>();
                    configure(p.get(),item);
                    p->setData(load(item));
                    p->setWidth(item.at("width"));
                    p->setHeight(item.at("height"));
                    p->setColorDepth(item.value("color_depth",0));
                    file.addPicture(p.release());
                }
            }
            for (auto *p : images) delete p;
        }
        if (!file.save()) throw 1;
    }

    void mp4(T::FileStream &stream) {
        T::MP4::File file(&stream,false);
        if (!file.isValid() || !file.tag()) throw 1;
        auto *tag=file.tag();
        properties(tag->properties());
        T::MP4::CoverArtList covers;
        if (tag->contains("covr")) covers=tag->item("covr").toCoverArtList();
        for (const auto &c : covers) picture(c.data());
        for (const auto &spec : musicFields) {
            T::String key(spec.atom,T::String::Latin1);
            if (tag->contains(key) && (spec.atom=="trkn" || spec.atom=="disk")) {
                auto pair=tag->item(key).toIntPair();
                string s=std::to_string(pair.first);
                if (pair.second) s+="/"+std::to_string(pair.second);
                result["fields"][spec.key]=J::array({s});
            }
            if (!writing() || !request.at("fields").contains(spec.key)) continue;
            auto &values=request.at("fields").at(spec.key);
            if (values.empty()) tag->removeItem(key);
            else if (spec.atom=="trkn" || spec.atom=="disk") {
                auto s=values.at(0).get<string>();
                auto slash=s.find('/');
                auto n=integer<int>(s.substr(0,slash)).value();
                auto total=slash==string::npos ? 0 : integer<int>(s.substr(slash+1)).value();
                tag->setItem(key,T::MP4::Item(n,total));
            } else tag->setItem(key,T::MP4::Item(strings(values)));
        }
        if (!writing()) return;
        if (request.contains("pictures")) {
            T::MP4::CoverArtList updated;
            for (auto &item : request.at("pictures")) {
                if (item.contains("keep")) {
                    auto i=item.at("keep").get<unsigned>();
                    if (i>=covers.size()) throw 1;
                    updated.append(covers[i]);
                } else updated.append(Cover(item.at("mime_type")=="image/png"?Cover::PNG:Cover::JPEG,load(item)));
            }
            if (updated.isEmpty()) tag->removeItem("covr");
            else tag->setItem("covr",T::MP4::Item(updated));
        }
        if (!file.save()) throw 1;
    }

    J run() {
        if (action=="picture" && format=="resource") {
            struct stat st{};
            if (fstat(3,&st) || st.st_size<1 || st.st_size>off_t(pictureLimit)) throw 1;
            return pictureInfo(readAt(3,0,st.st_size),true);
        }
        if (action!="read") {
            string body((std::istreambuf_iterator<char>(std::cin)),{});
            request=parse(body);
        }
        int fd=writing()?4:3;
        if (lseek(fd,0,SEEK_SET)<0) throw 1;
        T::FileStream stream(fd,!writing());
        if (!stream.isOpen()) throw 1;
        if (format=="MP3") mp3(stream);
        else if (format=="FLAC") flac(stream);
        else if (format=="OPUS") {
            T::Ogg::Opus::File file(&stream,false);
            if (!file.isValid() || writing()) throw 1;
            vorbis(file.tag());
        } else if (format=="OGG") {
            // The first packet starts after the Ogg page's lacing table.
            // A matching string in a comment is not a codec identifier.
            auto header=stream.readBlock(27+255+8);
            stream.seek(0);
            auto page=bytes(header);
            if (writing() || !page.starts_with("OggS") || page.size()<28 || !page[26]) throw 1;
            size_t start=27+uint8_t(page[26]);
            if (start>=page.size()) throw 1;
            auto packet=page.substr(start);
            if (packet.starts_with("\x7f" "FLAC") || packet.starts_with("fLaC")) {
                T::Ogg::FLAC::File file(&stream,false);
                if (!file.isValid()) throw 1;
                vorbis(file.tag());
            } else if (packet.starts_with("\x01vorbis")) {
                T::Ogg::Vorbis::File file(&stream,false);
                if (!file.isValid()) throw 1;
                vorbis(file.tag());
            } else throw 1;
        } else if (format=="M4A" || format=="MP4") mp4(stream);
        else throw 1;
        if (action=="extract" && !result.contains("exported")) throw 1;
        if (action=="picture") return result.at("validated");
        return action=="read" ? result : J{{"ok",true}};
    }
};
}

int main(int argc, char **argv) {
    @autoreleasepool {
        try {
            if (argc!=3) return 1;
            Job job{argv[1],argv[2],nullptr};
            mm::writeAll(1,job.run().dump());
            return 0;
        } catch (...) { return 1; }
    }
}
