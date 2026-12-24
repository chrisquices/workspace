#pragma once
#include "music.hpp"

namespace mm {
struct Permission {
    string type, reason;
    vector<string> ops;
    bool has(const string &op) const {return std::find(ops.begin(),ops.end(),op)!=ops.end();}
};
Permission allowed(const Model &model,const string &field,const J *value);
bool audioWriter(const string &format);
bool indexedResource(const Path &path);
void checkOutputExtension(const string &output, const string &format, const string &source = {});
bool writableInPlace(const Input &file);
struct Plan {
    J expected;
    J changed=J::array(), excluded=J::array();
    J exif=J::object(), appends=J::array(), audio={{"fields",J::object()}};
    map<size_t,J> png;
    optional<J> jpegComments;
    map<string,J> recipeChanges;
    set<string> affected;
    string assigned;
    Fd resources;
    vector<std::unique_ptr<Input>> inputs;
    explicit Plan(const Model &m):expected(m.data){}
    const Input &hold(const string &path);
    void check() const;
};

class Output {
    string parent, name, temp;
    Fd dir,stageDir;
    struct stat parentStat{};
    bool replacing;
    void checkParent() const;
public:
    Fd fd;
    string path;
    Output(const string &out,bool replace);
    ~Output();
    void create(off_t size);
    string publish(const Input &original,const Plan *plan);
};
Fd scratchFile();
void checkWriteLayout(const Input &file,Model &model);
string payloadDigest(const Input &file,const Evidence &e,const Plan &plan);
void checkRetained(const Evidence &before,const Evidence &after,const Model &expectedBefore,
                   const Model &actual,const Plan &plan);
void rewriteComments(int src,int dst,const J &values);
void extractResource(Runtime &runtime,const Input &file,const Model &model,
                     const string &field,const J &descriptor,int output);
}
