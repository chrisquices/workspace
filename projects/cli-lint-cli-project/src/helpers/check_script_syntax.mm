#import <Foundation/Foundation.h>
#include "check_script_syntax.hpp"

namespace cli {
string bashSyntaxError(const Path &path) {
    @autoreleasepool {
        NSTask *task = [NSTask new];
        task.executableURL = [NSURL fileURLWithPath:@"/bin/bash"];
        task.environment = @{};
        task.arguments = @[@"-n", @"--", @(path.c_str())];
        task.standardInput = NSFileHandle.fileHandleWithNullDevice;
        task.standardOutput = NSFileHandle.fileHandleWithNullDevice;
        NSPipe *errors = [NSPipe pipe];
        task.standardError = errors;
        if (![task launchAndReturnError:nullptr])
            return "Cannot start /bin/bash to check build.sh.";
        NSData *data = [errors.fileHandleForReading readDataToEndOfFile];
        [task waitUntilExit];
        if (task.terminationStatus == 0)
            return {};
        NSString *detail = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        return string("Check build.sh with /bin/bash -n. ") + (detail.UTF8String ?: "");
    }
}
}
