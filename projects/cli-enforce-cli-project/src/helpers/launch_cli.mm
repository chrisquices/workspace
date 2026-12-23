#import <Foundation/Foundation.h>
#import <Security/Security.h>
#include "project.hpp"
#include <signal.h>

namespace cli {
bool validSignature(const Path &path) {
    NSURL *url = [NSURL fileURLWithFileSystemRepresentation:path.c_str() isDirectory:NO relativeToURL:nil];
    SecStaticCodeRef code = nullptr;
    if (SecStaticCodeCreateWithPath((__bridge CFURLRef)url, kSecCSDefaultFlags, &code) != errSecSuccess)
        return false;
    OSStatus status =
        SecStaticCodeCheckValidity(code, kSecCSStrictValidate | kSecCSCheckAllArchitectures, nullptr);
    CFRelease(code);
    return status == errSecSuccess;
}
namespace {
struct PrivateFolder {
    Path path;
    PrivateFolder() {
        string name = (fs::temp_directory_path() / "cli-project-XXXXXX").string();
        if (!mkdtemp(name.data()))
            throw runtime_error("Cannot create temporary directory.");
        path = name;
    }
    ~PrivateFolder() {
        error_code ec;
        fs::remove_all(path, ec);
    }
};
struct Capture {
    FILE *stream = tmpfile();
    Capture() {
        if (!stream)
            throw runtime_error("Cannot capture CLI response.");
    }
    ~Capture() { fclose(stream); }
    NSFileHandle *handle() {
        return [[NSFileHandle alloc] initWithFileDescriptor:fileno(stream) closeOnDealloc:NO];
    }
    string contents() {
        rewind(stream);
        string value;
        char buf[16384];
        while (size_t n = fread(buf, 1, sizeof buf, stream)) {
            if (value.size() + n > 16777216)
                throw Invalid("CLI response exceeds 16 MiB.");
            value.append(buf, n);
        }
        return value;
    }
};
}
Output launch(const Path &binary, const string &arg, bool isolated) {
    @autoreleasepool {
        optional<PrivateFolder> temp;
        auto path = binary;
        if (isolated) {
            temp.emplace();
            path = temp->path / binary.filename();
            fs::copy_file(binary, path);
        }
        Capture out, err;
        NSTask *task = [[NSTask alloc] init];
        task.executableURL = [NSURL fileURLWithFileSystemRepresentation:path.c_str()
                                                            isDirectory:NO
                                                          relativeToURL:nil];
        if (isolated)
            task.currentDirectoryURL = [task.executableURL URLByDeletingLastPathComponent];
        task.arguments = @[ [NSString stringWithUTF8String:arg.c_str()] ];
        task.standardInput = [NSFileHandle fileHandleWithNullDevice];
        task.standardOutput = out.handle();
        task.standardError = err.handle();
        auto done = dispatch_semaphore_create(0);
        task.terminationHandler = ^(NSTask *) {
          dispatch_semaphore_signal(done);
        };
        NSError *error = nil;
        if (![task launchAndReturnError:&error])
            throw runtime_error(error.localizedDescription.UTF8String);
        if (dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 60 * NSEC_PER_SEC))) {
            if (task.running)
                kill(task.processIdentifier, SIGKILL);
            [task waitUntilExit];
            throw Invalid("CLI timed out after 60 seconds.");
        }
        if (task.terminationReason != NSTaskTerminationReasonExit)
            throw Invalid("CLI terminated by a signal.");
        return {task.terminationStatus, out.contents(), err.contents()};
    }
}
}
