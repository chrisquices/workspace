#include "diff.hpp"

namespace look {
namespace {
double cosine(const Vec &a, const Vec &b) {
    return clamp(double(inner_product(a.begin(), a.end(), b.begin(), 0.f)), 0., 1.);
}

double jaccard(const Record &a, const Record &b) {
    size_t i = 0, j = 0;
    uint64_t intersection = 0, total = 0;
    while (i < a.terms.size() || j < b.terms.size()) {
        if (j == b.terms.size() || (i < a.terms.size() && a.terms[i].first < b.terms[j].first))
            total += a.terms[i++].second;
        else if (i == a.terms.size() || b.terms[j].first < a.terms[i].first)
            total += b.terms[j++].second;
        else {
            auto x = a.terms[i++].second, y = b.terms[j++].second;
            intersection += min(x, y);
            total += max(x, y);
        }
    }
    return total ? double(intersection) / total : 0;
}

// Require a consistent timeline, and score the coverage in both directions.
double temporal(const vector<Sample> &a, const vector<Sample> &b, int64_t da, int64_t db) {
    if (a.empty() || b.empty() || da <= 0 || db <= 0)
        return 0;
    auto aligned = [](const auto &l, const auto &r, double scale, double offset) {
        double score = 0;
        size_t j = 0;
        for (auto &sample : l) {
            double target = sample.ms * scale + offset;
            while (j + 1 < r.size() && abs(r[j + 1].ms - target) < abs(r[j].ms - target))
                ++j;
            double slack = j ? max(320., (r[j].ms - r[j - 1].ms) * .65) : 450.;
            if (abs(r[j].ms - target) <= slack)
                score += cosine(sample.v, r[j].v);
        }
        return score / l.size();
    };
    double best = 0;
    for (double scale : {1., double(db) / da}) {
        for (double delta : {0., double(db - da) / 2., double(db - da)}) {
            if (scale != 1 && delta != 0)
                continue;
            double v = aligned(a, b, scale, delta), w = aligned(b, a, 1 / scale, -delta / scale);
            best = max(best, min(v, w));
            if (da == db)
                break;
        }
        if (da == db)
            break;
    }
    return best * double(min(da, db)) / max(da, db);
}

// Independent check of the first 20 seconds of local, downsampled audio.
double correlation(const vector<int8_t> &a, const vector<int8_t> &b) {
    int n = int(min(a.size(), b.size()));
    if (n < 100)
        return 0;
    double best = 0;
    for (int offset = -min(100, n / 5); offset <= min(100, n / 5); offset++) {
        double xy = 0, xx = 0, yy = 0;
        for (int i = max(0, -offset); i < n - max(0, offset); i++) {
            double x = a[i], y = b[i + offset];
            xy += x * y;
            xx += x * x;
            yy += y * y;
        }
        if (xx && yy)
            best = max(best, xy / sqrt(xx * yy));
    }
    return min(1., best);
}
double percent(double score) {
    return min(99.99, round(score * 10000) / 100);
}
} // namespace
Json compare(const Record &a, const Record &b, Engine &engine) {
    Json components = Json::object(), evidence = Json::object();
    auto result = [&](const string &tag, double score, bool verified) {
        return Json{{"type", "comparison"},     {"left", a.id},        {"right", b.id},
                    {"classification", tag},    {"similarity", score}, {"verified", verified},
                    {"components", components}, {"evidence", evidence}};
    };
    if (a.hash == b.hash && a.size == b.size) {
        components["binary"] = 100;
        return result("exact_duplicate", 100, true);
    }
    if (a.kind == b.kind && !a.decoded.empty() && a.decoded == b.decoded && a.audioHash == b.audioHash) {
        components[a.kind == "text" ? "text" : a.kind == "audio" ? "audio" : "visual"] = 100;
        if (a.kind == "video" && !a.audioHash.empty())
            components["audio"] = 100;
        return result("content_duplicate", 100, true);
    }
    bool verified = false;
    double score = 0;
    if (a.kind == "image" && b.kind == "image") {
        double sim = cosine(a.frames.front().v, b.frames.front().v);
        evidence["descriptor"] = sim;
        score = sim;
        if (sim >= .4 && !a.source.empty() && !b.source.empty()) {
            // Keep pair verification symmetric, independent of traversal order.
            const auto &first = a.hash < b.hash ? a : b;
            const auto &second = a.hash < b.hash ? b : a;
            auto input = [](const Record &r) {
                if (!r.thumbnail.empty())
                    return pixels(r.thumbnail.data(), 4);
                auto values = picture(r.source);
                if (values.empty() || fileHash(r.source) != r.hash)
                    throw runtime_error("Input changed before verification");
                return values;
            };
            auto left = input(first), right = input(second);
            left.insert(left.end(), right.begin(), right.end());
            double match = engine.run("matcher", left).front();
            evidence["matcher"] = match;
            score = .25 * sim + .75 * match;
            verified = true;
        }
        components["visual"] = percent(score);
    } else if ((a.kind == "audio" && b.kind == "audio") || (a.kind == "video" && b.kind == "video")) {
        double sound = temporal(a.audio, b.audio, a.duration, b.duration);
        bool sameAudio = !a.audioHash.empty() && a.audioHash == b.audioHash;
        if (sameAudio)
            sound = 1;
        if (!a.wave.empty() && !b.wave.empty() && !sameAudio) {
            double corr = correlation(a.wave, b.wave);
            evidence["cross_correlation"] = corr;
            if (corr > .90 && sound > .55)
                sound = .6 * sound + .4 * corr;
            verified = corr > .90;
        }
        if (!a.audioHash.empty() || !b.audioHash.empty())
            components["audio"] = sameAudio ? 100 : percent(sound);
        if (a.kind == "video") {
            bool sameVisual = !a.decoded.empty() && a.decoded == b.decoded;
            double visual = sameVisual ? 1 : temporal(a.frames, b.frames, a.duration, b.duration);
            components["visual"] = sameVisual ? 100 : percent(visual);
            score = visual;
            if (components.contains("audio"))
                score = visual * (.94 + .06 * sound);
            verified = sameVisual;
        } else
            score = sound;
    } else if (!a.terms.empty() && !b.terms.empty()) {
        score = jaccard(a, b);
        components["text"] = percent(score);
        verified = true;
    }
    const double similarity = percent(score);
    return result(similarity >= 80 ? "near_duplicate" : "not_duplicate", similarity, verified);
}

namespace {
// Bucket on several independent sign sketches. Use temporal means for clips.
vector<string> buckets(const Record &r) {
    vector<string> keys = {"b" + r.hash};
    if (!r.decoded.empty())
        keys.push_back(r.kind + r.decoded);
    for (size_t i = 0; i + 3 < r.sketch.size(); i += 4)
        keys.push_back("t" + to_string(i) + ":" + string((const char *)&r.sketch[i], 32));
    auto add = [&](const vector<Sample> &samples, char prefix) {
        if (samples.empty())
            return;
        Vec mean(samples.front().v.size());
        for (auto &s : samples)
            for (size_t i = 0; i < mean.size(); i++)
                mean[i] += s.v[i];
        for (size_t k = 0; k < 32; k++) {
            unsigned bits = 0;
            for (size_t j = 0; j < 12; j++) {
                size_t i = (k * 47 + j * 11) % mean.size();
                bits = (bits << 1) | (mean[i] > mean[(i + 67 + k) % mean.size()]);
            }
            keys.push_back(string(1, prefix) + to_string(k * 4096 + bits));
        }
    };
    add(r.frames, 'v');
    if (r.frames.empty())
        add(r.audio, 'a');
    return keys;
}
struct Groups {
    vector<size_t> parent;
    explicit Groups(size_t n) : parent(n) { iota(parent.begin(), parent.end(), 0); }
    size_t root(size_t i) {
        while (i != parent[i]) {
            parent[i] = parent[parent[i]];
            i = parent[i];
        }
        return i;
    }
    void merge(size_t i, size_t j) {
        i = root(i);
        j = root(j);
        parent[max(i, j)] = min(i, j);
    }
};
} // namespace
void search(const vector<Record> &inputs, const vector<Record> *catalog, double threshold, unsigned count,
            Emit emit) {
    const auto &refs = catalog ? *catalog : inputs;
    // Reuse loaded matcher sessions across groups, including the initial search.
    vector<Engine> engines(count);
    Groups groups(inputs.size());
    map<pair<size_t, size_t>, Json> connecting;
    bool indexed = refs.size() > 512 && threshold >= 80;
    unordered_map<string, vector<size_t>> index;
    auto insert = [&](size_t i) {
        for (auto &k : buckets(refs[i]))
            index[k].push_back(i);
    };
    if (indexed && catalog)
        for (size_t j = 0; j < refs.size(); j++)
            insert(j);
    for (size_t i = 0; i < inputs.size(); i++) {
        vector<size_t> candidates;
        if (indexed) {
            for (auto &k : buckets(inputs[i])) {
                auto it = index.find(k);
                if (it != index.end())
                    candidates.insert(candidates.end(), it->second.begin(), it->second.end());
            }
            sort(candidates.begin(), candidates.end());
            candidates.erase(unique(candidates.begin(), candidates.end()), candidates.end());
        } else {
            candidates.resize(catalog ? refs.size() : i);
            iota(candidates.begin(), candidates.end(), 0);
        }
        for (size_t j : candidates) {
            if (!catalog && groups.root(i) == groups.root(j))
                continue;
            auto pair =
                catalog ? compare(inputs[i], refs[j], engines[0]) : compare(inputs[j], inputs[i], engines[0]);
            if (pair.at("similarity").get<double>() < threshold)
                continue;
            if (catalog)
                emit(pair);
            else {
                connecting.emplace(make_pair(j, i), move(pair));
                groups.merge(i, j);
            }
        }
        if (indexed && !catalog)
            insert(i);
    }
    if (catalog)
        return;
    map<size_t, vector<size_t>> components;
    for (size_t i = 0; i < inputs.size(); i++)
        components[groups.root(i)].push_back(i);
    size_t group = 0;
    for (auto &[root, members] : components) {
        if (members.size() < 2)
            continue;
        Json ids = Json::array();
        for (auto i : members)
            ids.push_back(inputs[i].id);
        // Score every pair, including those connected through a third file.
        // Reuse the comparisons that originally formed the group.
        vector<pair<size_t, size_t>> pairs;
        for (size_t i = 0; i < members.size(); ++i)
            for (size_t j = i + 1; j < members.size(); ++j)
                pairs.emplace_back(members[i], members[j]);
        vector<Json> results(pairs.size());
        Review review;
        const bool originals = !inputs[members.front()].source.empty();
        parallelFor(pairs.size(), count, [&](size_t k, unsigned worker) {
            auto [i, j] = pairs[k];
            auto it = as_const(connecting).find(pairs[k]);
            auto &out = results[k];
            out = it != connecting.cend() ? it->second : compare(inputs[i], inputs[j], engines[worker]);
            if (originals)
                review.describe(out, inputs[i], inputs[j]);
        });
        if (originals)
            for (auto &result : results)
                review.assignRegions(result);
        Json row = {{"type", "group"}, {"group", ++group}, {"members", move(ids)}};
        row["comparisons"] = move(results);
        emit(row);
    }
}
} // namespace look
