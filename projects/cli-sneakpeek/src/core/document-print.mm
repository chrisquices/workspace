#include "document.hpp"

#import <Foundation/Foundation.h>

#include <chrono>
#include <limits>
#include <poll.h>
#include <spawn.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <thread>

namespace sneakpeek::document {
namespace {

using Clock = std::chrono::steady_clock;
using Json = nlohmann::json;
using Strings = std::vector<std::string>;

void write_bytes(int fd, Text bytes) {
    while (!bytes.empty()) {
        check_cancelled();
        const auto n = write(fd, bytes.data(), std::min<std::size_t>(bytes.size(), 1024 * 1024));
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) throw Failure{ErrorId::PreviewFailed, "Cannot write the private document file."};
        bytes.remove_prefix(n);
    }
}

void write_file(const fs::path& path, Text bytes) {
    Descriptor file(open(path.c_str(), O_CREAT | O_EXCL | O_CLOEXEC | O_WRONLY, 0600));
    const Failure failed{ErrorId::PreviewFailed, "Cannot write the private document file."};
    if (file.fd < 0) throw failed;
    write_bytes(file.fd, bytes);
    if (close(std::exchange(file.fd, -1)) != 0) throw failed;
}

std::vector<char*> arguments(Strings& values) {
    std::vector<char*> result;
    for (auto& value : values) result.push_back(value.data());
    result.push_back(nullptr);
    return result;
}

class Child {
    pid_t pid = -1;
    Clock::time_point deadline = Clock::now() + std::chrono::minutes(2);

public:
    Child(const Workspace& work, Strings command, int channel = -1) {
        check_cancelled();
        const std::string root = work.root.string();
        Strings environment{"HOME=" + root, "CFFIXED_USER_HOME=" + root, "TMPDIR=" + root + "/",
                            "PATH=/usr/bin:/bin", "LANG=en_US.UTF-8", "SAL_DISABLE_OPENCL=1",
                            "PYTHONDONTWRITEBYTECODE=1"};
        auto argv = arguments(command);
        auto env = arguments(environment);
        posix_spawn_file_actions_t files;
        posix_spawnattr_t attributes;
        const Failure unavailable{ErrorId::HelperUnavailable, "Cannot launch the embedded document renderer."};
        if (posix_spawn_file_actions_init(&files)) throw unavailable;
        if (posix_spawnattr_init(&attributes)) {
            posix_spawn_file_actions_destroy(&files);
            throw unavailable;
        }
        const bool failed =
            posix_spawnattr_setflags(&attributes, POSIX_SPAWN_SETPGROUP | POSIX_SPAWN_CLOEXEC_DEFAULT) ||
            posix_spawnattr_setpgroup(&attributes, 0) ||
            posix_spawn_file_actions_addchdir(&files, root.c_str()) ||
            posix_spawn_file_actions_addopen(&files, 0, "/dev/null", O_RDONLY, 0) ||
            posix_spawn_file_actions_addopen(&files, 1, "/dev/null", O_WRONLY, 0) ||
            posix_spawn_file_actions_adddup2(&files, 1, 2) ||
            (channel >= 0 && (posix_spawn_file_actions_adddup2(&files, channel, 3) ||
                              posix_spawn_file_actions_adddup2(&files, channel, 4))) ||
            posix_spawn(&pid, argv.front(), &files, &attributes, argv.data(), env.data());
        posix_spawnattr_destroy(&attributes);
        posix_spawn_file_actions_destroy(&files);
        if (failed) throw unavailable;
    }

    Child(const Child&) = delete;
    Child& operator=(const Child&) = delete;
    ~Child() {
        if (pid > 0) {
            kill(-pid, SIGKILL);
            while (waitpid(pid, nullptr, 0) < 0 && errno == EINTR) {}
        }
    }

    void check() const {
        check_cancelled();
        if (Clock::now() >= deadline) throw Failure{ErrorId::PreviewFailed, "Document rendering timed out."};
    }

    void wait() {
        int status = 0;
        for (;;) {
            check();
            const auto result = waitpid(pid, &status, WNOHANG);
            if (result == pid) {
                pid = -1;
                if (WIFEXITED(status) && WEXITSTATUS(status) == 0) return;
                break;
            }
            if (result < 0 && errno != EINTR) break;
            std::this_thread::sleep_for(std::chrono::milliseconds(5));
        }
        throw Failure{ErrorId::PreviewFailed, "The embedded document renderer failed."};
    }
};

// Chromium's debugging pipe uses descriptors 3 and 4 with NUL-delimited JSON.
// Use a private local channel so no debugging port or browser profile is exposed.
class Browser {
    Descriptor local{-1}, remote{-1};
    std::string pending;
    int sequence = 0;
    std::string session;

    static constexpr auto disconnected = "Chromium stopped before it finished printing.";

    void ready(const Child& child, short events) const {
        pollfd descriptor{local.fd, events, 0};
        for (;;) {
            child.check();
            const int status = poll(&descriptor, 1, 100);
            if (status > 0 && (descriptor.revents & events)) return;
            if (status == 0 || (status < 0 && errno == EINTR)) continue;
            throw Failure{ErrorId::PreviewFailed, disconnected};
        }
    }

    Json call(const Child& child, const char* method, Json params = Json::object()) {
        Json request{{"id", ++sequence}, {"method", method}};
        request["params"] = std::move(params);
        if (!session.empty()) request["sessionId"] = session;
        const auto data = request.dump();
        const std::size_t length = data.size() + 1;
        for (std::size_t offset = 0; offset < length;) {
            ready(child, POLLOUT);
            const auto n = write(local.fd, data.c_str() + offset, length - offset);
            if (n < 0 && (errno == EINTR || errno == EAGAIN)) continue;
            if (n <= 0) throw Failure{ErrorId::PreviewFailed, disconnected};
            offset += n;
        }
        for (;;) {
            auto end = pending.find('\0');
            if (end == std::string::npos) {
                ready(child, POLLIN);
                char chunk[65536];
                const auto n = read(local.fd, chunk, sizeof(chunk));
                if (n < 0 && (errno == EINTR || errno == EAGAIN)) continue;
                if (n <= 0) throw Failure{ErrorId::PreviewFailed, disconnected};
                pending.append(chunk, n);
                continue;
            }
            auto reply = Json::parse(pending.begin(), pending.begin() + end, nullptr, false);
            pending.erase(0, end + 1);
            if (!reply.is_object()) throw Failure{ErrorId::PreviewFailed, "Invalid Chromium response."};
            if (reply.value("id", 0) != sequence) continue;
            if (!reply.contains("result")) throw Failure{ErrorId::PreviewFailed, std::string("Chromium failed at ") + method + "."};
            return std::move(reply.at("result"));
        }
    }

public:
    Browser() {
        int channels[2];
        const Failure failed{ErrorId::HelperUnavailable, "Cannot create the private Chromium channel."};
        if (socketpair(AF_UNIX, SOCK_STREAM, 0, channels)) throw failed;
        local.fd = channels[0];
        remote.fd = channels[1];
        int yes = 1;
        if (setsockopt(local.fd, SOL_SOCKET, SO_NOSIGPIPE, &yes, sizeof(yes)) ||
            fcntl(local.fd, F_SETFL, O_NONBLOCK) < 0) throw failed;
    }

    void print(const Workspace& work, std::string html, Integer lastPage) {
        const auto binary = runtime_root("__chromium") / "chrome-headless-shell-mac-arm64/chrome-headless-shell";
        Child child(work, {binary.string(), "--remote-debugging-pipe", "--no-first-run", "--disable-gpu",
                           "--user-data-dir=" + (work.root / "profile").string(), "--disable-background-networking",
                           "--disable-sync", "--disable-component-update", "--disable-extensions",
                           "--disable-domain-reliability", "--host-resolver-rules=MAP * ~NOTFOUND",
                           "--no-proxy-server", "--disable-default-apps"}, remote.fd);
        close(std::exchange(remote.fd, -1));

        auto target = call(child, "Target.createTarget", {{"url", "about:blank"}});
        auto attached = call(child, "Target.attachToTarget", {{"targetId", target.at("targetId")}, {"flatten", true}});
        session = attached.at("sessionId").get<std::string>();
        // Fail closed before supplying any user content. The page has no file origin.
        call(child, "Emulation.setScriptExecutionDisabled", {{"value", true}});
        call(child, "Network.enable");
        call(child, "Network.setBlockedURLs", {{"urls", {"http:*", "https:*", "file:*", "ftp:*", "ws:*", "wss:*"}}});
        call(child, "Network.emulateNetworkConditions",
             {{"offline", true}, {"latency", 0}, {"downloadThroughput", 0}, {"uploadThroughput", 0}});
        auto frames = call(child, "Page.getFrameTree");
        Json content{{"frameId", frames.at("frameTree").at("frame").at("id")}};
        content["html"] = std::move(html);
        call(child, "Page.setDocumentContent", std::move(content));
        Json settings{{"printBackground", true}, {"preferCSSPageSize", true},
                      {"displayHeaderFooter", false}, {"transferMode", "ReturnAsStream"}};
        // Skip later pages. Chromium clamps the end to the actual page count, so
        // PDFium can still report that count when the requested page is missing.
        if (lastPage < std::numeric_limits<int>::max()) settings["pageRanges"] = "1-" + std::to_string(lastPage);
        auto pdf = call(child, "Page.printToPDF", std::move(settings));
        const auto stream = pdf.at("stream");
        const Failure failed{ErrorId::PreviewFailed, "Cannot save the printable Chromium document."};
        Descriptor file(open((work.root / "document.pdf").c_str(), O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600));
        if (file.fd < 0) throw failed;
        for (;;) {
            @autoreleasepool {
                auto part = call(child, "IO.read", {{"handle", stream}, {"size", 262144}});
                const auto& encoded = part.at("data").get_ref<const std::string&>();
                if (!encoded.empty()) {
                    NSData* chunk = [[NSData alloc] initWithBase64EncodedString:
                                     [NSString stringWithUTF8String:encoded.c_str()] options:0];
                    if (!chunk || !part.value("base64Encoded", false)) throw failed;
                    write_bytes(file.fd, {static_cast<const char*>(chunk.bytes), chunk.length});
                }
                if (part.value("eof", false)) break;
            }
        }
        if (close(std::exchange(file.fd, -1))) throw failed;
        session.clear();
        call(child, "Browser.close");
        child.wait();
    }
};

}

void print_html(const Workspace& work, std::string html, Integer lastPage) {
    Browser{}.print(work, std::move(html), lastPage);
}

void print_office(const Workspace& work, Text bytes, Text extension) {
    const auto profile = work.root / "profile";
    fs::create_directories(profile / "user");
    write_file(profile / "user/registrymodifications.xcu", R"xml(<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting">
<prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop>
<prop oor:name="DisableActiveContent" oor:op="fuse"><value>true</value></prop>
<prop oor:name="DisablePythonRuntime" oor:op="fuse"><value>true</value></prop>
<prop oor:name="BlockUntrustedRefererLinks" oor:op="fuse"><value>true</value></prop>
</item>
</oor:items>)xml");
    const auto source = work.root / ("document." + std::string(extension));
    write_file(source, bytes);
    NSURL* url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:profile.c_str()] isDirectory:YES];
    const auto app = runtime_root("__office") / "LibreOffice.app/Contents/MacOS/soffice";
    constexpr auto policy = R"sb((version 1)
(allow default)
(deny network-outbound (remote ip "*:*"))
(deny network-inbound (local ip "*:*"))
(deny file-read-data (require-all (require-any (subpath "/Users") (subpath "/Volumes"))
                                 (require-not (subpath (param "WORK")))))
(deny file-write* (require-not (require-any (subpath (param "WORK")) (literal "/dev/null"))))
; LibreOffice checks /tmp for writability before creating its per-profile Unix socket.
(allow file-write-data (literal "/private/tmp"))
(allow file-write-create file-write-unlink (regex #"^/private/tmp/OSL_PIPE_[0-9]+_SingleOfficeIPC_[0-9a-fA-F]+$"))
)sb";
    Child office(work, {"/usr/bin/sandbox-exec", "-D", "WORK=" + work.root.string(), "-p", policy,
                        app.string(), "-env:UserInstallation=" + std::string(url.absoluteString.UTF8String),
                        "--headless", "--nologo", "--nodefault", "--norestore", "--nofirststartwizard",
                        "--convert-to", "pdf", "--outdir", work.root.string(), source.string()});
    office.wait();
}

}
