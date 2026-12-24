#include "edit.hpp"
#include <copyfile.h>
#include <fcntl.h>
#include <sys/acl.h>
#include <sys/mount.h>
#include <sys/stdio.h>
#include <sys/xattr.h>

namespace mm {
namespace {
struct stat status(int fd) {
    struct stat st{};
    if (fstat(fd,&st)) writeError("write_failed");
    return st;
}

map<string,string> attributes(int fd) {
    map<string,string> result;
    auto n=flistxattr(fd,nullptr,0,0);
    if (n<0 && errno==ENOTSUP) return result;
    if (n<0 || size_t(n)>MiB) writeError("write_conflict");
    string names(n,0);
    if (flistxattr(fd,names.data(),n,0)!=n) writeError("write_conflict");
    for (size_t pos=0; pos<names.size();) {
        auto end=names.find('\0',pos);
        if (end==names.npos) writeError();
        string name=names.substr(pos,end-pos);
        ssize_t size=fgetxattr(fd,name.c_str(),nullptr,0,0,0);
        if (size<0) writeError("write_conflict");
        if (name=="com.apple.ResourceFork") {
            if (uint64_t(size)>UINT32_MAX) writeError("write_conflict");
            for (ssize_t offset=0;offset<size;) {
                string block(std::min<ssize_t>(size-offset,256*1024),0);
                ssize_t read=fgetxattr(fd,name.c_str(),block.data(),block.size(),uint32_t(offset),0);
                if (read!=ssize_t(block.size())) writeError("write_conflict");
                result[name]+=sha256(block);
                offset+=read;
            }
        } else {
            if (size>ssize_t(16*MiB)) writeError("write_conflict");
            string bytes(size,0);
            if (fgetxattr(fd,name.c_str(),bytes.data(),bytes.size(),0,0)!=size) writeError("write_conflict");
            result[name]=sha256(bytes);
        }
        pos=end+1;
    }
    return result;
}

string acl(int fd) {
    auto value=acl_get_fd_np(fd,ACL_TYPE_EXTENDED);
    if (!value) {
        if (errno==ENOENT || errno==ENOTSUP) return {};
        writeError("write_conflict");
    }
    ssize_t n=0;
    auto bytes=acl_to_text(value,&n);
    acl_free(value);
    if (!bytes) writeError("write_conflict");
    string result(bytes,n);
    acl_free(bytes);
    return result;
}

void preserve(int fd,const Input &source) {
    auto &s=source.st;
    auto dest=status(fd);
    if (s.st_mode&(S_ISUID|S_ISGID)) writeError("write_conflict");
    if ((dest.st_uid!=s.st_uid || dest.st_gid!=s.st_gid) && fchown(fd,s.st_uid,s.st_gid))
        writeError("write_conflict");
    if (fcopyfile(source.fd,fd,nullptr,COPYFILE_ACL|COPYFILE_XATTR) || fchmod(fd,s.st_mode&0777))
        writeError("write_conflict");
    dest=status(fd);
    if (dest.st_uid!=s.st_uid || dest.st_gid!=s.st_gid || (dest.st_mode&07777)!=(s.st_mode&07777) ||
        attributes(source.fd)!=attributes(fd) || acl(source.fd)!=acl(fd)) writeError("write_conflict");
}
}

const Input &Plan::hold(const string &path) {
    inputs.push_back(std::make_unique<Input>(path));
    return *inputs.back();
}

void Plan::check() const {for (auto &file : inputs) file->check();}

void checkOutputExtension(const string &out,const string &format,const string &source) {
    if (out.empty()) return;
    auto suffix=lower(fs::path(out).extension().string());
    if (suffix.empty()) return;
    auto ext=suffix.substr(1);
    if (lower(format)==ext) return;
    if (source==ext && !oneOf(ext,{"jpg","jpeg","jpe","jfif","png","apng","avif","heif","heic",
        "gif","tif","tiff","webp","mp3","mp4","m4a","flac","wav","ogg","opus","mov","mkv","webm",
        "pdf","docx","zip","json","txt","exe"})) return;
    if (format=="JPEG" && oneOf(ext,{"jpg","jpeg","jpe","jfif"})) return;
    if (format=="TIFF" && ext=="tif") return;
    if (format=="PNG" && ext=="apng") return;
    if (format=="text" && oneOf(ext,{"txt","md","log","csv","utf8"})) return;
    if (format=="JSON" && ext=="json") return;
    fieldError("unsupported_operation","output","The destination extension would misrepresent the format.");
}

Fd scratchFile() {
    char name[]="/private/tmp/metamorph-data.XXXXXXXX";
    Fd file(mkstemp(name));
    if (file<0 || unlink(name)) writeError("write_failed");
    return file;
}

Output::Output(const string &out,bool replace):replacing(replace) {
    localPath(out);
    fs::path dest(out);
    parent=dest.has_parent_path()?dest.parent_path().string():".";
    name=dest.filename().string();
    if (name.empty() || name=="." || name=="..") writeError("output_exists");
    dir=Fd(open(parent.c_str(),O_DIRECTORY|O_NOFOLLOW|O_RDONLY|O_CLOEXEC));
    struct statfs fsInfo{};
    if (dir<0 || fstat(dir,&parentStat) || fstatfs(dir,&fsInfo) ||
        !(fsInfo.f_flags&MNT_LOCAL) || fsInfo.f_flags&MNT_RDONLY ||
        faccessat(dir,".",W_OK|X_OK,0)) writeError("write_conflict");
    checkParent();
}

void Output::checkParent() const {
    struct stat binding{};
    if (lstat(parent.c_str(),&binding) || !sameFile(binding,parentStat)) writeError("write_conflict");
    if (!replacing) {
        if (!fstatat(dir,name.c_str(),&binding,AT_SYMLINK_NOFOLLOW)) writeError("output_exists");
        if (errno!=ENOENT) writeError("write_conflict");
    }
}

void Output::create(off_t size) {
    struct statfs volume{};
    if (fstatfs(dir,&volume) || __int128(volume.f_bavail)*volume.f_bsize<size) writeError("write_failed");
    checkParent();
    for (int tryCount=0;tryCount<16;++tryCount) {
        auto candidate=".metamorph-"+std::to_string(arc4random())+"-"+std::to_string(arc4random());
        if (!mkdirat(dir,candidate.c_str(),0700)) {temp=candidate;break;}
        if (errno!=EEXIST) break;
    }
    if (temp.empty()) writeError("write_failed");
    stageDir=Fd(openat(dir,temp.c_str(),O_DIRECTORY|O_RDONLY|O_NOFOLLOW|O_CLOEXEC));
    if (stageDir<0) writeError("write_failed");
    auto st=status(stageDir);
    if (st.st_uid!=geteuid() || (st.st_mode&0777)!=0700) writeError("write_conflict");
    fd=Fd(openat(stageDir,"data",O_RDWR|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC,0600));
    if (fd<0) writeError("write_failed");
    path=(fs::path(parent)/temp/"data").string();
}

Output::~Output() {
    if (stageDir>=0) {
        if (fd>=0) {
            struct stat expected{},actual{};
            if (!fstat(fd,&expected) && !fstatat(stageDir,"data",&actual,AT_SYMLINK_NOFOLLOW) &&
                sameFile(expected,actual)) unlinkat(stageDir,"data",0);
        }
        struct stat expected{},actual{};
        if (!fstat(stageDir,&expected) && !fstatat(dir,temp.c_str(),&actual,AT_SYMLINK_NOFOLLOW) &&
            sameFile(expected,actual)) unlinkat(dir,temp.c_str(),AT_REMOVEDIR);
    }
}

string Output::publish(const Input &original,const Plan *plan) {
    if (plan) preserve(fd,original);
    if (fsync(fd)) writeError("write_failed");
    auto staged=status(fd);
    struct stat actual{};
    if (staged.st_nlink!=1 || fstatat(stageDir,"data",&actual,AT_SYMLINK_NOFOLLOW) || !sameFile(staged,actual))
        writeError("write_conflict");
    checkParent();
    if (plan) plan->check();
    original.check();
    if (replacing && (!writableInPlace(original) || fstatat(dir,name.c_str(),&actual,AT_SYMLINK_NOFOLLOW) ||
                      !sameFile(original.st,actual))) writeError("write_conflict");
    checkCancel();
    int rc=replacing?renameat(stageDir,"data",dir,name.c_str()):
                     renameatx_np(stageDir,"data",dir,name.c_str(),RENAME_EXCL);
    if (rc) writeError(errno==EEXIST?"output_exists":"publication_failed");

    // A receipt is safe only after the directory has acknowledged publication.
    // Any failure from this point requires the caller to reread the target.
    struct stat finalStat{};
    if ((fsync(dir) && errno!=EINVAL && errno!=ENOTSUP) || fstat(fd,&finalStat) ||
        fstatat(dir,name.c_str(),&actual,AT_SYMLINK_NOFOLLOW) || !sameFile(staged,actual) ||
        !sameFile(actual,finalStat) || lstat(parent.c_str(),&actual) || !sameFile(parentStat,actual))
        writeError("commit_uncertain");
    return revision(finalStat);
}

void extractResource(Runtime &runtime,const Input &file,const Model &model,const string &field,
                     const J &descriptor,int output) {
    auto path=pathOf(field);
    if (!allowed(model,field,&descriptor).has("extract")) fieldError("unsupported_operation",field);
    size_t index=path.back().index;
    auto start=lseek(output,0,SEEK_CUR);
    if (start<0) writeError("write_failed");
    try {
        if (path.front().key=="artwork")
            runtime.run("tags",{"extract",model.format},file.fd,output,-1,J{{"index",index}});
        else runtime.run("perl",{"export",std::to_string(index)},file.fd,output);
    } catch (const Error &e) {
        if (e.exit==130 || e.code=="package_invalid") throw;
        writeError();
    }
    auto length=status(output).st_size-start;
    if (length<0 || length!=descriptor.at("size_bytes").get<off_t>() ||
        digestRange(output,start,length)!=str(descriptor,"sha256")) writeError();
    file.check();
}
}
