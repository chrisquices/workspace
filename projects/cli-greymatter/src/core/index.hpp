#pragma once
#include "pose.hpp"
#include <sqlite3.h>

namespace gm {
struct Embedding {
    Space space;
    string kind;
    vector<__fp16> values;
};

struct Data {
    vector<Embedding> embeddings;
    Pose pose;
    void add(Space space, string_view source, Floats features);
};

struct MissingIds : Invalid {
    vector<string> ids;
    explicit MissingIds(vector<string> missing)
        : Invalid("Unknown file IDs."), ids(std::move(missing)) {}
};

class Index {
    std::unique_ptr<sqlite3, decltype(&sqlite3_close)> db{nullptr,sqlite3_close};
    string path;
    string selection(const string& ids);
public:
    enum class Mode { Read, Update, Create };
    Index(const string& path,Mode mode);
    void upsert(const string& id,const Data& data);
    void erase(const string& id);
    void read();
    void list();
    void search(const string& ids,Network& network,const string& phrase,
                bool visual,bool text,bool sound,double threshold);
    void sort(const string& ids,bool descending);
};
}
