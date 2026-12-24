#include "inference.hpp"
#include <algorithm>
#include <array>
#include <bitset>
#include <charconv>
#include <cctype>
#include <chrono>
#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <cerrno>
#include <optional>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <unistd.h>

namespace {
using namespace frametag;
namespace fs=std::filesystem;
using Clock=std::chrono::steady_clock;
constexpr std::array<std::string_view,6> categoryNames{
    "general","character","copyright","style","meta","rating"
};
using Categories=std::bitset<categoryNames.size()>;
struct Match {
    float score;
    size_t category;
};
using Tags=std::unordered_map<std::string,Match>;

struct Options {
    std::vector<fs::path> paths;
    bool recursive=false;
    int threshold=50;
    Categories categories;
    bool grouped=false;
    bool gpu=false;

    int minimum(const Model& model) const {
        return model.family==Family::WD ? std::max(threshold,80) : threshold;
    }
};

size_t categoryIndex(std::string_view name) {
    return std::find(categoryNames.begin(),categoryNames.end(),name)-categoryNames.begin();
}

Categories parseCategories(std::string_view list) {
    Categories selected;
    for (;;) {
        auto comma=list.find(',');
        auto name=list.substr(0,comma);
        if (name.empty()) throw std::invalid_argument("--categories needs a comma-separated list, e.g. general,character.");
        auto index=categoryIndex(name);
        if (index==categoryNames.size())
            throw std::invalid_argument("Unknown category '"+std::string(name)+"'. Use --help to list categories.");
        selected.set(index);
        if (comma==list.npos) return selected;
        list.remove_prefix(comma+1);
    }
}

int integer(std::string_view text, const char* error) {
    int value;
    auto end=text.data()+text.size();
    auto [ptr,ec]=std::from_chars(text.data(),end,value);
    if (ec!=std::errc{} || ptr!=end) throw std::invalid_argument(error);
    return value;
}

struct UnknownOption : std::invalid_argument {
    using std::invalid_argument::invalid_argument;
};

Options parse(int argc, char** argv) {
    Options args;
    bool positional=false, setThreshold=false;
    for (int i=1; i<argc; ++i) {
        std::string_view arg=argv[i];
        if (!positional && arg=="--") { positional=true; continue; }
        if (!positional && arg=="--threshold") {
            if (setThreshold || ++i==argc) throw std::invalid_argument("Supply --threshold once, followed by 0 to 100.");
            setThreshold=true;
            args.threshold=integer(argv[i],"--threshold needs a whole percentage from 0 to 100.");
            if (args.threshold<0 || args.threshold>100) throw std::invalid_argument("--threshold must be between 0 and 100.");
        } else if (!positional && arg=="--recursive") {
            args.recursive=true;
        } else if (!positional && arg=="--categories") {
            if (args.categories.any() || ++i==argc || std::string_view(argv[i]).starts_with("-"))
                throw std::invalid_argument("Supply --categories once, followed by a list such as general,character.");
            args.categories=parseCategories(argv[i]);
        } else if (!positional && arg=="--grouped") {
            args.grouped=true;
        } else if (!positional && arg.starts_with("-")) {
            throw UnknownOption("Unknown option '"+std::string(arg)+"'. Run --help for usage.");
        } else {
            if (arg.empty()) throw std::invalid_argument("File and directory paths cannot be empty.");
            args.paths.emplace_back(arg);
        }
    }
    if (args.paths.empty()) throw std::invalid_argument("Provide at least one file or directory. Run with --help for usage.");
    if (args.categories.none()) args.categories.set();
    if (const char* device=std::getenv("FRAMETAG_DEVICE")) {
        if (std::string_view(device)=="cpu") return args;
        if (std::string_view(device)!="gpu") throw std::invalid_argument("FRAMETAG_DEVICE must be cpu or gpu.");
        if (!hasGPU()) throw std::runtime_error("No Metal device. Use FRAMETAG_DEVICE=cpu.");
        args.gpu=true;
    } else {
        args.gpu=hasGPU();
    }
    return args;
}

void merge(const Model& model, const std::vector<float>& scores, const Options& args, Tags& tags) {
    Resource table(model.vocabulary);
    std::string_view rows(reinterpret_cast<const char*>(table.bytes.data()),table.bytes.size());
    const float threshold=args.minimum(model)/100.f;
    for (auto value:scores) {
        auto pos=rows.find('\n');
        if (pos==rows.npos) throw std::runtime_error("Truncated tag vocabulary. Rebuild with matching metadata.");
        auto row=rows.substr(0,pos);
        rows.remove_prefix(pos+1);
        if (value<threshold) continue;
        auto tab=row.find('\t');
        auto category=categoryIndex(row.substr(0,tab));
        if (tab==row.npos || category==categoryNames.size() || tab+1==row.size())
            throw std::runtime_error("Invalid tag vocabulary. Rebuild with matching category metadata.");
        if (!args.categories[category]) continue;
        auto name=row.substr(tab+1);
        auto [it,added]=tags.try_emplace(std::string(name),Match{value,category});
        if (!added) it->second.score=std::max(it->second.score,value);
    }
    if (!rows.empty()) throw std::runtime_error("Too many tags for this model. Check vocabulary version.");
}

struct Input {
    fs::path path;
    std::string error;
};

bool mediaFile(const fs::path& path) {
    static constexpr std::string_view extensions[]={
        ".jpg",".jpeg",".jpe",".jfif",".png",".webp",".heic",".heif",".avif",".tif",".tiff",".bmp",
        ".gif",".apng",".mp4",".mov",".m4v",".mkv",".webm",".avi",".ts",".m2ts",".mts",".mpeg",".mpg",
        ".ogv",".flv",".wmv",".3gp"
    };
    auto ext=path.extension().string();
    for (auto& c:ext) c=static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return std::find(std::begin(extensions),std::end(extensions),ext)!=std::end(extensions);
}

// Compare digit runs by value without converting arbitrarily long filenames to integers.
bool naturalLess(const Input& a, const Input& b) {
    std::string_view x=a.path.native(), y=b.path.native();
    constexpr std::string_view digits="0123456789";
    while (!x.empty() && !y.empty()) {
        if (digits.find(x.front())!=digits.npos && digits.find(y.front())!=digits.npos) {
            auto left=x.substr(0,x.find_first_not_of(digits));
            auto right=y.substr(0,y.find_first_not_of(digits));
            auto value=[](std::string_view n) {
                n.remove_prefix(std::min(n.find_first_not_of('0'),n.size()));
                return n;
            };
            auto l=value(left), r=value(right);
            if (l.size()!=r.size()) return l.size()<r.size();
            if (l!=r) return l<r;
            if (left.size()!=right.size()) return left.size()<right.size();
            x.remove_prefix(left.size());
            y.remove_prefix(right.size());
        } else {
            if (x.front()!=y.front()) return static_cast<unsigned char>(x.front())<static_cast<unsigned char>(y.front());
            x.remove_prefix(1);
            y.remove_prefix(1);
        }
    }
    return x.empty() && !y.empty();
}

void collect(const fs::path& dir, bool recursive, std::vector<Input>& inputs) {
    std::error_code ec;
    fs::directory_iterator it(dir,ec), end;
    for (; !ec && it!=end; it.increment(ec)) {
        const auto& path=it->path();
        if (path.filename().native().starts_with("._")) continue;  // AppleDouble metadata
        std::error_code error;
        const auto status=it->symlink_status(error);
        if (error) inputs.push_back({path,error.message()});
        else if (recursive && fs::is_directory(status)) collect(path,true,inputs);
        else if (fs::is_regular_file(status) && mediaFile(path)) inputs.push_back({path,{}});
    }
    if (ec) inputs.push_back({dir,"Cannot list directory: "+ec.message()});
}

// Filenames and decoder errors can contain quotes and control characters.
void respond(std::string_view bytes) {
    const int destination=STDOUT_FILENO;
    while (!bytes.empty()) {
        auto n=::write(destination,bytes.data(),bytes.size());
        if (n<0 && errno==EINTR) continue;
        if (n<=0) throw std::runtime_error("Failed to write response. Check the output destination.");
        bytes.remove_prefix(n);
    }
}

void writeString(std::ostream& out, std::string_view value) {
    constexpr char hex[]="0123456789abcdef";
    out << '"';
    for (unsigned char c:value) {
        if (c=='"' || c=='\\') out << '\\' << c;
        else if (c<32) out << "\\u00" << hex[c/16] << hex[c%16];
        else out << c;
    }
    out << '"';
}

void printTags(std::ostream& out, const Tags& tags, const Options& args) {
    std::vector<std::pair<std::string_view,Match>> sorted(tags.begin(),tags.end());
    std::sort(sorted.begin(),sorted.end(),[](auto a,auto b){
        return a.second.score==b.second.score ? a.first<b.first : a.second.score>b.second.score;
    });
    auto writeScores=[&](std::optional<size_t> category) {
        out << '{';
        bool first=true;
        for (auto [key,match]:sorted) {
            if (category && match.category!=*category) continue;
            if (!first) out << ',';
            first=false;
            char score[32];
            auto [end,error]=std::to_chars(score,score+sizeof score,match.score);
            if (error!=std::errc{}) throw std::runtime_error("Could not format a tag score.");
            out << key << ':' << std::string_view(score,end-score);
        }
        out << '}';
    };
    out << "\"tags\":";
    if (args.grouped) {
        out << '{';
        bool first=true;
        for (size_t i=0; i<categoryNames.size(); ++i) {
            if (!args.categories[i]) continue;
            if (!first) out << ',';
            first=false;
            out << '"' << categoryNames[i] << "\":";
            writeScores(i);
        }
        out << '}';
    } else {
        writeScores(std::nullopt);
    }
}

double elapsed(Clock::time_point start) {
    return std::chrono::duration<double>(Clock::now()-start).count();
}

std::optional<Image> openImage(const fs::path& path) {
    std::error_code ec;
    auto status=fs::status(path,ec);
    if (ec) throw std::runtime_error(ec.message());
    if (!fs::exists(status)) throw std::runtime_error("No such file or directory");
    if (!fs::is_regular_file(status)) throw std::runtime_error("Expected a regular file.");
    if (access(path.c_str(),R_OK)!=0)
        throw std::runtime_error("Cannot read this file. Check its permissions.");

    auto start=Clock::now();
    auto image=readImage(path);
    if (image) std::cerr << "Image • decode " << elapsed(start) << "s\n";
    return image;
}

class Tagger {
    const Options& args;
    std::optional<Session> session;
    const bool tty=isatty(STDERR_FILENO);

    struct TimedPrediction {
        Prediction result;
        double setup, seconds;
    };

    TimedPrediction predict(const Model& model, const Image& image, std::optional<double> timestamp) {
        auto failure=[&](const char* cause) {
            session.reset();
            auto at=timestamp ? " at "+std::to_string(*timestamp)+"s" : "";
            return std::runtime_error(std::string(model.name)+(args.gpu?" (Metal + CPU)":" (CPU)")+
                                      " failed"+at+": "+cause);
        };
        try {
            auto start=Clock::now();
            if (!session || session->model.family!=model.family) session.emplace(model,args.gpu);
            auto setup=elapsed(start);
            auto result=session->predict(image);
            return {std::move(result),setup,elapsed(start)};
        } catch (const std::bad_alloc&) {
            throw failure("Insufficient memory for one frame. Close other apps and retry.");
        } catch (const std::exception& e) {
            throw failure(e.what());
        }
    }

public:
    explicit Tagger(const Options& args) : args(args) {}

    std::vector<float> infer(const Model& model, const Image& image, size_t index, size_t total,
                             std::optional<double> timestamp=std::nullopt) {
        if (tty) std::cerr << "\033[2K";
        std::cerr << index*100/total << "% ";
        std::cerr << "[" << index+1 << "/" << total << "] " << model.name << " at " << args.minimum(model) << "%";
        if (timestamp) std::cerr << " • " << *timestamp << "s";
        std::cerr << (args.gpu?" • Metal + CPU":" • CPU") << " …" << (tty?"\r":"\n");
        auto [result,setup,seconds]=predict(model,image,timestamp);
        if (tty) std::cerr << "\033[2K";
        std::cerr << (index+1)*100/total << "% [" << index+1 << "/" << total << "] "
                  << model.name << " • " << seconds
                  << "s (setup " << setup << "s, inference " << result.inferenceSeconds << "s)";
        if (result.inferenceSeconds>0) std::cerr << " • " << 1/result.inferenceSeconds << " frames/s";
        if (args.gpu) std::cerr << " • Metal " << result.dispatches << " projections, " << result.gpuSeconds << "s";
        std::cerr << '\n';
        return std::move(result.scores);
    }

    Tags video(const fs::path& path) {
        auto begin=Clock::now();
        std::cerr << "0% Scanning " << path.string() << " for distinct frames …\n";
        auto clip=readVideo(path,pixai.size);
        if (clip.retried) std::cerr << "Seek failed. Scanned from the beginning.\n";
        if (clip.damaged) std::cerr << "Skipped damaged video packets or frames: " << clip.damaged << '\n';
        std::cerr << "Video " << clip.duration << "s • " << clip.decoded << " decoded, "
                  << clip.seeks << " seeks, " << clip.probes << " sampled • " << clip.primary.size()
                  << " PixAI, " << clip.secondary.size() << " WD • decode " << elapsed(begin) << "s\n";
        Tags tags;
        const auto total=clip.primary.size()+clip.secondary.size();
        size_t index=0;
        auto tag=[&](const Model& model, std::vector<Frame>& frames) {
            if (frames.empty()) return;
            std::vector<float> scores;
            for (auto& frame:frames) {
                auto values=infer(model,frame.image,index++,total,frame.seconds);
                frame.image={};
                if (scores.empty()) scores=std::move(values);
                else for (size_t i=0; i<scores.size(); ++i) scores[i]=std::max(scores[i],values[i]);
            }
            merge(model,scores,args,tags);
        };
        tag(pixai,clip.primary);
        if (!clip.secondary.empty()) {
            struct ReleaseWD {
                std::optional<Session>& session;
                ~ReleaseWD() { session.reset(); }
            } release{session};
            tag(wd,clip.secondary);
        }
        return tags;
    }
};

int run(int argc,char** argv) {
    auto start=Clock::now();
    if (argc==2 && std::string_view(argv[1])=="--describe") {
        respond(
#include "contract.inc"
        );
        return 0;
    }
    if (argc==2 && std::string_view(argv[1])=="--help") {
        std::ostringstream out;
        out <<
#include "help.inc"
            << "\nCategories:";
        for (auto name:categoryNames) out << ' ' << name;
        out << "\n\n"
                  << "Notes:\n"
                  << "Images use PixAI. Videos and animations also use WD at a minimum of 80%.\n"
                  << "Uses Metal when available. Set FRAMETAG_DEVICE=cpu for CPU only.\n"
                  << "One file returns JSON. Multiple paths or directories return JSON Lines with file paths.\n"
                  << "Errors go to stderr. Failed files also get an error row in JSON Lines (exit 1 at end).\n";
        respond(out.str());
        return 0;
    }
    auto args=parse(argc,argv);
    bool jsonl=args.paths.size()>1;
    std::vector<Input> inputs;
    for (const auto& path:args.paths) {
        std::error_code ec;
        if (!fs::is_directory(path,ec)) {
            inputs.push_back({path,{}});
            continue;
        }
        jsonl=true;
        auto first=inputs.size();
        collect(path,args.recursive,inputs);
        if (inputs.size()==first) inputs.push_back({path,"No supported media files found."});
        std::sort(inputs.begin()+first,inputs.end(),naturalLess);
    }
    std::cerr << std::fixed << std::setprecision(3);
    Tagger tagger(args);
    size_t failed=0;
    auto emit=[&](const Input& input, const Tags& tags) {
        if (!input.error.empty()) {
            ++failed;
            std::cerr << "frametag: " << input.path.string() << ": " << input.error << '\n';
            if (!jsonl) return;
        } else {
            std::cerr << input.path.string() << " • " << tags.size() << " tags\n";
        }
        std::ostringstream out;
        out << '{';
        if (jsonl) {
            out << "\"file\":";
            writeString(out,input.path.native());
            out << ',';
        }
        if (input.error.empty()) printTags(out,tags,args);
        else {
            out << "\"error\":";
            writeString(out,input.error);
        }
        out << "}\n";
        respond(out.str());
    };
    for (size_t i=0; i<inputs.size(); ++i) {
        auto& input=inputs[i];
        Tags tags;
        if (input.error.empty()) {
            try {
                if (auto image=openImage(input.path))
                    merge(pixai,tagger.infer(pixai,*image,i,inputs.size()),args,tags);
                else
                    tags=tagger.video(input.path);
            } catch (const std::exception& e) {
                input.error=e.what();
            }
        }
        emit(input,tags);
    }
    double seconds=elapsed(start);
    const auto succeeded=inputs.size()-failed;
    std::cerr << succeeded << "/" << inputs.size() << " files • " << seconds << "s • "
              << succeeded/seconds << " files/s • peak RSS "
              << std::setprecision(1) << peakBytes()/1048576.0 << " MiB\n";
    return failed ? 1 : 0;
}
}

int main(int argc,char** argv) {
    @autoreleasepool {
        try { return run(argc,argv); }
        catch (const std::invalid_argument& ex) {
            const char* code=dynamic_cast<const UnknownOption*>(&ex) ? "unknown-option" : "invalid-options";
            std::ostringstream out;
            out << "{\"result\":null,\"error\":{\"id\":\"" << code << "\",\"message\":";
            writeString(out,ex.what());
            out << "}}\n";
            try { respond(out.str()); }
            catch (const std::exception& error) { std::cerr << error.what() << '\n'; return 1; }
            return 2;
        }
        catch (const std::exception& ex) { std::cerr << "frametag: " << ex.what() << '\n'; return 1; }
    }
}
