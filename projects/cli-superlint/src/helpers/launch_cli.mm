#import <Foundation/Foundation.h>
#import <Security/Security.h>
#include "project.hpp"
#include <signal.h>
#include <fcntl.h>
#include <cerrno>
#include <chrono>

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
PrivateFolder::PrivateFolder() {
    string name = (fs::temp_directory_path() / "cli-project-XXXXXX").string();
    if (!mkdtemp(name.data()))
        throw runtime_error("Cannot create temporary directory.");
    path = name;
}
PrivateFolder::~PrivateFolder() {
    error_code ec;
    fs::remove_all(path, ec);
}
namespace {
struct Capture {
    NSPipe *pipe = [NSPipe pipe];
    string value;
    int fd;
    Capture() {
        fd = pipe.fileHandleForReading.fileDescriptor;
        if (!pipe || fcntl(fd, F_SETFL, O_NONBLOCK) == -1)
            throw runtime_error("Cannot capture CLI response.");
    }
    void drain() {
        char buffer[16384];
        for (;;) {
            checkCancellation();
            auto n = ::read(fd, buffer, sizeof buffer);
            if (n == 0 || (n < 0 && errno == EAGAIN))
                return;
            if (n < 0) {
                if (errno == EINTR)
                    continue;
                throw runtime_error("Cannot read CLI response.");
            }
            if (size_t(n) > maxOutputBytes - value.size())
                throw Invalid("CLI output stream exceeds " + to_string(maxOutputBytes) + " bytes.");
            value.append(buffer, n);
        }
    }
};
}
Output Project::launch(const Strings &args, bool isolated, bool session) {
    @autoreleasepool {
        auto path = binary;
        if (isolated) {
            if (!standaloneFolder) {
                auto &folder = standaloneFolder.emplace();
                fs::copy_file(binary, folder.path / binary.filename());
            }
            path = standaloneFolder->path / binary.filename();
            // A previous command must not leave dependencies for the next check.
            for (const auto &entry : fs::directory_iterator(standaloneFolder->path))
                if (entry.path() != path || !fs::is_regular_file(entry.symlink_status()))
                    throw Invalid("The standalone folder no longer contains only the executable.");
        }
        Capture out, err;
        NSTask *task = [[NSTask alloc] init];
        task.executableURL = [NSURL fileURLWithFileSystemRepresentation:path.c_str()
                                                            isDirectory:NO
                                                          relativeToURL:nil];
        if (isolated)
            task.currentDirectoryURL = [task.executableURL URLByDeletingLastPathComponent];
        NSMutableArray *arguments = [NSMutableArray array];
        for (const auto &arg : args)
            [arguments addObject:[NSString stringWithUTF8String:arg.c_str()]];
        task.arguments = arguments;
        if (session) {
            NSPipe *input = [NSPipe pipe];
            [input.fileHandleForWriting writeData:[@"{}\n" dataUsingEncoding:NSUTF8StringEncoding]];
            [input.fileHandleForWriting closeFile];
            task.standardInput = input.fileHandleForReading;
        } else {
            task.standardInput = [NSFileHandle fileHandleWithNullDevice];
        }
        task.standardOutput = out.pipe;
        task.standardError = err.pipe;
        auto done = dispatch_semaphore_create(0);
        task.terminationHandler = ^(NSTask *) {
          dispatch_semaphore_signal(done);
        };
        NSError *error = nil;
        if (![task launchAndReturnError:&error])
            throw runtime_error(error.localizedDescription.UTF8String);
        constexpr auto timeout = chrono::seconds(180);
        auto deadline = chrono::steady_clock::now() + timeout;
        try {
            for (;;) {
                out.drain();
                err.drain();
                if (chrono::steady_clock::now() >= deadline)
                    throw Invalid("CLI timed out after " + to_string(timeout.count()) + " seconds.");
                if (!dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_MSEC)))
                    break;
            }
            out.drain();
            err.drain();
        } catch (...) {
            if (task.running)
                kill(task.processIdentifier, SIGKILL);
            [task waitUntilExit];
            throw;
        }
        if (task.terminationReason != NSTaskTerminationReasonExit)
            throw Invalid("CLI terminated by a signal.");
        return {task.terminationStatus, move(out.value), move(err.value)};
    }
}
}
