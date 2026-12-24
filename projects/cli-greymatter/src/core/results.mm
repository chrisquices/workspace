#include "apple.hpp"
#include <cerrno>
#include <unistd.h>
#include <cmath>

namespace gm {
static void writeResponse(Json result, Json error) {
    Json body{{"result", std::move(result)}, {"error", std::move(error)}};
    auto line = body.dump(-1, ' ', false, Json::error_handler_t::replace) + '\n';
    string_view bytes(line);
    const int destination = STDOUT_FILENO;
    while (!bytes.empty()) {
        auto n = write(destination, bytes.data(), bytes.size());
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) throw OutputError("Could not write to stdout");
        bytes.remove_prefix(n);
    }
}

void emit(Json record) {
    writeResponse(std::move(record), nullptr);
}

void emitError(Json error) {
    writeResponse(nullptr, std::move(error));
}

void embed(Json& result, Space space, Floats vector) {
    static const char* kinds[]={"visual","text","sound"};
    static const char* models[]={"PE-Core-L14-336","e5-base-v2","clap-htsat-unfused"};
    static const char* spaces[]={"pe-l14-336-40c36ae8-rgb1","e5-base-v2-f52bf8ec-mean1","clap-unfused-c28f2883-slaney1"};
    double norm=0;
    for(float x:vector) norm+=double(x)*x;
    if(!std::isfinite(norm) || norm<=0) throw std::runtime_error("Invalid encoder result");
    float scale=float(1/std::sqrt(norm));
    std::vector<__fp16> values(vector.size());
    for(size_t i=0; i<vector.size(); ++i) values[i]=vector[i]*scale;
    @autoreleasepool {
        NSData* bytes=[NSData dataWithBytes:values.data() length:values.size()*2];
        result["kind"]=kinds[int(space)];
        result["model"]=models[int(space)];
        result["space"]=spaces[int(space)];
        result["dimensions"]=values.size();
        result["encoding"]="float16-le-base64";
        result["embedding"]=utf8([bytes base64EncodedStringWithOptions:0]);
    }
}

void query(const Options& options, const string& phrase) {
    if (phrase.size()>16384) throw Invalid("Query exceeds 16 KiB");
    Network net;
    vector<Json> answers;
    for (auto space: {Space::Visual,Space::Text,Space::Sound}) {
        auto name=space==Space::Visual?"visual":space==Space::Text?"text":"sound";
        if(options.only!="all" && options.only!=name) continue;
        auto ids=tokenize(phrase,space);
        Json row={{"type","query"},{"tokens",ids.size()}};
        embed(row,space,net.words(space,std::move(ids)));
        answers.push_back(std::move(row));
    }
    // A failed query never leaves the caller with a partial set of spaces.
    for(auto& r:answers) emit(std::move(r));
}
}
