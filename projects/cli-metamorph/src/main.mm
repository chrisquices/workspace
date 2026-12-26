#include "contract.hpp"
#include "core/mcp.hpp"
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
Options options(const cli_contract::Input& input) {
    Options o;
    o.op=input.operation();
    if (o.op=="normalize") return o;
    if (input.has_input()) o.input=input.input();
    if (o.op=="read") {
        o.parallel=static_cast<int>(input.parallel());
        o.raw=input.raw();
        o.stdinMode=input.has_stdin();
        if (!o.stdinMode) o.recursive=input.recursive();
        return o;
    }
    if (o.op=="copy") o.destination=input.destination();
    if (input.has_field()) o.field=input.field();
    if (input.has_value()) o.value=input.value();
    if (input.has_output()) o.output=input.output();
    if (o.mutation()) {
        if (o.output.empty() && !(input.has_in_place() && input.in_place()))
            throw cli_contract::detail::OptionError("Choose an output or explicitly allow an in-place edit.");
        o.dryRun=input.dry_run();
        if (input.if_revision()!="any") o.revision=input.if_revision();
        if (input.has_json()) o.json=input.json();
        if (input.has_from()) o.from=input.from();
        if (input.has_file()) {
            o.file=input.file();
            if (input.type()!="auto") {
                if (o.field!="artwork" && !o.field.starts_with("artwork["))
                    throw cli_contract::detail::OptionError("A role is only valid for artwork.");
                o.role=input.type();
            }
        }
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
        else if (o.op!="read") input(o.op=="copy"?o.destination:o.input);
        else {
            const auto &path=o.input;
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
        return (o.stdinMode || directory)?5:status;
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
            return cli_contract::run(argc,argv,[](const cli_contract::Input& input) {
                if (input.mcp()) {
                    using cli_contract::mcp::Access;
                    using cli_contract::mcp::Input;
                    return cli_contract::mcp::serve(input.values, {
                        {"read", "Inspect metadata for one file or folder. Set raw to include evidence for replay.", Access::read, Input::files},
                        {"get", "Read one metadata field or resource description.", Access::read},
                        {"capabilities", "List editable fields, extractable resources and the current file revision.", Access::read},
                        {"extract", "Save an embedded resource, text or JSON field to a new file.", Access::create},
                        {"delete", "Remove a field, group or indexed entry. Choose output or in-place, and supply if-revision and dry-run.", Access::edit},
                        {"copy", "Copy one field or all editable metadata from input to destination. Choose output or in-place, and supply if-revision and dry-run.", Access::edit},
                        {"set", "Create or replace a field. Choose value, json or file with type. Choose output or in-place, and supply if-revision and dry-run.", Access::edit},
                        {"add", "Append a value to a field. Choose value, json or file with type. Choose output or in-place, and supply if-revision and dry-run.", Access::edit},
                        {"update", "Change existing fields using from, or field plus value, json or file with type. Choose output or in-place, and supply if-revision and dry-run.", Access::edit},
                        {"normalize", "Normalize one saved raw read result without reopening the file.", Access::read, Input::replay},
                        {"schema", "Show supported formats, field mappings and limits.", Access::read},
                        {"version", "Show the build and bundled component versions.", Access::read},
                    });
                }
                if (input.has_version()) emit(response(version())+"\n");
                else if (input.has_schema()) emit(response(schema())+"\n");
                else {
                    auto o=options(input);
                    return Batch(o).run();
                }
                return 0;
            });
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
