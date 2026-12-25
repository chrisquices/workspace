#pragma once
#include <nlohmann/json.hpp>
#include <bit>
#include <functional>
#include <cstring>
#include <algorithm>
#include <array>
#include <deque>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <memory>
#include <span>
#include <stdexcept>
#include <string>
#include <vector>
#include <map>
#include <set>
#include <numeric>
#include <unordered_map>
#include <unordered_set>
#include <cstdint>
#include <atomic>
#include <thread>
#include <blake3.h>

namespace look {
using namespace std;
namespace fs = filesystem;
using Json = nlohmann::json;
using Bytes = vector<uint8_t>;
using Vec = vector<float>;
constexpr size_t side = 224, area = side * side;
constexpr auto binarySpace = "blake3-256", imageSpace = "copynce-vits-224-829fdf4a-rgb1",
               soundSpace = "laion-audio-2fb85d11-16k1", textSpace = "byte8-minhash128-r1";
struct Resource {
    span<const uint8_t> bytes;
    explicit Resource(string_view);
    Resource(const Resource &) = delete;
    ~Resource();
};
struct Digest {
    blake3_hasher h;
    Digest() { blake3_hasher_init(&h); }
    void add(const void *p, size_t n) { blake3_hasher_update(&h, p, n); }
    string finish() const;
};
string b64(const void *, size_t);
Bytes unbase(const string &);
string fileHash(const fs::path &);
unsigned workers(unsigned requested, size_t count);
// Give each worker its own engine. Stop scheduling work after an exception
// and propagate it only after all other workers have joined.
template <class F> void parallelFor(size_t size, unsigned count, F body) {
    if (count < 2 || size < 2) {
        for (size_t i = 0; i < size; ++i)
            body(i, 0);
        return;
    }
    atomic<size_t> next{0};
    vector<exception_ptr> errors(count);
    vector<jthread> threads;
    for (unsigned n = 0; n < min<size_t>(count, size); ++n) {
        threads.emplace_back([&, n] {
            try {
                for (size_t i; (i = next++) < size;)
                    body(i, n);
            } catch (...) {
                errors[n] = current_exception();
                next = size;
            }
        });
    }
    threads.clear();
    for (auto &error : errors)
        if (error)
            rethrow_exception(error);
}
void emit(const Json &result);
void emitError(const Json &error);
struct Network;
struct Engine {
    map<string, unique_ptr<Network>, less<>> networks;
    bool warm;
    explicit Engine(bool warm);
    ~Engine();
    void release();
    Vec run(string_view, span<const float>);
};
struct Sample {
    int64_t ms = 0;
    Vec v;
};
struct MediaDetails;
struct Record {
    string id, hash, kind = "binary", decoded, audioHash, source, warning;
    uint64_t size = 0;
    int64_t duration = 0;
    vector<Sample> frames, audio;
    vector<uint64_t> sketch;
    vector<pair<uint64_t, uint32_t>> terms;
    vector<int8_t> wave;
    Bytes thumbnail;
    unique_ptr<MediaDetails> details;
    Record();
    ~Record();
    Record(Record &&) noexcept;
    Record &operator=(Record &&) noexcept;
    Json json() const;
    static Record parse(const Json &);
};
struct Job {
    string id;
    fs::path path;
};
Vec pixels(const uint8_t *, int stride, int count = area);
Vec picture(const fs::path &, Record *record = nullptr);
bool media(Record &, Engine &, bool);
bool document(Record &);
Record extract(const Job &, Engine &, bool);
Json compare(const Record &, const Record &, Engine &);
using Emit = function<void(const Json &)>;
void search(const vector<Record> &, const vector<Record> *, double, unsigned, deque<Engine> &, Emit);
} // namespace look
