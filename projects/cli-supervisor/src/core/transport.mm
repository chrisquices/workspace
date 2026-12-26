#import <Foundation/Foundation.h>
#import <CFNetwork/CFNetwork.h>
#include "supervisor.hpp"
#include <arpa/inet.h>
#include <charconv>
#include <fcntl.h>
#include <sys/file.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>

namespace supervisor {
namespace {
constexpr size_t maxBody = 1024 * 1024;
constexpr size_t maxHeaders = 16384;

string token(const fs::path& path) {
    if (!fs::exists(path)) {
        privateDirectory(path.parent_path());
        Fd out(open(path.c_str(),O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC,0600));
        require(out.value >= 0, "Cannot create the HTTP token file.");
        unsigned char bytes[32];
        arc4random_buf(bytes,sizeof bytes);
        string value;
        constexpr char hex[] = "0123456789abcdef";
        for (auto byte : bytes) {
            value += hex[byte >> 4];
            value += hex[byte & 15];
        }
        writeAll(out.value,value + "\n");
    }
    auto value = privateFile(path,true);
    while (!value.empty() && (value.back() == '\n' || value.back() == '\r')) value.pop_back();
    require(value.size() >= 32 && value.size() <= 512 &&
            all_of(value.begin(),value.end(),[](unsigned char c) { return c > 32 && c < 127; }),
            "Use a bearer token of 32 to 512 printable, non-space characters.");
    return "Bearer " + value;
}

bool sameToken(const string& given, const string& expected) {
    return given.size() == expected.size() && !timingsafe_bcmp(given.data(),expected.data(),expected.size());
}

string encode(const Json& body) {
    return body.dump(-1,' ',false,Json::error_handler_t::replace);
}

Json request(Supervisor& supervisor, Client& client, const string& line, bool http) {
    try {
        auto value = parse(line);
        if (text(value,"operation") == "subscribe") {
            fields(value,{"operation"});
            require(!http, "Use GET /events to subscribe over HTTP.");
            client.events = true;
            value["operation"] = "status";
        }
        return response(supervisor.command(value));
    } catch (const Failure& ex) {
        return error(ex.id,ex.what());
    } catch (const Json::exception&) {
        return error("invalid-request","Incorrect request fields.");
    } catch (const exception& ex) {
        return error("request-failed",ex.what());
    }
}

void respond(Client& client, const string& status, const Json& value, const string& cors = "") {
    const auto body = value.is_null() ? string{} : encode(value) + "\n";
    client.enqueue("HTTP/1.1 "+status+"\r\n"+cors+
        "Cache-Control: no-store\r\nConnection: close\r\nContent-Type: application/json\r\nContent-Length: "+
        to_string(body.size())+"\r\n\r\n"+body);
    client.closing = true;
}

// CFNetwork decodes HTTP headers. Each connection carries one request or one event stream.
void httpRequest(Client& client, Supervisor& supervisor, int port, const string& bearer, const string& origin) {
    const auto& raw = client.input;
    auto end = raw.find("\r\n\r\n");
    if (end == string::npos) {
        require(raw.size() <= maxHeaders,"Request headers too large.");
        return;
    }
    end += 4;
    require(end <= maxHeaders && raw.find('\0') >= end,"Invalid HTTP headers.");
    CFHTTPMessageRef head = CFHTTPMessageCreateEmpty(nullptr,true);
    if (!CFHTTPMessageAppendBytes(head,reinterpret_cast<const UInt8*>(raw.data()),end) ||
        !CFHTTPMessageIsHeaderComplete(head)) {
        CFRelease(head);
        throw Failure("invalid-request","Invalid HTTP headers.");
    }
    auto get = [&](CFStringRef name) -> string {
        NSString* value = CFBridgingRelease(CFHTTPMessageCopyHeaderFieldValue(head,name));
        return value ? string([value UTF8String]) : "";
    };
    auto host = get(CFSTR("Host"));
    auto auth = get(CFSTR("Authorization"));
    auto source = get(CFSTR("Origin"));
    auto length = get(CFSTR("Content-Length"));
    auto encoding = get(CFSTR("Transfer-Encoding"));
    auto type = get(CFSTR("Content-Type"));
    CFRelease(head);
    require(encoding.empty() && (host == "127.0.0.1:"+to_string(port) ||
            host == "localhost:"+to_string(port)), "Expected a local HTTP request.");
    string cors;
    if (!source.empty()) {
        if (source != origin && source != "http://" + host) {
            respond(client,"403 Forbidden",error("invalid-origin","Origin is not enabled."));
            return;
        }
        cors = "Access-Control-Allow-Origin: "+source+"\r\nVary: Origin\r\n";
    }
    const auto line = raw.substr(0,raw.find("\r\n"));
    if (line.starts_with("OPTIONS ")) {
        respond(client,"204 No Content",nullptr,cors+
                "Access-Control-Allow-Methods: GET, POST\r\nAccess-Control-Allow-Headers: Authorization, Content-Type\r\n");
        return;
    }
    if (!sameToken(auth,bearer)) {
        respond(client,"401 Unauthorized",error("unauthorized","A bearer token is required."),cors);
        return;
    }
    if (line == "GET /events HTTP/1.1") {
        client.enqueue("HTTP/1.1 200 OK\r\n"+cors+
            "Content-Type: text/event-stream\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        client.events = true;
        client.push(request(supervisor,client,R"({"operation":"status"})",true),true);
    } else if (line == "GET /status HTTP/1.1") {
        respond(client,"200 OK",request(supervisor,client,R"({"operation":"status"})",true),cors);
    } else if (line == "POST /command HTTP/1.1") {
        size_t size = 0;
        const auto number = from_chars(length.data(),length.data()+length.size(),size);
        require(!length.empty() && number.ec == errc{} && number.ptr == length.data()+length.size() &&
                size <= maxBody && (type == "application/json" || type.starts_with("application/json;")),
                "Send application/json with a valid Content-Length.");
        if (raw.size() < end + size) return;
        require(raw.size() == end + size, "Unexpected data after request.");
        auto reply = request(supervisor,client,raw.substr(end,size),true);
        respond(client,reply.at("error").is_null() ? "200 OK" : "400 Bad Request",reply,cors);
    } else {
        respond(client,"404 Not Found",error("not-found","Unknown endpoint."),cors);
    }
    client.input.clear();
}
sockaddr_un address(const fs::path& path) {
    sockaddr_un addr{};
    addr.sun_family = AF_UNIX;
    addr.sun_len = sizeof addr;
    require(path.string().size() < sizeof addr.sun_path,"Unix socket path is too long.");
    strlcpy(addr.sun_path,path.c_str(),sizeof addr.sun_path);
    return addr;
}

Fd localListener(const fs::path& path) {
    privateDirectory(path.parent_path());
    auto addr = address(path);
    struct stat st{};
    if (!lstat(addr.sun_path,&st)) {
        require(S_ISSOCK(st.st_mode) && st.st_uid == geteuid(), "The socket path is already in use.");
        Fd probe(::socket(AF_UNIX,SOCK_STREAM,0));
        probe.nonblocking();
        require(connect(probe.value,reinterpret_cast<sockaddr*>(&addr),sizeof addr) < 0 &&
                errno == ECONNREFUSED && !unlink(addr.sun_path), "Supervisor is already listening.");
    }
    Fd listener(::socket(AF_UNIX,SOCK_STREAM,0));
    require(!::bind(listener.value,reinterpret_cast<sockaddr*>(&addr),sizeof addr),
            "Cannot bind the Unix socket.");
    if (listen(listener.value,64)) {
        unlink(addr.sun_path);
        throw runtime_error("Cannot listen for connections.");
    }
    return listener;
}

// The start and last-disconnect paths take the same lock. A new client either
// connects to a live queue or creates the only listener before spawning it.
Fd connectQueue(const Launch& launch) {
    Fd lock(open(launch.config.c_str(),O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK));
    require(lock.value >= 0 && !flock(lock.value,LOCK_EX),"Cannot lock the Supervisor config.");
    auto addr = address(launch.socket);
    Fd channel(::socket(AF_UNIX,SOCK_STREAM,0));
    if (connect(channel.value,reinterpret_cast<sockaddr*>(&addr),sizeof addr)) {
        require(errno == ENOENT || errno == ECONNREFUSED,"Cannot connect to the MCP queue.");
        Config checked(readConfig(launch.config),launch.config.parent_path());
        privateDirectory(checked.logs);
        auto listener = localListener(launch.socket);
        try {
            channel.reset(::socket(AF_UNIX,SOCK_STREAM,0));
            require(!connect(channel.value,reinterpret_cast<sockaddr*>(&addr),sizeof addr),
                    "Cannot connect to the new MCP queue.");
            Fd sink(open("/dev/null",O_WRONLY | O_CLOEXEC));
            spawnBinary(executable(),{"--mcp","--config",launch.config.string(),"--user-id",launch.user},
                        listener.value,sink.value,sink.value);
        } catch (...) {
            unlink(launch.socket.c_str());
            throw;
        }
    }
    uid_t uid;
    gid_t gid;
    require(!getpeereid(channel.value,&uid,&gid) && uid == geteuid(),"Invalid Supervisor socket owner.");
    return channel;
}
}

int gateway(Launch launch) {
    launch.mcp = true;
    const auto dir = fs::canonical(launch.config.parent_path());
    privateDirectory(dir);
    const auto key = hash<string>{}(launch.config.filename().string() + '\0' + launch.user);
    launch.socket = dir / ("mcp-" + to_string(key) + ".sock");
    sockaddr_un addr{};
    socklen_t length = sizeof addr;
    if (!getsockname(STDIN_FILENO,reinterpret_cast<sockaddr*>(&addr),&length) &&
        addr.sun_family == AF_UNIX && launch.socket == addr.sun_path) {
        require(!listen(STDIN_FILENO,64),"Invalid MCP listener.");
        Supervisor(launch).run();
        return 0;
    }

    // Each MCP host owns only its stdio connection. Closing it leaves the queue
    // and other sessions alive in the independently spawned process.
    auto channel = connectQueue(launch);
    pollfd sources[] = {{STDIN_FILENO,POLLIN,0},{channel.value,POLLIN,0}};
    char bytes[32768];
    while (!stopping) {
        if (poll(sources,2,500) < 0) {
            if (errno == EINTR) continue;
            throw runtime_error("Cannot poll the MCP connection.");
        }
        for (const auto& source : sources) {
            if (!source.revents) continue;
            auto size = read(source.fd,bytes,sizeof bytes);
            if (size < 0 && (errno == EINTR || errno == EAGAIN)) continue;
            if (size <= 0) return source.fd == STDIN_FILENO && !size ? 0 : 1;
            writeAll(source.fd == STDIN_FILENO ? channel.value : STDOUT_FILENO,string(bytes,size));
        }
    }
    return 0;
}

Api::Api(const Launch& launch, const string& allowed)
    : origin(allowed), port(launch.port), mcp(launch.mcp) {
    if (port) listener.reset(::socket(AF_INET,SOCK_STREAM,0));
    else {
        listener = mcp ? Fd(STDIN_FILENO) : localListener(launch.socket);
        local = launch.socket;
    }
    require(listener.value >= 0, "Cannot open the supervisor listener.");
    listener.nonblocking();
    if (port) {
        bearer = token(launch.token);
        sockaddr_in addr{};
        addr.sin_len = sizeof addr;
        addr.sin_family = AF_INET;
        addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
        addr.sin_port = htons(port);
        int yes = 1;
        setsockopt(listener.value,SOL_SOCKET,SO_REUSEADDR,&yes,sizeof yes);
        require(!::bind(listener.value,reinterpret_cast<sockaddr*>(&addr),sizeof addr),
                "Cannot bind the loopback HTTP port.");
        require(!listen(listener.value,64),"Cannot listen for connections.");
    }
}

Api::~Api() {
    if (!local.empty()) unlink(local.c_str());
}

void Client::enqueue(const string& bytes) {
    if (socket.value < 0) return;
    // A disconnected or slow UI cannot block a worker. Its output is also on disk.
    if (output.size() + bytes.size() > 16 * maxBody) {
        socket.reset();
        return;
    }
    output += bytes;
}

void Client::push(const Json& value, bool http) {
    enqueue(http ? "data: " + encode(value) + "\n\n" : encode(value) + "\n");
}

void Client::flush() {
    if (output.empty() || socket.value < 0) return;
    auto count = write(socket.value,output.data(),output.size());
    if (count < 0 && (errno == EINTR || errno == EAGAIN)) return;
    if (count <= 0) socket.reset();
    else {
        output.erase(0,count);
        touched = Clock::now();
    }
}

void Api::receive(Client& client, Supervisor& supervisor) {
    char bytes[16384];
    auto size = read(client.socket.value,bytes,sizeof bytes);
    if (size < 0 && (errno == EINTR || errno == EAGAIN)) return;
    if (size <= 0 || (port && client.events)) {
        client.closing = true;
        return;
    }
    client.touched = Clock::now();
    client.input.append(bytes,size);
    if (port) {
        @autoreleasepool {
            try { httpRequest(client,supervisor,port,bearer,origin); }
            catch (const Failure& ex) { respond(client,"400 Bad Request",error(ex.id,ex.what())); }
        }
        return;
    }
    size_t start = 0;
    for (;;) {
        size_t end = client.input.find('\n',start);
        if (end == string::npos) break;
        if (end-start > maxBody) { client.socket.reset(); return; }
        auto line = client.input.substr(start,end-start);
        if (mcp) supervisor.mcpRequest(client,line);
        else client.push(request(supervisor,client,line,false),false);
        start = end+1;
        if (client.socket.value < 0) return;
    }
    client.input.erase(0,start);
    if (client.input.size() > maxBody) client.socket.reset();
}

void Api::watch(vector<pollfd>& descriptors) {
    if (listener.value >= 0) descriptors.push_back({listener.value,POLLIN,0});
    for (auto& c : clients) {
        short events = c.closing ? 0 : POLLIN;
        if (!c.output.empty()) events |= POLLOUT;
        descriptors.push_back({c.socket.value,events,0});
    }
}

void Api::handle(const map<int,short>& events, Supervisor& supervisor) {
    for (auto& c : clients) {
        if (auto it = events.find(c.socket.value); it != events.end()) {
            if ((it->second & POLLIN) && !c.closing) receive(c,supervisor);
            if (it->second & POLLOUT) c.flush();
            if (it->second & (POLLERR|POLLNVAL)) c.socket.reset();
            if (it->second & POLLHUP) {
                c.closing = true;
                c.flush();
            }
        }
        if (((port && !c.events) || c.closing) && elapsed(c.touched) > 15000) c.socket.reset();
        if (c.closing && c.output.empty()) c.socket.reset();
    }
    clients.remove_if([](const Client& c){return c.socket.value < 0;});
    if (listener.value < 0 || !events.contains(listener.value)) return;
    for (int i = 0; i < 32; ++i) {
        Fd fd(accept(listener.value,nullptr,nullptr));
        if (fd.value < 0) break;
        uid_t uid;
        gid_t gid;
        if (clients.size() >= 128 || (!port && (getpeereid(fd.value,&uid,&gid) || uid != geteuid()))) continue;
        fd.nonblocking();
        clients.emplace_back(exchange(fd.value,-1),++nextClient);
    }
}

void Api::broadcast(const Json& event) {
    for (auto& c : clients) if (c.events && !c.closing) c.push(event,port != 0);
}

bool Api::subscribed() const {
    return any_of(clients.begin(),clients.end(),[](const Client& c){ return c.events && !c.closing; });
}

void Api::finish() {
    listener.reset();
    for (auto& client : clients) client.closing = true;
}
bool Api::pending() const {
    return any_of(clients.begin(),clients.end(),[](const Client& c){ return !c.output.empty(); });
}

Client* Api::findClient(uint64_t number) {
    for (auto& c : clients) if (c.number == number && !c.closing) return &c;
    return nullptr;
}

void Api::sendLists(const Json& tools) {
    for (auto& c : clients) {
        for (const auto& id : c.lists) c.reply(id,{{"tools",tools}});
        c.lists.clear();
    }
}

bool Api::retire(const fs::path& config) {
    if (!clients.empty()) return false;
    Fd lock(open(config.c_str(),O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK));
    if (lock.value >= 0 && flock(lock.value,LOCK_EX | LOCK_NB)) return false;
    pollfd waiting{listener.value,POLLIN,0};
    if (poll(&waiting,1,0) != 0) return false;
    listener.reset();
    unlink(local.c_str());
    local.clear();
    return true;
}
}
