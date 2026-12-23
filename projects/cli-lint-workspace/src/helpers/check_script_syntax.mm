#import <Foundation/Foundation.h>
#include "check_script_syntax.hpp"

namespace workspace {
std::string pythonSyntaxError(const Path &path) {
    @autoreleasepool {
        NSTask *task = [NSTask new];
        task.executableURL = [NSURL fileURLWithPath:@"/usr/bin/env"];
        NSString *check = @"import sys\n"
                           "path = sys.argv[1]\n"
                           "with open(path, 'rb') as source:\n"
                           "    compile(source.read(), path, 'exec', dont_inherit=True)";
        task.arguments = @[@"python3", @"-I", @"-S", @"-B", @"-c", check, @(path.c_str())];
        task.standardInput = NSFileHandle.fileHandleWithNullDevice;
        task.standardOutput = NSFileHandle.fileHandleWithNullDevice;
        NSPipe *errors = [NSPipe pipe];
        task.standardError = errors;
        if (![task launchAndReturnError:nullptr])
            return "Cannot start the Python syntax check.";
        NSData *data = [errors.fileHandleForReading readDataToEndOfFile];
        [task waitUntilExit];
        if (task.terminationStatus == 0)
            return {};
        NSString *detail = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        return std::string("Check this script with python3. ") + (detail.UTF8String ?: "");
    }
}
}
