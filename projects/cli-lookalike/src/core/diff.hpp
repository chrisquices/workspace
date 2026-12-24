#pragma once
#include "look.hpp"
#include <mutex>

namespace look {
// Fractions of each oriented image, measured from its top left.
struct Region {
    double x, y, width, height;
};
struct Image {
    int width = 0, height = 0, originalWidth = 0, originalHeight = 0, depth = 0;
    Bytes rgba;
    string format, profile;
    Json metadata = Json::object();
    double brightness = 0, contrast = 0, saturation = 0, sharpness = 0, transparency = 0;
};
Image diffImage(const fs::path &path);
void measure(Image &image);
vector<pair<Region, Region>> changes(const Image &a, const Image &b);
size_t nameLength(const string &name);

struct Track {
    struct Point {
        int64_t ms;
        Bytes value;
    };
    int64_t step, duration = 0;
    vector<Point> points;
    explicit Track(int64_t interval) : step(interval) {}
    void add(int64_t ms, Bytes value);
};
struct MediaDetails {
    int width = 0, height = 0, rate = 0, channels = 0;
    string videoCodec, audioCodec, format;
    Json metadata = Json::object();
    Track video{200}, audio{100};
    Vec pending;
    int64_t samples = 0;
    void addVideo(int64_t ms, const Bytes &rgb);
    void addAudio(span<const float> mono, bool flush = false);
};

struct Review {
    void describe(Json &pair, const Record &left, const Record &right);
    void assignRegions(Json &pair);

  private:
    // Shared only for the duration of one group. Active jobs retain their images
    // across eviction. All public IDs are assigned in input order after processing.
    mutex lock;
    map<string, shared_ptr<const Image>> images;
    size_t imageBytes = 0;
    shared_ptr<const Image> image(const Record &record);
    map<string, map<size_t, Region>> locations;
    size_t nextID = 1;
};
} // namespace look
