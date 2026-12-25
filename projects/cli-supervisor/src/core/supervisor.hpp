#pragma once

#include <nlohmann/json.hpp>
#include <algorithm>
#include <chrono>
#include <csignal>
#include <deque>
#include <filesystem>
#include <list>
#include <map>
#include <optional>
#include <poll.h>
#include <set>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>
#include <unistd.h>

namespace supervisor {
using namespace std;
namespace fs = std::filesystem;
using Json = nlohmann::ordered_json;
using Clock = chrono::steady_clock;
using Time = Clock::time_point;
using Millis = chrono::milliseconds;
using Seconds = chrono::seconds;

inline volatile sig_atomic_t stopping = 0;
inline long long elapsed(Time start) {
    return chrono::duration_cast<Millis>(Clock::now() - start).count();
}

struct Failure : runtime_error {
    string id;
    Failure(string id, const string& message) : runtime_error(message), id(std::move(id)) {}
};
void require(bool ok, const string& message);
Json parse(const string& text);
string text(const Json& object, const string& key);
void fields(const Json& object, initializer_list<string_view> allowed);
string timestamp();
Json memory();
Json footprint(pid_t pid);
Json response(Json result);
Json error(const string& id, const string& message);
void writeAll(int fd, const string& data);
void report(const Json& body);
string privateFile(const fs::path& path, bool secret);
void privateDirectory(const fs::path& path);

struct Fd {
    int value = -1;
    Fd() = default;
    explicit Fd(int fd) : value(fd) {}
    ~Fd() { reset(); }
    Fd(const Fd&) = delete;
    Fd& operator=(const Fd&) = delete;
    Fd(Fd&& other) noexcept : value(exchange(other.value, -1)) {}
    Fd& operator=(Fd&& other) noexcept { reset(exchange(other.value,-1)); return *this; }
    void reset(int fd = -1) { if (value >= 0) close(value); value = fd; }
    void nonblocking();
};

struct Launch {
    fs::path config, socket, token;
    string user;
    int port = 0;
};

struct Tool {
    string name, path, mode, priority;
    bool enabled, exclusive, notify;
    int workers, timeout, idle, workerIdleTimeout;
    bool available = false;
    string problem;
    vector<vector<string>> orders;
    map<string,vector<vector<string>>> operations;
    void discover(const Json& contract);
    vector<string> arguments(const Json& options) const;
};

struct Config {
    Json data;
    fs::path logs;
    string origin;
    bool queue;
    int limit;
    map<string, Tool> tools;
    Config(Json data, const fs::path& base);
};
Json readConfig(const fs::path& path);
void saveConfig(const fs::path& path, const Json& config);
int priorityRank(const string& priority);

struct Usage {
    uint64_t read = 0, written = 0;
};
struct Metrics {
    map<pid_t, Usage> previous;
    uint64_t count = 0, first = 0, last = 0, peak = 0;
    long double sum = 0;
    uint64_t cpu = 0, baseline = 0, read = 0, written = 0;
    bool newProcess = false;
    Time started{}, sampled{};
    void sample(pid_t pid, bool fresh = false);
    Json summary() const;
};

struct Task {
    string id, cli, priority, queuedAt, startedAt;
    bool exclusive = false;
    Json options;
    Json lastOutput;
    size_t outputs = 0;
    vector<string> arguments;
    Time started{}, activity{};
    int percent = 0;
    Metrics metrics;
    string reason, message;
    Json info() const;
};

struct Process {
    pid_t pid = -1;
    Fd input, output, diagnostics;
    string pending, lines, errors, tail;
    Time launched = Clock::now(), terminating{}, idleSince{};
    bool probing = false, warm = false, ready = false, exclusive = false;
    Tool& tool;
    optional<Task> task;

    explicit Process(Tool& tool) : tool(tool) {}
    Process(const Process&) = delete;
    ~Process();
    void spawn(vector<string> args, bool interactive);
    void terminate();
    void send(const Json& message);
    void flush();
    void assign(Task next);
    bool reusable() const;
};

struct Client {
    Fd socket;
    string input, output;
    bool events = false, closing = false;
    Time touched = Clock::now();
    explicit Client(int fd) : socket(fd) {}
    void enqueue(const string& bytes);
    void push(const Json& event, bool http);
    void flush();
};

class Api {
    Fd listener;
    fs::path local;
    string bearer, origin;
    int port;
    list<Client> clients;
    void receive(Client& client, class Supervisor& supervisor);
public:
    Api(const Launch& launch, const string& origin);
    ~Api();
    void watch(vector<pollfd>& descriptors);
    void handle(const map<int,short>& events, class Supervisor& supervisor);
    void broadcast(const Json& event);
    bool subscribed() const;
    void finish();
    bool pending() const;
};

class Supervisor {
    const Launch& launch;
    Config config;
    Json saved;
    Api api;
    Fd log;
    string logPath;
    list<Process> processes;
    list<Task> waiting;
    struct Completion { Json summary, lastOutput; size_t bytes; };
    deque<Completion> recent;
    size_t recentBytes = 0;
    deque<Tool*> probes;
    bool ready = false, draining = false, restart = false;
    Time update = Clock::now();

    void publish(Json event, bool record = true);
    void probe();
    void schedule();
    bool dispatch(Task& task);
    void start(Process& process, Task&& task);
    void finish(Task& task, string state, int code, string message = {});
    void line(Process& process, const string& text, bool diagnostic);
    void readOutput(Process& process, bool diagnostic);
    void tick(Process& process, const map<int,short>& events);
    void ended(Process& process, pid_t pid, int status);
    void drain(bool relaunch);
    void recordSubmission(const Task& task);
    Json submit(const Json& request);
    Json status(bool live = false) const;
public:
    explicit Supervisor(const Launch& launch);
    Json command(const Json& request);
    bool run();
};
}
