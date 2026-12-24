#include "apple.hpp"
#include <unordered_map>
#include <sstream>

namespace gm {
namespace {
NSRegularExpression* regex(NSString* pattern) {
    auto re = [NSRegularExpression regularExpressionWithPattern:pattern options:0 error:nil];
    if (!re) throw std::runtime_error("Invalid tokenizer expression");
    return re;
}

// PE uses CLIP word endings. CLAP uses RoBERTa's space-sensitive byte merges.
struct BytePairs {
    Resource table;
    const uint16_t* codes;
    std::unordered_map<uint32_t, std::pair<size_t,uint16_t>> merges;
    NSRegularExpression* re;
    explicit BytePairs(bool visual) : table(visual ? "pebpe" : "audiobpe"),
        codes(reinterpret_cast<const uint16_t*>(table.bytes.data())) {
        if (table.bytes.size()<1024 || (table.bytes.size()-1024)%6)
            throw std::runtime_error("Invalid merge table");
        for (size_t i=512; i<table.bytes.size()/2; i+=3)
            merges[(uint32_t(codes[i])<<16)|codes[i+1]]={i,codes[i+2]};
        re = regex(visual ? @"'s|'t|'re|'ve|'m|'ll|'d|[\\p{L}]+|[\\p{N}]|[^\\s\\p{L}\\p{N}]+"
                          : @"'s|'t|'re|'ve|'m|'ll|'d| ?\\p{L}+| ?\\p{N}+| ?[^\\s\\p{L}\\p{N}]+|\\s+(?!\\S)|\\s+");
    }
    void append(Tokens& result, const string& word) const {
        if (word.size()>2048) throw Invalid("Query word too long");
        vector<uint16_t> v;
        for (size_t i=0; i<word.size(); ++i)
            v.push_back(codes[2*uint8_t(word[i])+(i+1==word.size())]);
        while(v.size()>1) {
            auto pair = [&](size_t i){return (uint32_t(v[i])<<16)|v[i+1];};
            auto best = merges.end();
            for (size_t i=0; i+1<v.size(); ++i) {
                auto it = merges.find(pair(i));
                if(it!=merges.end() && (best==merges.end() || it->second.first < best->second.first)) best=it;
            }
            if(best==merges.end()) break;
            size_t n=0;
            for(size_t i=0; i<v.size();) {
                if(i+1<v.size() && pair(i)==best->first) {
                    v[n++]=best->second.second;
                    i+=2;
                } else v[n++]=v[i++];
            }
            v.resize(n);
        }
        result.insert(result.end(),v.begin(),v.end());
    }
};

const BytePairs& bytePairs(bool visual) {
    if(visual) { static BytePairs pe(true); return pe; }
    static BytePairs clap(false);
    return clap;
}

struct Vocabulary {
    std::unordered_map<string,int64_t> ids;
    NSRegularExpression* words = regex(@"[\\p{P}\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e]|[^\\s\\p{P}\\p{C}\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e]+");
    Vocabulary() {
        Resource r("wordpiece");
        std::istringstream file(string(reinterpret_cast<const char*>(r.bytes.data()),r.bytes.size()));
        string line;
        int64_t id=0;
        while (std::getline(file,line)) ids.emplace(line,id++);
        if (id!=30522) throw std::runtime_error("Invalid WordPiece vocabulary");
    }
    Tokens prefix(bool passage) const {
        return {ids.at("[CLS]"),ids.at(passage?"passage":"query"),ids.at(":")};
    }
    Tokens split(NSString* raw) const {
        auto s = utf8([raw.lowercaseString stringByFoldingWithOptions:NSDiacriticInsensitiveSearch locale:nil]);
        Tokens out;
        if (s.size()>400) return {100};
        for(size_t i=0; i<s.size();) {
            size_t end=s.size();
            for(; end>i; --end) {
                if(end<s.size() && (s[end]&0xc0)==0x80) continue;
                auto it=ids.find((i?"##":"")+s.substr(i,end-i));
                if(it!=ids.end()) {
                    out.push_back(it->second);
                    break;
                }
            }
            if(end==i) return {100};
            i=end;
        }
        return out;
    }
};

const Vocabulary& vocab() { static Vocabulary v; return v; }
}

Tokens tokenize(string_view text, Space space, bool passage) {
    @autoreleasepool {
        NSString* s=trim(ns(text));
        if(!s.length) throw Invalid("Empty query");
        if(space==Space::Text) {
            auto& v=vocab();
            auto tokens=v.prefix(passage);
            for (NSTextCheckingResult* m in [v.words matchesInString:s options:0 range:NSMakeRange(0,s.length)]) {
                auto unit=v.split([s substringWithRange:m.range]);
                tokens.insert(tokens.end(),unit.begin(),unit.end());
            }
            tokens.push_back(102);
            return tokens;
        }
        bool visual=space==Space::Visual;
        const auto& bpe=bytePairs(visual);
        if(visual) {
            s=s.precomposedStringWithCanonicalMapping.lowercaseString;
            s=[s stringByReplacingOccurrencesOfString:@"’" withString:@"'"];
            s=[s stringByReplacingOccurrencesOfString:@"&amp;" withString:@"&"];
        }
        Tokens tokens{visual?49406:0};
        for (NSTextCheckingResult* match in [bpe.re matchesInString:s options:0 range:NSMakeRange(0,s.length)])
            bpe.append(tokens,utf8([s substringWithRange:match.range]));
        tokens.push_back(visual?49407:2);
        return tokens;
    }
}

// E5 passages retain the caller's original text. Prefer sentence boundaries
// and overlap at word boundaries, leaving room for the prefix and separator.
vector<Part> chunks(string_view text) {
    @autoreleasepool {
        auto& v=vocab();
        NSString* s=ns(text);
        NSArray<NSTextCheckingResult*>* matches=[v.words matchesInString:s options:0 range:NSMakeRange(0,s.length)];
        vector<Part> parts;
        const size_t count=matches.count;
        size_t first=0;
        while(first<count) @autoreleasepool {
            size_t cursor=first, boundary=0, cut=0;
            auto ids=v.prefix(true);
            vector<size_t> positions;
            for (; cursor<count; ++cursor) {
                NSString* word=[s substringWithRange:matches[cursor].range];
                auto pieces=v.split(word);
                if(ids.size()+pieces.size()>480) break;
                positions.push_back(ids.size());
                ids.insert(ids.end(),pieces.begin(),pieces.end());
                if(ids.size()>300 && word.length==1 && [@".!?" containsString:word]) {
                    boundary=cursor+1;
                    cut=ids.size();
                }
            }
            if(cursor<count && cut) {cursor=boundary; ids.resize(cut);}
            if(cursor==first) throw std::runtime_error("Cannot split passage");
            auto start=matches[first].range.location;
            auto end=NSMaxRange(matches[cursor-1].range);
            ids.push_back(102);
            parts.push_back({utf8([s substringWithRange:NSMakeRange(start,end-start)]),std::move(ids)});
            if(cursor==count) break;
            size_t next=cursor;
            while(next>first+1 && parts.back().ids.size()-positions[next-first-1]<=41) --next;
            first=next;
        }
        return parts;
    }
}
}
