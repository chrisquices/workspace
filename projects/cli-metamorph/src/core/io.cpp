#include "mm.hpp"
#include <CommonCrypto/CommonDigest.h>
#include <array>
#include <ctime>
#include <fcntl.h>
#include <sys/xattr.h>

namespace mm {
using Bytes = std::array<unsigned char,CC_SHA256_DIGEST_LENGTH>;
static string hex(const Bytes &bytes) {
    string result;
    for (unsigned char c : bytes) {
        result += "0123456789abcdef"[c >> 4];
        result += "0123456789abcdef"[c & 15];
    }
    return result;
}

string sha256(string_view text) {
    if (text.size() > UINT32_MAX) limit("extract");
    Bytes hash;
    CC_SHA256(text.data(), static_cast<CC_LONG>(text.size()), hash.data());
    return hex(hash);
}

static void readExact(int fd, off_t pos, char *data, size_t count) {
    while (count) {
        checkCancel();
        ssize_t n = pread(fd, data, count, pos);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) throw Error{3,"source_changed","open","The input could not be read consistently.",{},true};
        count -= n;
        data += n;
        pos += n;
    }
}

string readAt(int fd, off_t pos, size_t length) {
    string bytes(length,'\0');
    readExact(fd,pos,bytes.data(),length);
    return bytes;
}

void writeAll(int fd, string_view bytes) {
    while (!bytes.empty()) {
        checkCancel();
        ssize_t n = write(fd,bytes.data(),bytes.size());
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) writeError("write_failed");
        bytes.remove_prefix(n);
    }
}

template<class Sink>
static void stream(int fd, off_t pos, off_t count, Sink sink) {
    if (count < 0 || pos < 0) writeError();
    string buffer(std::min<off_t>(count,256*1024),'\0');
    while (count) {
        size_t size = std::min<off_t>(count,buffer.size());
        readExact(fd,pos,buffer.data(),size);
        sink(string_view(buffer.data(),size));
        pos += size;
        count -= size;
    }
}

void copyBytes(int src, int dst, off_t start, off_t count) {
    stream(src,start,count,[&](string_view block){writeAll(dst,block);});
}

string digestRange(int fd, off_t start, off_t count) {
    Bytes result;
    CC_SHA256_CTX ctx;
    CC_SHA256_Init(&ctx);
    stream(fd,start,count,[&](string_view block){CC_SHA256_Update(&ctx,block.data(),CC_LONG(block.size()));});
    CC_SHA256_Final(result.data(),&ctx);
    return hex(result);
}

string revision(const struct stat &s) {
    auto timeKey = [](timespec t) { return std::to_string(t.tv_sec)+"."+std::to_string(t.tv_nsec); };
    return sha256(std::to_string(s.st_dev)+":"+std::to_string(s.st_ino)+":"+
                  std::to_string(s.st_size)+":"+timeKey(s.st_mtimespec)+":"+timeKey(s.st_ctimespec));
}

bool sameFile(const struct stat &a, const struct stat &b) {
    return a.st_ino == b.st_ino && a.st_dev == b.st_dev;
}

void localPath(const string &path) {
    auto pos = path.find("://");
    if (path.empty() || !utf8(path) || path.find('\0') != string::npos ||
        (pos != string::npos && path.find('/') > pos && path.substr(0,pos).find(':') == string::npos) ||
        path.starts_with("file:") || path.starts_with("data:"))
        invalid("Expected a local UTF-8 path.");
}

Input::Input(string name) : path(std::move(name)) {
    localPath(path);
    struct stat before{};
    if (lstat(path.c_str(),&before)==0 && !S_ISREG(before.st_mode))
        throw Error{3,"not_regular","open","Expected a regular file without a symlink."};
    fd = Fd(open(path.c_str(),O_RDONLY|O_NONBLOCK|O_NOFOLLOW|O_CLOEXEC));
    if (fd < 0 || fstat(fd,&st)) {
        if (errno == ENOENT || errno == ENOTDIR)
            throw Error{3,"not_found","open","The input file was not found."};
        if (errno != ELOOP) throw Error{3,"permission_denied","open","Cannot open this input."};
    }
    if (fd < 0 || !S_ISREG(st.st_mode))
        throw Error{3,"not_regular","open","Expected a regular file without a symlink."};
    if (!sameFile(before,st))
        throw Error{3,"source_changed","open","The source changed during processing.",{},true};
}

void Input::check() const {
    struct stat real{}, binding{};
    if (fstat(fd,&real) || lstat(path.c_str(),&binding) || !sameFile(binding,real) ||
        revision(real) != revision(st) || revision(binding) != revision(st))
        throw Error{3,"source_changed","open","The source changed during processing.",{},true};
}

string Input::contents(size_t max) const {
    if (st.st_size < 0 || uint64_t(st.st_size) > max) limit();
    auto bytes = readAt(fd,0,st.st_size);
    check();
    return bytes;
}

string Input::extension() const {
    string ext = fs::path(path).extension().string();
    return ext.size() > 1 ? lower(ext.substr(1)) : "";
}

static string iso(timespec ts) {
    std::tm t{};
    if (!gmtime_r(&ts.tv_sec,&t)) return {};
    char prefix[32], suffix[32];
    if (!strftime(prefix,sizeof(prefix),"%Y-%m-%dT%H:%M:%S",&t)) return {};
    snprintf(suffix,sizeof(suffix),".%09ldZ",ts.tv_nsec);
    return string(prefix)+suffix;
}

J Input::facts(J &record) const {
    char mode[8];
    snprintf(mode,sizeof(mode),"%04o",st.st_mode & 07777);
    J result = {{"name",fs::path(path).filename().string()},{"size_bytes",st.st_size},
                {"permissions",mode},{"uid",st.st_uid},{"gid",st.st_gid},{"links",st.st_nlink},
                {"modified_at",iso(st.st_mtimespec)},{"changed_at",iso(st.st_ctimespec)},
                {"accessed_at",iso(st.st_atimespec)},{"extended_attributes",J::array()}};
    if (!extension().empty()) result["extension"] = extension();
    if (st.st_birthtimespec.tv_sec) result["created_at"] = iso(st.st_birthtimespec);
    ssize_t size = flistxattr(fd,nullptr,0,0);
    if (size < 0 && errno != ENOTSUP) warn(record,"permission_denied","open","file.extended_attributes");
    if (size > ssize_t(MiB)) warn(record,"resource_limit","open","file.extended_attributes");
    if (size > 0 && size <= ssize_t(MiB)) {
        string names(size,'\0');
        if (flistxattr(fd,names.data(),size,0) != size) {
            warn(record,"source_changed","open","file.extended_attributes");
            return result;
        }
        size_t budget = MiB;
        for (size_t i=0; i<names.size();) {
            size_t end = names.find('\0',i);
            if (end == string::npos) break;
            string name = names.substr(i,end-i);
            i = end+1;
            if (!utf8(name)) { warn(record,"invalid_metadata","open","file.extended_attributes"); continue; }
            auto len = fgetxattr(fd,name.c_str(),nullptr,0,0,0);
            J attr = {{"name",name}};
            if (len < 0) warn(record,"permission_denied","open","file.extended_attributes");
            else {
                attr["size_bytes"] = len;
                bool text = false;
                if (size_t(len) <= budget && name != "com.apple.ResourceFork") {
                    string value(len,'\0');
                    if (fgetxattr(fd,name.c_str(),value.data(),len,0,0) == len && utf8(value) &&
                        !value.starts_with("bplist") && std::none_of(value.begin(),value.end(),
                        [](unsigned char c){return c < 32 && c!='\n' && c!='\t' && c!='\r';})) {
                        attr["value"] = value;
                        attr["encoding"] = "utf-8";
                        budget -= len;
                        text = true;
                    }
                }
                if (!text) attr["binary"] = true;
            }
            result["extended_attributes"].push_back(std::move(attr));
        }
    }
    return result;
}
}
