#import <Foundation/Foundation.h>
#include "diff.hpp"
#include "contract.hpp"
#include "core/mcp.hpp"

namespace look {
struct Options {
    string mode, input, against;
    bool saved = false, stdinInput = false, progress = false;
    double threshold = 80;
    unsigned parallel = 1;
};
static void lines(istream &in, const function<void(const Json &)> &callback) {
    string line;
    size_t n = 0;
    while (in.peek() != EOF) {
        line.clear();
        for (int c; (c = in.get()) != EOF && c != '\n';) {
            if (line.size() == 32000000)
                throw runtime_error("Record " + to_string(n + 1) + " exceeds 32 MB");
            line.push_back(char(c));
        }
        ++n;
        if (line.empty())
            continue;
        try {
            callback(Json::parse(line));
        } catch (const exception &e) {
            throw runtime_error("Record " + to_string(n) + ": " + e.what());
        }
    }
    if (in.bad() || !in.eof())
        throw runtime_error("Cannot read input");
}
static void readCatalog(const string &path, vector<Record> &out) {
    ifstream stream(path);
    if (!stream)
        throw runtime_error("Cannot open catalog " + path);
    lines(stream, [&](auto &j) { out.push_back(Record::parse(j)); });
}
static void addPath(vector<Job> &jobs, const string &name, bool compare) {
    fs::path path(name);
    if (!fs::is_directory(path)) {
        jobs.push_back({name, path});
        return;
    }
    if (compare)
        throw invalid_argument("Compare accepts files, not directories.");
    size_t first = jobs.size();
    for (const auto &entry : fs::recursive_directory_iterator(path)) {
        if (!entry.is_symlink() && entry.is_regular_file())
            jobs.push_back({entry.path().string(), entry.path()});
    }
    sort(jobs.begin() + first, jobs.end(), [](auto &a, auto &b) { return a.id < b.id; });
}
static int run(const Options &opt, deque<Engine> &engines) {
    vector<Job> jobs;
    vector<Record> data, catalog;
    if (opt.mode == "match")
        readCatalog(opt.against, catalog);
    if (opt.stdinInput) {
        lines(cin, [&](const Json &j) {
            if (opt.saved)
                data.push_back(Record::parse(j));
            else {
                string id = j.at("id"), path = j.at("path");
                if (id.empty() || id.size() > 8192 || path.empty() || path.find('\0') != string::npos)
                    throw runtime_error("Invalid file ID or path");
                jobs.push_back({id, path});
            }
        });
    } else if (opt.saved) {
        readCatalog(opt.input, data);
        if (opt.mode == "compare" && !opt.against.empty()) {
            if (data.size() != 1)
                throw invalid_argument("Supply one fingerprint per catalog when comparing two catalogs.");
            readCatalog(opt.against, data);
        }
    } else {
        addPath(jobs, opt.input, opt.mode == "compare");
        if (opt.mode == "compare")
            addPath(jobs, opt.against, true);
    }
    // Filter real paths before duplicate-ID checks, the hash shortcut and worker allocation.
    auto skipped = erase_if(jobs, [](const Job &job) { return job.path.filename() == ".DS_Store"; });
    if (opt.mode == "compare" && skipped)
        throw invalid_argument("Compare cannot use .DS_Store files.");
    if (opt.mode == "compare" && data.size() + jobs.size() != 2)
        throw invalid_argument("Compare requires exactly two files or records.");
    if (opt.mode == "scan") {
        set<string> ids;
        auto check = [&](const auto &rows) {
            for (auto &row : rows)
                if (!ids.insert(row.id).second)
                    throw invalid_argument("Scan needs distinct IDs. Repeated: " + row.id);
        };
        check(data);
        check(jobs);
    }
    bool partial = false;
    const bool detailed = !opt.saved && (opt.mode == "compare" || opt.mode == "scan");
    const unsigned count = workers(opt.parallel, jobs.size());
    const bool warm = cli_contract::worker::active();
    while (engines.size() < count) engines.emplace_back(warm);
    // Comparing identical copies should not initialize a decoder or a neural model.
    if (opt.mode == "compare" && jobs.size() == 2 && fs::is_regular_file(jobs[0].path) &&
        fs::is_regular_file(jobs[1].path) && fs::file_size(jobs[0].path) == fs::file_size(jobs[1].path)) {
        Record x, y;
        x.source = jobs[0].path.string();
        y.source = jobs[1].path.string();
        x.id = jobs[0].id;
        y.id = jobs[1].id;
        x.size = y.size = fs::file_size(jobs[0].path);
        x.hash = fileHash(jobs[0].path);
        y.hash = fileHash(jobs[1].path);
        if (x.hash == y.hash) {
            Json result = compare(x, y, engines.front());
            Review().describe(result, x, y);
            emit(result);
            return 0;
        }
    }
    if (!jobs.empty()) {
        size_t thumbnailBudget = 192ULL << 20;
        // Fixed workers reuse sessions. Only one bounded block waits for ordered output.
        const size_t capacity = count * 4;
        vector<Record> block(capacity);
        vector<string> failures(capacity);
        for (size_t i = 0; i < jobs.size(); i += capacity) {
            size_t n = min(jobs.size() - i, capacity);
            parallelFor(n, count, [&](size_t j, unsigned worker) {
                failures[j].clear();
                try {
                    block[j] = extract(jobs[i + j], engines[worker], detailed);
                } catch (const exception &e) {
                    failures[j] = e.what();
                }
            });
            for (size_t j = 0; j < n; j++) {
                auto &r = block[j];
                cli_contract::worker::progress(int((i + j + 1) * (opt.mode == "extract" ? 99 : 80) / jobs.size()));
                if (opt.progress) {
                    emit({{"type", "progress"},
                          {"id", jobs[i + j].id},
                          {"done", i + j + 1},
                          {"total", jobs.size()},
                          {"failed", !failures[j].empty()},
                          {"limited", failures[j].empty() && !r.warning.empty()},
                          {"media", failures[j].empty() ? r.kind : "binary"}});
                }
                if (!failures[j].empty()) {
                    emitError({{"id", "extraction-failed"}, {"file_id", jobs[i + j].id},
                               {"message", failures[j]}});
                    partial = true;
                    continue;
                }
                if (!r.warning.empty()) {
                    cerr << "Warning: " << r.id << ": " << r.warning << '\n';
                    partial = true;
                }
                if (!detailed || r.thumbnail.size() > thumbnailBudget)
                    Bytes().swap(r.thumbnail);
                else
                    thumbnailBudget -= r.thumbnail.size();
                if (opt.mode == "extract") {
                    emit(r.json());
                } else
                    data.push_back(move(r));
            }
        }
    }
    if (!warm) for (auto &engine : engines) engine.release();
    if (opt.mode == "compare") {
        if (data.size() != 2)
            return 1;
        auto &engine = engines.front();
        Json result = compare(data[0], data[1], engine);
        if (detailed) {
            if (!warm) engine.release();
            Review review;
            review.describe(result, data[0], data[1]);
            review.assignRegions(result);
        }
        emit(result);
    } else if (opt.mode != "extract")
        search(data, opt.mode == "match" ? &catalog : nullptr, opt.threshold, count, engines, emit);
    return partial ? 3 : 0;
}

static int execute(const cli_contract::Input &input, deque<Engine> &engines) {
    Options opt;
    opt.mode = input.operation();
    if (input.has_input()) opt.input = input.input();
    opt.stdinInput = input.has_stdin();
    opt.parallel = input.parallel();
    if (input.has_against()) opt.against = input.against();
    if (input.has_threshold()) opt.threshold = input.threshold();
    if (input.has_fingerprints()) opt.saved = input.fingerprints();
    if (input.has_progress()) opt.progress = input.progress();
    if (opt.mode == "compare" && !opt.saved && !opt.stdinInput && !input.has_against())
        throw cli_contract::detail::OptionError("Comparing original files requires --input and --against.");
    if (opt.progress && opt.saved)
        throw invalid_argument("--progress requires scan with original files.");
    return run(opt, engines);
}
} // namespace look

int main(int argc, char **argv) {
    @autoreleasepool {
        try {
            std::deque<look::Engine> engines;
            return cli_contract::run(argc, argv, [&](const cli_contract::Input &input) {
                if (input.mcp()) {
                    using cli_contract::mcp::Access;
                    using cli_contract::mcp::Input;
                    return cli_contract::mcp::serve(input.values, {
                        {"extract", "Fingerprint a file or folder for duplicate detection.", Access::read, Input::files},
                        {"compare", "Compare two files or saved fingerprints. Supply against unless input is one catalog containing both fingerprints.", Access::read},
                        {"scan", "Find groups of duplicates in a folder or catalog. Use progress only with original files.", Access::read, Input::records},
                        {"match", "Find matches for files or fingerprints against a saved reference catalog.", Access::read, Input::records},
                    });
                }
                return look::execute(input, engines);
            });
        } catch (const std::invalid_argument &e) {
            look::emitError({{"id", "invalid-input"}, {"message", e.what()}});
            return 2;
        } catch (const std::exception &e) {
            look::emitError({{"id", "runtime-error"}, {"message", e.what()}});
            return 1;
        }
    }
}
