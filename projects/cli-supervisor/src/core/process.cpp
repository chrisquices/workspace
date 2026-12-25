#include "supervisor.hpp"
#include <cerrno>
#include <cstring>
#include <fcntl.h>
#include <spawn.h>
#include <sys/wait.h>
#include <util.h>

extern char** environ;

namespace supervisor {
Json response(Json result) { return {{"result",std::move(result)},{"error",nullptr}}; }
Json error(const string& id, const string& message) {
    return {{"result",nullptr},{"error",{{"id",id},{"message",message}}}};
}

void writeAll(int fd, const string& data) {
    size_t offset = 0;
    while (offset < data.size()) {
        ssize_t written = write(fd, data.data()+offset, data.size()-offset);
        if (written < 0 && errno == EINTR) continue;
        if (written <= 0) throw runtime_error(string("Write failed: ") + strerror(errno));
        offset += written;
    }
}

void Fd::nonblocking() {
    if (fcntl(value, F_SETFL, O_NONBLOCK) < 0 || fcntl(value, F_SETFD, FD_CLOEXEC) < 0)
        throw runtime_error("Cannot configure nonblocking descriptor.");
}

namespace {
struct Pipe {
    Fd reader, writer;
    explicit Pipe(bool terminal = false) {
        int ends[2];
        if (terminal ? openpty(&ends[0],&ends[1],nullptr,nullptr,nullptr) : pipe(ends))
            throw runtime_error("Cannot create child pipe.");
        reader.reset(ends[0]);
        writer.reset(ends[1]);
    }
};

void check(int status) {
    if (status) throw runtime_error(string("Cannot launch CLI: ") + strerror(status));
}
}

Process::~Process() {
    if (pid <= 0) return;
    kill(-pid,SIGKILL);
    while (waitpid(pid,nullptr,0) == -1 && errno == EINTR) {}
}

void Process::spawn(vector<string> args, bool interactive) {
    // Some one-shot tools report percentages only on a terminal. Keep JSON on a plain pipe.
    Pipe in, out, err(!interactive && !probing);
    input = std::move(in.writer);
    output = std::move(out.reader);
    diagnostics = std::move(err.reader);
    input.nonblocking();
    output.nonblocking();
    diagnostics.nonblocking();
    if (!interactive) input.reset();
    vector<char*> words{tool.path.data()};
    for (auto& arg : args) words.push_back(arg.data());
    words.push_back(nullptr);

    posix_spawn_file_actions_t actions;
    posix_spawnattr_t attrs;
    check(posix_spawn_file_actions_init(&actions));
    struct ActionsCleanup {
        posix_spawn_file_actions_t* actions;
        ~ActionsCleanup() { posix_spawn_file_actions_destroy(actions); }
    } cleanActions{&actions};
    check(posix_spawnattr_init(&attrs));
    struct AttrCleanup {
        posix_spawnattr_t* attrs;
        ~AttrCleanup() { posix_spawnattr_destroy(attrs); }
    } cleanAttrs{&attrs};

    check(posix_spawnattr_setflags(&attrs, POSIX_SPAWN_SETPGROUP | POSIX_SPAWN_CLOEXEC_DEFAULT));
    check(posix_spawnattr_setpgroup(&attrs,0));
    check(posix_spawn_file_actions_adddup2(&actions,in.reader.value,STDIN_FILENO));
    check(posix_spawn_file_actions_adddup2(&actions,out.writer.value,STDOUT_FILENO));
    check(posix_spawn_file_actions_adddup2(&actions,err.writer.value,STDERR_FILENO));
    pid_t child = -1;
    check(posix_spawn(&child,tool.path.c_str(),&actions,&attrs,words.data(),environ));
    pid = child;
    launched = Clock::now();
}

void Process::terminate() {
    if (pid <= 0 || terminating != Time{}) return;
    terminating = Clock::now();
    input.reset();
    pending.clear();
    kill(-pid,SIGTERM);
}

void Process::send(const Json& message) {
    auto line = message.dump() + '\n';
    require(input.value >= 0 && terminating == Time{}, "The process is closing.");
    require(pending.size() + line.size() <= 1024 * 1024, "Too much pending input for this session.");
    pending += line;
    flush();
}

void Process::flush() {
    while (!pending.empty()) {
        const auto size = write(input.value,pending.data(),pending.size());
        if (size == -1 && errno == EINTR) continue;
        if (size == -1 && errno == EAGAIN) return;
        if (size <= 0) throw Failure("closed-input","The CLI stopped accepting input.");
        pending.erase(0,size);
    }
}

void Process::assign(Task next) {
    task = std::move(next);
    task->started = task->activity = Clock::now();
    task->startedAt = timestamp();
    task->metrics.sample(pid, idleSince == Time{});
    idleSince = {};
    tail.clear();
    if (ready) send({{"id",task->id},{"options",task->options}});
}

bool Process::reusable() const {
    return ready && !task && terminating == Time{} && input.value >= 0 &&
           Clock::now() < idleSince + Seconds(tool.workerIdleTimeout);
}
}
