#include "contract.hpp"
#include "supervisor.hpp"
#include <sys/stat.h>
#include <mach-o/dyld.h>

namespace supervisor {
void report(const Json& body) {
    try { writeAll(STDOUT_FILENO,body.dump(-1,' ',false,Json::error_handler_t::replace) + '\n'); }
    catch (const runtime_error&) {} // A client closing its launch pipe must not end the service.
}

static void stop(int) { stopping = 1; }

string executable() {
    uint32_t size = 0;
    _NSGetExecutablePath(nullptr,&size);
    string binary(size,'\0');
    if (_NSGetExecutablePath(binary.data(),&size)) throw runtime_error("Cannot locate Supervisor.");
    return binary.c_str();
}

static int serve(const cli_contract::Input& input) {
    Launch launch;
    launch.user = input.user_id();
    if (input.mcp()) {
        try {
            launch.config = configPath(input.config());
            return gateway(std::move(launch));
        }
        catch (const exception& ex) {
            writeAll(STDERR_FILENO,string(ex.what()) + '\n');
            return 1;
        }
    }
    if ((input.transport() == "unix") != input.has_socket()) {
        report(error("invalid-options","Use --socket for unix, or --port and --token-file for http."));
        return 2;
    }
    launch.config = configPath(input.config());
    if (input.has_socket()) launch.socket = fs::absolute(input.socket());
    else {
        launch.port = int(input.port());
        launch.token = fs::absolute(input.token_file());
    }

    if (!Supervisor(launch).run() || stopping) return 0;
    // The supervisor, including its listener, has been destroyed before replacing the process.
    auto binary = executable();
    vector<string> args{binary};
    for (const auto& [name,value] : input.values.items()) {
        args.push_back("--" + name);
        args.push_back(value.is_string() ? value.get<string>() : value.dump());
    }
    vector<char*> words;
    for (auto& arg : args) words.push_back(arg.data());
    words.push_back(nullptr);
    execv(binary.c_str(),words.data());
    throw runtime_error("Cannot restart Supervisor.");
}
}

int main(int argc, char** argv) {
    @autoreleasepool {
        umask(0077);
        signal(SIGPIPE,SIG_IGN);
        signal(SIGTERM,supervisor::stop);
        signal(SIGINT,supervisor::stop);
        try {
            return cli_contract::run(argc,argv,supervisor::serve);
        } catch (const std::exception& ex) {
            supervisor::report(supervisor::error("runtime-error",ex.what()));
            return 1;
        }
    }
}
