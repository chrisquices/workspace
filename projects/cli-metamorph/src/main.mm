#include "mm.hpp"
#include <deque>
#include <dirent.h>
#include <fcntl.h>
#include <future>
#include <iostream>
#include <poll.h>
#include <thread>

namespace mm {
namespace {
constexpr auto help=
#include "help.inc"
;

struct Syntax { string message; };
[[noreturn]] void syntax(string reason="Invalid command or option combination.") {
    throw Syntax{std::move(reason)};
}

Options options(int argc,char **argv) {
    Options o;
    if (argc==1) {o.op="help";return o;}
    vector<string> operands;
    set<string> seen;
    map<string,string> flags;
    bool literal=false,command=false;
    for (int i=1;i<argc;++i) {
        string arg(argv[i]);
        if (!utf8(arg)) syntax("Arguments must be UTF-8.");
        if (!literal && arg=="--") {literal=true;continue;}
        if (!literal && arg.starts_with("-") && !(arg.size()>1 && std::isdigit(uint8_t(arg[1])))) {
            if (!seen.insert(arg).second) syntax("Repeated option.");
            if (oneOf(arg,{"--parallel","--output","--if-revision","--json","--file","--from","--type"})) {
                if (++i==argc || !*argv[i] || string_view(argv[i]).starts_with("--") || !utf8(argv[i]))
                    syntax("Missing option argument.");
                flags[arg]=argv[i];
            } else if (!oneOf(arg,{"--help","--describe","--version","--schema","--normalize","--raw","--recursive","--stdin","--dry-run"}))
                syntax("Unknown option '"+arg+"'.");
        } else if (operands.empty() && !literal && !command && oneOf(arg,
                   {"get","capabilities","set","add","update","delete","copy","extract"})) {
            o.op=arg;command=true;
        } else operands.push_back(arg);
    }
    for (string k : {"--help","--describe","--version","--schema","--normalize"}) if (seen.contains(k)) {
        if (seen.size()!=1 || !operands.empty() || command || literal) syntax();
        o.op=k.substr(2);
        return o;
    }
    if (seen.contains("--parallel")) {
        o.parallel=integer<int>(flags.at("--parallel")).value_or(0);
        if (o.parallel<1 || o.parallel>maxWorkers) syntax("The worker count must be an integer from 1 to 8.");
    }
    o.stdinMode=seen.contains("--stdin");
    o.raw=seen.contains("--raw");
    o.recursive=seen.contains("--recursive");
    o.dryRun=seen.contains("--dry-run");
    o.revision=flags["--if-revision"];
    o.output=flags["--output"];
    o.file=flags["--file"];
    o.from=flags["--from"];
    o.role=flags["--type"];
    if (seen.contains("--json")) o.json=flags["--json"];
    bool change=oneOf(o.op,{"set","update","add"});
    if (o.op!="read" && (o.stdinMode || o.raw || o.recursive || seen.contains("--parallel"))) syntax();
    if (!o.mutation() && (o.dryRun || !o.revision.empty() || (!o.output.empty() && o.op!="extract"))) syntax();
    if (!change && (o.json || !o.from.empty() || !o.file.empty() || !o.role.empty())) syntax();
    if (o.op=="read") {
        if (o.stdinMode?(!operands.empty() || o.recursive):operands.empty()) syntax();
        o.paths=operands;
    } else if (o.op=="capabilities") {
        if (operands.size()!=1) syntax();
        o.paths=operands;
    } else if (o.op=="copy") {
        if (operands.size()!=2 && operands.size()!=3) syntax();
        o.paths={operands[0],operands[1]};
        if (operands.size()==3) {
            o.field=operands[2];
            if (o.field.empty()) syntax();
        }
    } else if (!o.from.empty()) {
        if (o.op!="update" || operands.size()!=1 || o.json || !o.file.empty() || !o.role.empty()) syntax();
        o.paths=operands;
    } else {
        if (operands.size()<2 || operands.size()>3 || operands[1].empty()) syntax();
        o.paths={operands[0]};
        o.field=operands[1];
        if (operands.size()==3) o.value=operands[2];
        if (change) {
            if (int(o.value.has_value())+int(o.json.has_value())+int(!o.file.empty())!=1)
                syntax("Supply exactly one value, --json or --file.");
            if (!o.role.empty() && (o.file.empty() || !(o.field=="artwork" || o.field.starts_with("artwork[")))) syntax();
        } else if (o.value || (o.op=="extract" && o.output.empty())) syntax();
    }
    return o;
}

struct OutputFailure { bool committed; };
void emit(const string &s,bool committed=false) {
    try { writeAll(STDOUT_FILENO,s); }
    catch (const Error &) { throw OutputFailure{committed}; }
}

string response(const J &row) {
    if (!row.contains("error"))
        return R"({"error":null,"result":)" + row.dump(-1,' ',false,J::error_handler_t::replace) + "}";
    auto record=row;
    auto error=std::move(record["error"]);
    record.erase("error");
    error["record"]=std::move(record);
    return J{{"result",nullptr},{"error",std::move(error)}}.dump(-1,' ',false,J::error_handler_t::replace);
}

int report(J error,int code) {
    try { emit(J{{"result",nullptr},{"error",std::move(error)}}.dump(-1,' ',false,J::error_handler_t::replace)+"\n"); }
    catch (const OutputFailure &) { return 1; }
    return code;
}

struct Batch {
    Runtime runtime;
    const Options &o;
    std::deque<std::future<Row>> queue;
    size_t count=0;
    int status=0;
    bool directory=false;
    explicit Batch(const Options &options):o(options) {}
    ~Batch(){stopped=true;}

    void next() {
        auto result=queue.front().get();
        queue.pop_front();
        auto &[row,code]=result;
        if (code==130) checkCancel();
        auto line=response(row);
        if (line.size()>lineLimit) {
            if (row.contains("raw")) {
                auto &raw=row["raw"];
                for (auto key : {"ffprobe","exiftool","taglib","document_custom"}) {
                    if (!raw.contains(key)) continue;
                    auto n=raw.at(key).dump().size();
                    if (n<MiB) continue;
                    if (string_view(key)=="exiftool") raw[key]=J::array();
                    else raw.erase(key);
                    raw["omissions"].push_back({{"source",key},{"reason","resource_limit"},{"size_bytes",n}});
                    warn(row,"resource_limit","extract",{},key);
                    line=response(row);
                    code=5;
                    if (line.size()<=lineLimit) break;
                }
            }
            if (line.size()>lineLimit) {
                auto small=envelope(str(row,"operation","read"),str(row,"path").size()<=4096?str(row,"path"):"");
                if (str(row,"id").size()<=256 && row.contains("id")) small["id"]=row["id"];
                line=response(failure(std::move(small),{6,"resource_limit","normalize","Result exceeds the line limit."}).first);
                code=6;
            }
        }
        bool committed=member(row,"committed")==true;
        emit(line+"\n",committed);
        ++count;
        if (code) status=code;
        if (str(member(row,"error"),"id")=="package_invalid") {
            stopped=true;
            throw OutputFailure{false};
        }
    }

    template<class F> void submit(F f) {
        checkCancel();
        auto policy=o.parallel==1?std::launch::deferred:std::launch::async;
        queue.push_back(std::async(policy,[f=std::move(f),this]() -> Row {
            try {return f();}
            catch (const Error &e) {return failure(envelope(o.op=="normalize"?"read":o.op,""),e);}
            catch (const std::exception &) {
                return failure(envelope(o.op=="normalize"?"read":o.op,""),
                               {1,"invalid_metadata","extract","Unable to process this record."});
            }
        }));
        if (queue.size()>=size_t(o.parallel)) next();
    }

    void input(string path) {
        submit([this,path=std::move(path)]{return inspect(runtime,o,path);});
    }

    void line(string s,bool oversized) {
        submit([this,s=std::move(s),oversized]{
            J row=envelope("read","");
            try {
                if (oversized) limit();
                J req=parse(s);
                if (o.op=="normalize") return replay(req);
                if (!req.is_object()) invalid();
                auto id=str(req,"id");
                if (req.contains("id") && (id.empty() || id.size()>256)) invalid();
                if (!id.empty()) row["id"]=id;
                auto path=str(req,"path");
                localPath(path);
                row["path"]=path;
                if (req.size()!=(id.empty()?1u:2u)) invalid();
                return inspect(runtime,o,path,id);
            } catch (const Error &e) {return failure(std::move(row),e);}
        });
    }

    void stdinLines() {
        const size_t cap=o.stdinMode?requestLimit:lineLimit;
        bool oversized=false;
        string current;
        char buffer[32768];
        while (true) {
            checkCancel();
            // A producer may wait for its first response before sending
            // another line. Drain a completed prefix even below capacity.
            if (!queue.empty()) {
                if (queue.front().wait_for(std::chrono::seconds(0))==std::future_status::ready) {
                    next();
                    continue;
                }
                pollfd in{STDIN_FILENO,POLLIN,0};
                int available=poll(&in,1,10);
                if (available==0 || (available<0 && errno==EINTR)) continue;
                if (available<0) throw OutputFailure{false};
            }
            ssize_t n=read(0,buffer,sizeof(buffer));
            if (n<0 && errno==EINTR) continue;
            if (n<0) throw OutputFailure{false};
            if (!n) break;
            string_view bytes(buffer,n);
            while (!bytes.empty()) {
                auto lf=bytes.find('\n');
                auto part=bytes.substr(0,lf);
                if (!oversized && part.size()<=cap-current.size()) current.append(part);
                else oversized=true;
                if (lf==bytes.npos) break;
                line(std::move(current),oversized);
                current.clear();oversized=false;
                bytes.remove_prefix(lf+1);
            }
        }
        if (!current.empty() || oversized) line(std::move(current),oversized);
    }

    void subtree(const string &path,size_t depth) {
        auto error=[&](bool bound,const string &name){
            submit([bound,name]{
                Error e=bound?Error{6,"resource_limit","open","Traversal limit exceeded."}:
                              Error{3,"permission_denied","open","Cannot read this directory entry."};
                return failure(envelope("read",name),e);
            });
        };
        if (depth>directoryDepth) {error(true,path);return;}
        int fd=open(path.c_str(),O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC);
        std::unique_ptr<DIR,decltype(&closedir)> dir(fd<0?nullptr:fdopendir(fd),closedir);
        if (!dir) {if (fd>=0) close(fd);error(false,path);return;}
        vector<string> entries;
        while (true) {
            checkCancel();
            errno=0;
            auto *entry=readdir(dir.get());
            if (!entry) {
                if (errno) error(false,path);
                break;
            }
            string name=entry->d_name;
            if (name=="." || name=="..") continue;
            if (entries.size()>=directoryLimit) {error(true,path);return;}
            entries.push_back(std::move(name));
        }
        std::sort(entries.begin(),entries.end());
        for (auto &name : entries) {
            auto child=(fs::path(path)/name).string();
            struct stat st{};
            if (fstatat(fd,name.c_str(),&st,AT_SYMLINK_NOFOLLOW)) {error(false,child);continue;}
            if (S_ISREG(st.st_mode)) input(child);
            else if (o.recursive && S_ISDIR(st.st_mode)) subtree(child,depth+1);
        }
    }

    int run() {
        if (o.stdinMode || o.op=="normalize") stdinLines();
        else if (o.op!="read") input(o.paths.back());
        else for (auto &path : o.paths) {
            struct stat st{};
            auto literal=path;
            while (literal.size()>1 && literal.back()=='/') literal.pop_back();
            if (path.find("://")==string::npos && !lstat(literal.c_str(),&st) && S_ISDIR(st.st_mode)) {
                directory=true;
                subtree(path,0);
            } else input(path);
        }
        while (!queue.empty()) next();
        if (interrupted) return 130;
        if (!status) return 0;
        if (o.op=="normalize") return count==1 && status==4?4:5;
        return (o.stdinMode || directory || (o.op=="read" && o.paths.size()>1))?5:status;
    }
};
}
}

int main(int argc, char **argv) {
    @autoreleasepool {
        using namespace mm;
        signal(SIGPIPE,SIG_IGN);
        struct sigaction action{};
        action.sa_handler=[](int){ interrupted=1; };
        sigemptyset(&action.sa_mask);
        for (int sig : {SIGTERM,SIGINT,SIGHUP}) sigaction(sig,&action,nullptr);
        try {
            auto o=options(argc,argv);
            if (o.op=="help") emit(help);
            else if (o.op=="describe") emit(
    #include "contract.inc"
            );
            else if (o.op=="version") emit(response(version())+"\n");
            else if (o.op=="schema") emit(response(schema())+"\n");
            else return Batch(o).run();
            return 0;
        } catch (const Syntax &e) {
            const char *id=e.message.starts_with("Unknown option '") ? "unknown-option" : "invalid-options";
            return report({{"id",id},{"message",e.message+" Run --help for usage."}},2);
        } catch (const OutputFailure &e) {
            if (e.committed) {
                std::cerr<<"Error: commit_uncertain. Reread the revision before retrying.\n";
                return 8;
            }
        } catch (const Error &e) {
            return report(e.json(),e.exit);
        } catch (const std::exception &) {
            return report({{"id","processing-failed"},{"message","Unable to finish processing."}},interrupted?130:1);
        }
        return interrupted?130:1;
    }
}
