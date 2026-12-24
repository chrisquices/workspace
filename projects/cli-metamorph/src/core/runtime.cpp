#include "mm.hpp"
#include <chrono>
#include <fcntl.h>
#include <libproc.h>
#include <mach-o/getsect.h>
#include <mach-o/ldsyms.h>
#include <poll.h>
#include <spawn.h>
#include <sys/wait.h>

namespace mm {
namespace {
struct Asset { const char *name; size_t offset, length; mode_t mode; const char *hash; };
#include "payload.inc"

[[noreturn]] void damaged() {
    throw Error{1,"package_invalid","package","Cannot verify or prepare the embedded helpers."};
}

[[noreturn]] void failed(const string &code = "helper_failed") {
    throw Error{1,code,"extract","The metadata helper could not complete.",{},true};
}

struct Pipe {
    Fd readEnd, writeEnd;
    Pipe() {
        int pair[2];
        if (pipe(pair)) failed();
        readEnd = Fd(pair[0]);
        writeEnd = Fd(pair[1]);
        if (fcntl(readEnd,F_SETFL,O_NONBLOCK)) failed();
    }
};

struct Child {
    pid_t pid = 0;
    ~Child() {
        if (pid > 0) {
            kill(-pid,SIGKILL);
            while (waitpid(pid,nullptr,0)<0 && errno==EINTR) {}
        }
    }
    std::pair<string,int> collect(Pipe &out, Pipe &err, int seconds) {
        using namespace std::chrono;
        auto end = steady_clock::now()+std::chrono::seconds(seconds);
        out.writeEnd = Fd();
        err.writeEnd = Fd();
        struct pollfd fds[2] = {{out.readEnd,POLLIN,0},{err.readEnd,POLLIN,0}};
        string response;
        size_t diagnostics = 0;
        int status = 0;
        while (true) {
            checkCancel();
            if (steady_clock::now() > end) failed("helper_timeout");
            proc_taskinfo info{};
            if (proc_pidinfo(pid, PROC_PIDTASKINFO, 0, &info, sizeof(info)) == sizeof(info) &&
                info.pti_resident_size > 512*MiB) limit("extract");
            if (fds[0].fd == -1 && fds[1].fd == -1) {
                auto n = waitpid(pid,&status,WNOHANG);
                if (n == pid) { pid = 0; break; }
                if (n < 0 && errno != EINTR) failed();
            }
            if (poll(fds,2,(fds[0].fd==-1 && fds[1].fd==-1) ? 1 : 25) < 0) {
                if (errno == EINTR) continue;
                failed();
            }
            // Probe both nonblocking pipes on timeout too. Closing a pipe
            // just as poll starts must not leave us waiting for another edge.
            for (int i=0; i<2; ++i) if (fds[i].fd>=0) {
                char buf[32768];
                ssize_t n = read(fds[i].fd,buf,sizeof(buf));
                if (n == 0) fds[i].fd = -1;
                else if (n < 0) {
                    if (errno != EAGAIN && errno != EINTR) failed();
                } else if (i == 0) {
                    if (response.size()+n > helperLimit) limit("extract");
                    response.append(buf,n);
                } else if ((diagnostics += n) > 65536) limit("extract");
            }
        }
        if (!WIFEXITED(status)) failed();
        return {std::move(response),WEXITSTATUS(status)};
    }
};

struct Spawn {
    posix_spawn_file_actions_t actions;
    posix_spawnattr_t attributes;
    vector<Fd> copies;
    Spawn() {
        if (posix_spawn_file_actions_init(&actions) || posix_spawnattr_init(&attributes)) failed();
    }
    ~Spawn() {
        posix_spawn_file_actions_destroy(&actions);
        posix_spawnattr_destroy(&attributes);
    }
    void bind(int from, int to) {
        // File actions run in order. Save sources above all destination
        // numbers so swapping descriptors cannot overwrite the next source.
        int copy = fcntl(from,F_DUPFD_CLOEXEC,10);
        if (copy < 0) failed();
        copies.emplace_back(copy);
        if (posix_spawn_file_actions_adddup2(&actions,copy,to)) failed();
    }
};
}

Runtime::~Runtime() {
    if (directory>=0) {
        struct stat now{};
        for (auto &[name,created] : installed)
            if (!fstatat(directory,name.c_str(),&now,AT_SYMLINK_NOFOLLOW) && sameFile(created,now))
                unlinkat(directory,name.c_str(),0);
        if (!lstat(root.c_str(),&now) && sameFile(rootStat,now)) rmdir(root.c_str());
    }
}

string Runtime::install(const string &name) {
    std::lock_guard guard(lock);
    if (root.empty()) {
        char tmp[] = "/private/tmp/metamorph.XXXXXXXX";
        if (!mkdtemp(tmp)) damaged();
        root = tmp;
        directory=Fd(open(tmp,O_DIRECTORY|O_RDONLY|O_NOFOLLOW|O_CLOEXEC));
        if (directory<0 || fstat(directory,&rootStat)) { rmdir(tmp); damaged(); }
    }
    struct stat st{};
    if (lstat(root.c_str(),&st) || !sameFile(st,rootStat) || !S_ISDIR(st.st_mode) || st.st_uid!=geteuid() ||
        (st.st_mode & 07777)!=0700) damaged();
    auto asset = std::find_if(std::begin(assets),std::end(assets),[&](auto &a){return a.name == name;});
    if (asset == std::end(assets) || name.empty() || name.find('/')!=string::npos || name=="." || name=="..")
        damaged();
    string path = root+"/"+name;
    bool first=!installed.contains(name);
    if (first) {
        unsigned long size = 0;
        auto data = getsectiondata(&_mh_execute_header,"__METAMORPH","__helpers",&size);
        if (!data || asset->offset > size || asset->length > size-asset->offset) damaged();
        string_view bytes(reinterpret_cast<const char *>(data)+asset->offset,asset->length);
        if (sha256(bytes) != asset->hash) damaged();
        Fd dst(openat(directory,name.c_str(),O_WRONLY|O_NOFOLLOW|O_CREAT|O_EXCL|O_CLOEXEC,0600));
        if (dst < 0 || fstat(dst,&st)) damaged();
        installed.emplace(name,st);
        writeAll(dst,bytes);
        if (fchmod(dst,asset->mode)) damaged();
    }
    auto &created=installed.at(name);
    Fd file(openat(directory,name.c_str(),O_RDONLY|O_NONBLOCK|O_CLOEXEC|O_NOFOLLOW));
    if (file < 0 || fstat(file,&st) || !sameFile(st,created) || !S_ISREG(st.st_mode) || st.st_uid!=geteuid() ||
        (st.st_mode & 07777)!=asset->mode || st.st_nlink!=1 || st.st_size!=off_t(asset->length)) damaged();
    // Hash both copies once. A later spawn must see the exact verified
    // inode, length, mode and nanosecond change and modification times.
    if (first) {
        struct stat after{};
        if (digestRange(file,0,st.st_size)!=asset->hash || fstat(file,&after) ||
            revision(st)!=revision(after)) damaged();
        created=st;
    } else if (revision(st)!=revision(created)) damaged();
    try {
        for (auto &entry : fs::directory_iterator(root))
            if (!installed.contains(entry.path().filename().string())) damaged();
    } catch (const fs::filesystem_error &) {damaged();}
    return path;
}

J Runtime::run(const string &name, vector<string> args, int media, int output, int extra, const J &request) {
    checkCancel();
    auto deadline=std::chrono::steady_clock::now()+std::chrono::seconds(prepareSeconds);
    auto executable = install(name);
    if (name=="perl") args.insert(args.begin(),install("adapter.pl"));
    if (std::chrono::steady_clock::now()>deadline) failed("helper_timeout");
    args.insert(args.begin(),executable);
    if (lseek(media,0,SEEK_SET)<0 || (extra>=0 && lseek(extra,0,SEEK_SET)<0)) failed();
    Fd control;
    if (!request.is_null()) {
        std::lock_guard guard(lock);
        string scratch = root+"/request.XXXXXX";
        control = Fd(mkstemp(scratch.data()));
        if (control<0 || unlink(scratch.c_str())) failed();
        writeAll(control,request.dump());
        if (lseek(control,0,SEEK_SET)<0) failed();
    } else control = Fd(open("/dev/null",O_RDONLY|O_CLOEXEC));
    Pipe out,err;
    Child process;
    {
        Spawn setup;
        setup.bind(control,0);
        setup.bind(out.writeEnd,1);
        setup.bind(err.writeEnd,2);
        setup.bind(media,3);
        if (output >= 0) setup.bind(output,4);
        if (extra >= 0) setup.bind(extra,5);
        if (posix_spawn_file_actions_addchdir_np(&setup.actions,root.c_str()) ||
            posix_spawnattr_setflags(&setup.attributes,POSIX_SPAWN_CLOEXEC_DEFAULT|POSIX_SPAWN_SETPGROUP) ||
            posix_spawnattr_setpgroup(&setup.attributes,0)) failed();
        vector<string> env = {"PATH=","HOME="+root,"TMPDIR="+root,"LANG=C","TZ=UTC","LC_ALL=C"};
        auto array = [](vector<string> &a) {
            vector<char *> p;
            for (auto &s : a) p.push_back(s.data());
            p.push_back(nullptr);
            return p;
        };
        if (posix_spawn(&process.pid,executable.c_str(),&setup.actions,&setup.attributes,
                        array(args).data(),array(env).data())) failed();
    }
    auto [result,status] = process.collect(out,err,output < 0 ? readSeconds : writeSeconds);
    if (status && name!="ffprobe") failed();
    J response;
    try {
        response = parse(result);
    } catch (const Error &e) {
        if (e.code=="resource_limit") throw;
        failed();
    }
    if (!response.is_object()) failed();
    // FFprobe reports a recognized parser failure as structured JSON with
    // a nonzero exit. Never forward its diagnostic text or descriptor name.
    if (name=="ffprobe" && member(response,"error").is_object())
        throw Error{1,"invalid_metadata","extract","The stream metadata could not be parsed."};
    if (status) failed();
    return response;
}
}
