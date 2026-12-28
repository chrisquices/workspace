#include "commands.hpp"
#include <onnxruntime_cxx_api.h>
#include <mlx/mlx.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <fstream>
#include <numeric>
#include <sstream>
#include <unordered_map>

namespace hearsay {
namespace {
constexpr size_t width = 768;
using Embedding = std::array<float,width>;
using Tokens = vector<int64_t>;

class WordPiece {
    std::unordered_map<string,int64_t> vocab;
public:
    explicit WordPiece(Bytes data) {
        std::istringstream s(string(reinterpret_cast<const char*>(data.data()),data.size()));
        string piece;
        for (int id=0;std::getline(s,piece);++id) {
            if (piece.ends_with('\r')) piece.pop_back();
            vocab.emplace(piece,id);
        }
        if (vocab.at("[CLS]")!=101 || vocab.at("[SEP]")!=102 || vocab.at("[UNK]")!=100)
            throw std::runtime_error("Unexpected command tokenizer");
    }

    // Both pinned models use the same uncased vocabulary. Command normalization
    // already reduces the input to lower-case English words and digits.
    Tokens encode(const string& text) const {
        Tokens result{101};
        std::istringstream words(text);
        for (string word; words>>word;) {
            size_t offset=result.size();
            for (size_t start=0;start<word.size();) {
                bool found=false;
                if (word.size()<=100) for (size_t end=word.size();end>start;--end) {
                    auto it=vocab.find((start ? "##" : "")+word.substr(start,end-start));
                    if (it==vocab.end()) continue;
                    result.push_back(it->second);
                    start=end;
                    found=true;
                    break;
                }
                if (!found) { result.resize(offset); result.push_back(100); break; }
            }
        }
        result.push_back(102);
        return result;
    }
};

// BGE-base-en-v1.5. Using the existing MLX/Metal runtime keeps the weight
// matrices in their original FP16 mapping instead of expanding them on CPU.
namespace mx = mlx::core;
class Encoder {
    std::unordered_map<string,mx::array> tensors;

    mx::array linear(const mx::array& x, const string& path) const {
        return mx::matmul(x,mx::transpose(tensors.at(path+".weight"))) + tensors.at(path+".bias");
    }
    mx::array norm(const mx::array& x, const string& path) const {
        return mx::fast::layer_norm(x,tensors.at(path+".LayerNorm.weight"),tensors.at(path+".LayerNorm.bias"),1e-12f);
    }
public:
    explicit Encoder(Bytes data) {
        if (data.size()<16384) throw std::runtime_error("Truncated command encoder");
        auto header=reinterpret_cast<const char*>(data.data());
        auto index=Json::parse(header,header+strnlen(header,16384));
        for (const auto& [key,record]:index.items()) {
            auto offset=record[0].get<size_t>();
            auto dims=record[1].get<vector<int>>();
            mx::Shape shape;
            size_t bytes=2;
            for (int d:dims) {
                if (d<=0 || bytes>data.size()/d) throw std::runtime_error("Invalid command tensor");
                bytes*=d;
                shape.push_back(d);
            }
            if (offset%16384 || offset>data.size()-bytes) throw std::runtime_error("Invalid command weight offset");
            tensors.try_emplace(key,(void*)(data.data()+offset),shape,mx::float16,[](void*){});
        }
    }
    Embedding embed(const Tokens& tokens) const {
        int n=int(tokens.size());
        vector<int> ids(tokens.begin(),tokens.end());
        auto x=mx::take(tensors.at("embeddings.word_embeddings.weight"),mx::array(ids.data(),{n}),0);
        x=x+mx::slice(tensors.at("embeddings.position_embeddings.weight"),{0,0},{n,768});
        x=x+mx::slice(tensors.at("embeddings.token_type_embeddings.weight"),{0,0},{1,768});
        x=norm(x,"embeddings");
        for (int i=0;i<12;++i) {
            auto path="encoder.layer."+std::to_string(i);
            auto project=[&](const string& name) {
                auto y=linear(x,path+".attention.self."+name);
                return mx::transpose(mx::reshape(y,{1,n,12,64}),{0,2,1,3});
            };
            auto h=mx::fast::scaled_dot_product_attention(project("query"),project("key"),project("value"),.125f);
            h=mx::reshape(mx::transpose(h,{0,2,1,3}),{n,768});
            x=norm(x+linear(h,path+".attention.output.dense"),path+".attention.output");
            h=linear(x,path+".intermediate.dense");
            h=(h*.5f)*(1.f+mx::erf(h*.70710678118f));
            x=norm(x+linear(h,path+".output.dense"),path+".output");
        }
        auto cls=mx::astype(mx::slice(x,{0,0},{1,768}),mx::float32);
        auto normalized=cls/mx::sqrt(mx::sum(mx::square(cls)));
        mx::eval(normalized);
        Embedding result;
        std::copy_n(normalized.data<float>(),width,result.begin());
        if (!std::isfinite(result.front())) throw std::runtime_error("Invalid command embedding");
        return result;
    }
};

class Reranker {
    Ort::Session session{nullptr};
    Ort::MemoryInfo cpu=Ort::MemoryInfo::CreateCpu(OrtArenaAllocator,OrtMemTypeDefault);
    vector<string> names;
    string output;
public:
    explicit Reranker(Bytes bytes) {
        static Ort::Env env(ORT_LOGGING_LEVEL_ERROR,"hearsay.commands");
        Ort::SessionOptions options;
        options.SetIntraOpNumThreads(3);
        options.SetInterOpNumThreads(1);
        options.AddConfigEntry("session.intra_op.allow_spinning","0");
        options.DisableCpuMemArena();
        session=Ort::Session(env,bytes.data(),bytes.size(),options);
        Ort::AllocatorWithDefaultOptions allocator;
        for (size_t i=0;i<session.GetInputCount();++i) {
            names.emplace_back(session.GetInputNameAllocated(i,allocator).get());
            const auto& key=names.back();
            if (key!="input_ids" && key!="token_type_ids" && key!="attention_mask")
                throw std::runtime_error("Unexpected command model input "+key);
        }
        output=session.GetOutputNameAllocated(0,allocator).get();
    }
    float run(const Tokens& ids, size_t split) {
        if (ids.size()>512) throw std::runtime_error("Command tokens exceed the model context.");
        int64_t shape[]{1,int64_t(ids.size())};
        Tokens mask(ids.size(),1), types(ids.size());
        if (split) std::fill(types.begin()+split,types.end(),1);
        vector<const char*> keys;
        vector<Ort::Value> inputs;
        for (const auto& name:names) {
            keys.push_back(name.c_str());
            auto& data=name=="input_ids" ? ids : name=="token_type_ids" ? types : mask;
            inputs.emplace_back(Ort::Value::CreateTensor<int64_t>(cpu,const_cast<int64_t*>(data.data()),
                                                                 data.size(),shape,2));
        }
        const char *out=output.c_str();
        auto outputs=session.Run(Ort::RunOptions{nullptr},keys.data(),inputs.data(),keys.size(),&out,1);
        auto& value=outputs[0];
        auto info=value.GetTensorTypeAndShapeInfo();
        if (info.GetElementCount()!=1 || info.GetElementType()!=ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT)
            throw std::runtime_error("Unexpected reranker output");
        return value.GetTensorData<float>()[0];
    }
};

} // namespace

void Semantic::buildIndex(Bytes bge, Bytes vocab, const string& destination) {
    Encoder encoder(bge);
    WordPiece tokenizer(vocab);
    std::ofstream out(destination,std::ios::binary);
    out.exceptions(std::ios::failbit | std::ios::badbit);
    for (const auto& def:definitions()) {
        if (def.phrases.empty()) throw std::runtime_error("No examples for "+def.action.id);
        for (const auto& example:def.phrases) {
            auto embedding=encoder.embed(tokenizer.encode(normalize(example)));
            out.write(reinterpret_cast<const char*>(embedding.data()),sizeof(embedding));
        }
    }
}

class Semantic::Impl {
public:
    WordPiece tokenizer;
    Encoder encoder;
    Reranker verifier;
    Bytes index;

    explicit Impl(const Assets& assets) : tokenizer(assets.vocab), encoder(assets.bge),
        verifier(assets.ranker), index(assets.phrases) {
        size_t count=0;
        for (const auto& def:definitions()) count+=def.phrases.size();
        if (count*sizeof(Embedding)!=index.size()) throw std::runtime_error("Invalid phrase index");
        // Compile the Metal kernels and initialize ONNX on the inference queue before ready.
        auto warm=tokenizer.encode(normalize(definitions().front().phrases.front()));
        encoder.embed(warm);
        verify(warm,warm);
    }

    double verify(const Tokens& query, const Tokens& phrase) {
        auto pair=query;
        pair.insert(pair.end(),phrase.begin()+1,phrase.end());
        auto logit=verifier.run(pair,query.size());
        if (!std::isfinite(logit)) throw std::runtime_error("Invalid MiniLM output");
        return 1./(1.+std::exp(-logit));
    }
};

Semantic::Semantic(const Assets& assets):impl(std::make_unique<Impl>(assets)) {}
Semantic::~Semantic()=default;

void Semantic::select(Match& match,const string& query,const vector<size_t>& candidates) {
    if (candidates.empty() || query.empty()) return;
    auto& s=*impl;
    auto start=now();
    auto tokens=s.tokenizer.encode(query);
    if (tokens.size()>256) {
        match.diagnostics["rejected"]="command too long";
        return;
    }
    auto embedding=s.encoder.embed(tokens);
    auto encoded=now();

    // Search the entire index, including bindings unavailable in this app.
    // If a different app owns the nearest intent, don't silently substitute
    // a weaker command (e.g. "restore tab" becoming "previous tab").
    struct Candidate {
        size_t index;
        const string* phrase;
        float cosine;
    };
    const auto& defs=definitions();
    vector<Candidate> matches;
    matches.reserve(defs.size());
    size_t offset=0;
    float nearest=-1;
    for (size_t index=0;index<defs.size();++index) {
        Candidate best{index,nullptr,-2};
        for (const auto& phrase:defs[index].phrases) {
            Embedding v;
            std::memcpy(v.data(),s.index.data()+offset,sizeof(v));
            offset+=sizeof(v);
            auto score=std::inner_product(v.begin(),v.end(),embedding.begin(),0.f);
            if (score>best.cosine) { best.cosine=score; best.phrase=&phrase; }
        }
        nearest=std::max(nearest,best.cosine);
        matches.push_back(best);
    }
    // Bindings are in app, family, global order. Shared names in an app
    // override a generic binding, never competing as different utterances.
    vector<Candidate> top;
    for (size_t i:candidates) {
        const auto& item=matches[i];
        if (top.size()==3 && item.cosine<=top.back().cosine) continue;
        if (std::any_of(top.begin(),top.end(),[&](const auto& other) {
            return *other.phrase==*item.phrase;
        })) continue;
        auto position=std::find_if(top.begin(),top.end(),[&](const auto& other) {
            return other.cosine<item.cosine;
        });
        top.insert(position,item);
        if (top.size()>3) top.pop_back();
    }
    const auto& best=top.front();
    const auto& action=defs[best.index].action;
    const double margin=top.size()>1 ? best.cosine-top[1].cosine : best.cosine;
    auto verifyStart=now();
    auto label=s.tokenizer.encode(normalize(*best.phrase));
    auto relevance=s.verify(tokens,label);
    auto& info=match.diagnostics;
    info["query"]=query;
    info["embedding_ms"]=(encoded-start)*1000;
    info["nearest"]=action.id;
    info["cosine"]=best.cosine;
    info["margin"]=margin;
    info["reranker"]=relevance;
    // MiniLM measures relevance, not an action probability. Require it to
    // corroborate BGE, and check competing interpretations on close calls.
    bool ambiguous=false;
    for (size_t i=0;i<top.size();++i) {
        auto& item=top[i];
        Json row{{"id",definitions()[item.index].action.id},{"phrase",*item.phrase},{"embedding",item.cosine}};
        if (i==0) row["reranker"]=relevance;
        else if (best.cosine-item.cosine<.02f) {
            double alternate=s.verify(tokens,s.tokenizer.encode(normalize(*item.phrase)));
            row["reranker"]=alternate;
            if (alternate>=relevance-.05) ambiguous=true;
        }
        info["candidates"].push_back(std::move(row));
    }
    // MiniLM is a search model. Some short examples (e.g. "click") score
    // below 0.5 against themselves. Use the example's own score as a ceiling
    // for the confirmation threshold when its embedding is very close.
    double minimum=.5;
    if (relevance<minimum && best.cosine>=.98f) minimum=std::min(minimum,s.verify(label,label));
    info["rerank_ms"]=(now()-verifyStart)*1000;
    if (best.cosine<.82f) info["rejected"]="weak embedding";
    else if (nearest>best.cosine+.001f) info["rejected"]="nearest action unavailable here";
    else if (relevance<minimum) info["rejected"]="MiniLM did not confirm";
    else if (ambiguous) info["rejected"]="ambiguous command";
    else {
        match.action=action;
        match.example=*best.phrase;
    }
}
} // namespace hearsay
