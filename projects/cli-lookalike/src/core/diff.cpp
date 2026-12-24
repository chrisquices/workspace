#include "diff.hpp"
#include <opencv2/imgproc.hpp>

namespace look {
Record::Record() = default;
Record::~Record() = default;
Record::Record(Record &&) noexcept = default;
Record &Record::operator=(Record &&) noexcept = default;

// Thin both timelines to a comparable cadence. The comparison table is bounded
// even for a multi-hour input. Times always refer to that file's original clock.
void Track::add(int64_t ms, Bytes value) {
    points.push_back({ms, move(value)});
    if (points.size() >= 2048) {
        for (size_t i = 1; i < 1024; i++)
            points[i] = move(points[2 * i]);
        points.resize(1024);
        step *= 2;
    }
}

void MediaDetails::addVideo(int64_t ms, const Bytes &rgb) {
    Bytes grid(12 * 8 * 3);
    cv::Mat dest(8, 12, CV_8UC3, grid.data());
    cv::resize(cv::Mat(side, side, CV_8UC3, const_cast<uint8_t *>(rgb.data())), dest, dest.size(), 0, 0,
               cv::INTER_AREA);
    video.add(ms, move(grid));
}

void MediaDetails::addAudio(span<const float> mono, bool flush) {
    // 100 ms at 16 kHz. Compare band energies rather than waveform phase.
    constexpr int window = 1600;
    auto frame = [&] {
        int64_t start = (samples - int64_t(pending.size())) / 16;
        if (audio.points.empty() || start >= audio.points.back().ms + audio.step) {
            double energy = inner_product(pending.begin(), pending.end(), pending.begin(), 0.);
            pending.resize(window);
            static const auto hann = [] {
                array<float, window> w;
                for (int i = 0; i < window; i++)
                    w[i] = .5 - .5 * cos(2 * CV_PI * i / (window - 1));
                return w;
            }();
            for (int i = 0; i < window; i++)
                pending[i] *= hann[i];
            cv::Mat fft;
            cv::dft(cv::Mat(window, 1, CV_32F, pending.data()), fft, cv::DFT_COMPLEX_OUTPUT);
            auto bins = fft.ptr<cv::Vec2f>();
            Bytes spectrum;
            auto level = [](double e) {
                return cv::saturate_cast<uint8_t>(max(0., 80. + 10 * log10(1e-10 + e)) * 3);
            };
            spectrum.push_back(level(energy / window));
            for (int i = 0; i < 800; i += 20) {
                double sum = 0;
                for (int j = i; j < i + 20; j++)
                    sum += bins[j].dot(bins[j]);
                spectrum.push_back(level(sum / (window * window)));
            }
            audio.add(start, move(spectrum));
        }
        pending.clear();
    };
    for (float v : mono) {
        ++samples;
        pending.push_back(v);
        if (pending.size() == window)
            frame();
    }
    if (flush) {
        if (!pending.empty())
            frame();
        audio.duration = (samples + 15) / 16;
    }
}

namespace {
using Points = vector<const Track::Point *>;
Points trackAt(const Track &track, int64_t step) {
    Points out;
    for (auto &p : track.points)
        if (out.empty() || p.ms >= out.back()->ms + step)
            out.push_back(&p);
    return out;
}

float distance(const Bytes &a, const Bytes &b, bool sound) {
    unsigned total = 0, peak = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        unsigned d = abs(int(a[i]) - int(b[i]));
        peak = max(peak, d);
        total += d;
    }
    if (sound)
        return max({abs(int(a[0]) - int(b[0])) / 26.f, peak / 59.f, total / (a.size() * 15.f)});
    return max(peak / 51.f, total / (a.size() * 10.f));
}

void addTimestamps(Json &spans, const Track &left, const Track &right, bool sound) {
    const auto step = max(left.step, right.step);
    auto a = trackAt(left, step), b = trackAt(right, step);
    size_t n = a.size(), m = b.size();
    if (!n && !m)
        return;
    // Global sequence alignment allows an insertion or cut without falsely
    // marking the entire remainder. Store one direction per cell for backtracking.
    enum Move : uint8_t { same, substitute, remove, insert };
    vector<Move> moves((n + 1) * (m + 1));
    vector<float> prev(m + 1), row(m + 1);
    for (size_t j = 1; j <= m; j++) {
        prev[j] = float(j);
        moves[j] = insert;
    }
    for (size_t i = 1; i <= n; i++) {
        row[0] = float(i);
        moves[i * (m + 1)] = remove;
        for (size_t j = 1; j <= m; j++) {
            auto &move = moves[i * (m + 1) + j];
            float cost = distance(a[i - 1]->value, b[j - 1]->value, sound);
            row[j] = prev[j - 1] + (cost > 1 ? 1.20f : .2f * cost);
            move = cost > 1 ? substitute : same;
            if (prev[j] + 1 < row[j]) {
                row[j] = prev[j] + 1;
                move = remove;
            }
            if (row[j - 1] + 1 < row[j]) {
                row[j] = row[j - 1] + 1;
                move = insert;
            }
        }
        swap(prev, row);
    }
    vector<bool> l(n), r(m);
    for (size_t i = n, j = m; i || j;) {
        auto move = moves[i * (m + 1) + j];
        if (move != insert)
            l[--i] = move != same;
        if (move != remove)
            r[--j] = move != same;
    }
    auto collect = [&](const char *side, const Points &points, int64_t end, const vector<bool> &changed) {
        for (size_t i = 0; i < changed.size();) {
            if (!changed[i]) {
                ++i;
                continue;
            }
            int64_t start = points[i]->ms;
            while (i < changed.size() && changed[i])
                ++i;
            int64_t stop = i < changed.size() ? points[i]->ms : end;
            if (stop > start)
                spans.push_back({{"track", sound ? "audio" : "video"},
                                 {"side", side},
                                 {"start_ms", start},
                                 {"end_ms", stop}});
        }
    };
    collect("left", a, left.duration, l);
    collect("right", b, right.duration, r);
}

string upper(string value) {
    for (char &ch : value)
        if ('a' <= ch && ch <= 'z')
            ch -= 'a' - 'A';
    return value;
}

// Missing fields appear on the same path as their counterpart. Keep arrays
// (GPS coordinates, for example) together and retain the source namespace.
void changedFields(const Json &a, const Json &b, Json &left, Json &right) {
    if (a == b)
        return;
    if ((a.is_object() || a.is_null()) && (b.is_object() || b.is_null())) {
        set<string> names;
        for (auto &item : {&a, &b})
            for (auto it = item->begin(); it != item->end(); ++it)
                names.insert(it.key());
        const Json missing;
        left = right = Json::object();
        for (auto &name : names) {
            const auto &x = a.contains(name) ? a.at(name) : missing;
            const auto &y = b.contains(name) ? b.at(name) : missing;
            if (x != y)
                changedFields(x, y, left[name], right[name]);
        }
    } else {
        left = a;
        right = b;
    }
}

struct Markers {
    Json &rows;
    void add(const char *key, Json a, Json b, const char *left = "different",
             const char *right = "different") {
        if (a == b)
            return;
        rows.push_back({{"key", key},
                        {"left", {{"direction", left}, {"value", move(a)}}},
                        {"right", {{"direction", right}, {"value", move(b)}}}});
    }
    template <class T>
    void numeric(const char *key, T a, T b, const char *more = "higher", const char *less = "lower") {
        add(key, a, b, a > b ? more : less, a > b ? less : more);
    }
    void measured(const char *key, double a, double b, double threshold) {
        a = round(a * 100) / 100;
        b = round(b * 100) / 100;
        if (abs(a - b) + 1e-9 >= threshold)
            numeric(key, a, b);
    }
    void metadata(const Json &a, const Json &b) {
        if (a == b)
            return;
        Json left, right;
        changedFields(a, b, left, right);
        add("metadata", move(left), move(right));
    }
    void dimensions(int w, int h, int u, int v) {
        if (min({w, h, u, v}) <= 0 || (w == u && h == v))
            return;
        const auto a = int64_t(w) * h, b = int64_t(u) * v;
        add("resolution", {w, h}, {u, v},
            a == b  ? "different"
            : a > b ? "higher"
                    : "lower",
            a == b  ? "different"
            : a > b ? "lower"
                    : "higher");
        auto ratio = [](int x, int y) {
            int d = gcd(x, y);
            return to_string(x / d) + ":" + to_string(y / d);
        };
        add("aspect_ratio", ratio(w, h), ratio(u, v));
    }
    void file(const Record &a, const Record &b) {
        auto left = fs::path(a.source).filename().string(), right = fs::path(b.source).filename().string();
        if (left != right) {
            add("file_name", left, right);
            numeric("file_name_length", nameLength(left), nameLength(right), "longer", "shorter");
        }
        numeric("file_size", a.size, b.size, "larger", "smaller");
    }
    void pictures(const Image &a, const Image &b) {
        add("format", a.format, b.format);
        dimensions(a.originalWidth, a.originalHeight, b.originalWidth, b.originalHeight);
        if (a.depth && b.depth)
            numeric("bit_depth", a.depth, b.depth);
        add("color_profile", a.profile.empty() ? Json(nullptr) : Json(a.profile),
            b.profile.empty() ? Json(nullptr) : Json(b.profile));
        metadata(a.metadata, b.metadata);
        if (a.transparency < 100 && b.transparency < 100) {
            measured("brightness", a.brightness, b.brightness, 3);
            measured("contrast", a.contrast, b.contrast, 2);
            measured("saturation", a.saturation, b.saturation, 3);
            measured("sharpness", a.sharpness, b.sharpness, max(.5, .15 * max(a.sharpness, b.sharpness)));
        }
        measured("transparency", a.transparency, b.transparency, .1);
    }
    void streams(const MediaDetails &a, const MediaDetails &b) {
        add("format", upper(a.format), upper(b.format));
        dimensions(a.width, a.height, b.width, b.height);
        auto codec = [](const string &name) { return name.empty() ? Json(nullptr) : Json(name); };
        add("video_codec", codec(a.videoCodec), codec(b.videoCodec));
        add("audio_codec", codec(a.audioCodec), codec(b.audioCodec));
        if (a.channels && b.channels)
            numeric("channels", a.channels, b.channels);
        if (a.rate && b.rate)
            numeric("sample_rate", a.rate, b.rate);
        metadata(a.metadata, b.metadata);
    }
};

Json box(const Region &r) {
    return {{"x", r.x}, {"y", r.y}, {"width", r.width}, {"height", r.height}};
}
Region region(const Json &value) {
    return {value.at("x"), value.at("y"), value.at("width"), value.at("height")};
}
double overlap(const Region &a, const Region &b) {
    double w = max(0., min(a.x + a.width, b.x + b.width) - max(a.x, b.x));
    double h = max(0., min(a.y + a.height, b.y + b.height) - max(a.y, b.y));
    return w * h / (a.width * a.height + b.width * b.height - w * h);
}
} // namespace

shared_ptr<const Image> Review::image(const Record &r) {
    lock_guard guard(lock);
    if (auto it = images.find(r.hash); it != images.end())
        return it->second;
    auto im = make_shared<Image>(diffImage(r.source));
    if (fileHash(r.source) != r.hash)
        throw runtime_error("Image changed during comparison");
    measure(*im);
    constexpr size_t budget = 192ULL << 20;
    while (!images.empty() && imageBytes + im->rgba.size() > budget) {
        imageBytes -= images.begin()->second->rgba.size();
        images.erase(images.begin());
    }
    imageBytes += im->rgba.size();
    images.emplace(r.hash, im);
    return im;
}

void Review::describe(Json &out, const Record &a, const Record &b) {
    Markers markers{out["markers"] = Json::array()};
    auto &regions = out["regions"] = Json::array();
    auto &times = out["timestamps"] = Json::array();
    markers.file(a, b);
    if (a.hash == b.hash && a.size == b.size)
        return;
    if (a.kind == "image" && b.kind == "image") {
        auto x = image(a), y = image(b);
        markers.pictures(*x, *y);
        if (!a.decoded.empty() && a.decoded == b.decoded)
            return;
        for (auto &[first, second] : changes(*x, *y))
            regions.push_back({{"left", box(first)}, {"right", box(second)}});
    } else if (a.details && b.details) {
        auto &x = *a.details, &y = *b.details;
        markers.streams(x, y);
        if (abs(a.duration - b.duration) > 40)
            markers.numeric("duration", a.duration, b.duration, "longer", "shorter");
        if (a.decoded.empty() || a.decoded != b.decoded)
            addTimestamps(times, x.video, y.video, false);
        if (a.audioHash != b.audioHash)
            addTimestamps(times, x.audio, y.audio, true);
    } else if ((a.kind == "text" || a.kind == "document") && (b.kind == "text" || b.kind == "document")) {
        auto format = [](const Record &r) {
            string ext = fs::path(r.source).extension().string();
            return upper(ext.empty() ? r.kind : ext.substr(1));
        };
        markers.add("format", format(a), format(b));
    }
}

// Link the same edit across a group only with a clear match on a shared
// image. Ambiguous overlaps get independent IDs. IDs are unique per pair.
void Review::assignRegions(Json &pair) {
    if (pair.at("regions").empty())
        return;
    auto &left = locations[pair.at("left").get<string>()], &right = locations[pair.at("right").get<string>()];
    set<size_t> used;
    for (auto &entry : pair["regions"]) {
        auto a = region(entry["left"]), b = region(entry["right"]);
        set<size_t> candidates;
        auto match = [&](const auto &known, const Region &target) {
            for (auto &[id, previous] : known)
                if (!used.contains(id) && overlap(previous, target) >= .75)
                    candidates.insert(id);
        };
        match(left, a);
        match(right, b);
        size_t id = candidates.size() == 1 ? *candidates.begin() : 0;
        if (!id || (left.contains(id) && overlap(left.at(id), a) < .75) ||
            (right.contains(id) && overlap(right.at(id), b) < .75))
            id = nextID++;
        left.try_emplace(id, a);
        right.try_emplace(id, b);
        used.insert(id);
        entry["id"] = "r" + to_string(id);
    }
}
} // namespace look
