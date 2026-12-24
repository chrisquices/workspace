struct Scratch {
    Path path;
    Scratch() {
        auto pattern = (Path(NSTemporaryDirectory().fileSystemRepresentation) / "lint-lib.XXXXXX").string();
        if (!mkdtemp(pattern.data())) throw runtime_error("Cannot create temporary tools directory.");
        path = pattern;
    }
    ~Scratch() { error_code ec; fs::remove_all(path, ec); }
};

static NSString *native(const Path &path) {
    return [NSString stringWithUTF8String:path.c_str()];
}

struct Output { int status; string text, diagnostics; };

static Output run(const Path &executable, NSArray<NSString *> *args, const Path &cwd, const Path &scratch) {
    NSTask *task = [NSTask new];
    task.executableURL = [NSURL fileURLWithPath:native(executable)];
    task.arguments = args;
    task.currentDirectoryURL = [NSURL fileURLWithPath:native(cwd)];
    task.environment = @{@"PATH":native(scratch), @"HOME":native(scratch),
                         @"TMPDIR":native(scratch), @"LC_ALL":@"C"};
    task.standardInput = NSFileHandle.fileHandleWithNullDevice;
    NSPipe *pipe = [NSPipe pipe];
    task.standardOutput = pipe;
    NSString *log = native(scratch / "stderr");
    if (![NSFileManager.defaultManager createFileAtPath:log contents:nil attributes:nil])
        throw runtime_error("Cannot open diagnostics file.");
    task.standardError = [NSFileHandle fileHandleForWritingAtPath:log];
    NSError *error = nil;
    if (![task launchAndReturnError:&error]) throw runtime_error(error.localizedDescription.UTF8String);
    NSData *out = [pipe.fileHandleForReading readDataToEndOfFile];
    [task waitUntilExit];
    NSData *err = [NSData dataWithContentsOfFile:log];
    return {task.terminationStatus, string((const char *)out.bytes ?: "", out.length),
            string((const char *)err.bytes ?: "", err.length)};
}

static void unpack(const Path &dir) {
    unsigned long length = 0;
    auto bytes = getsectiondata(&_mh_execute_header, "__DATA_CONST", "__tools", &length);
    auto archive = native(dir / "tools.tgz");
    if (!bytes || !length || ![[NSData dataWithBytesNoCopy:bytes length:length freeWhenDone:NO]
                                  writeToFile:archive atomically:NO])
        throw runtime_error("Cannot read embedded tools.");
    auto result = run("/usr/bin/tar", @[@"-xzf", archive], dir, dir);
    if (result.status) throw runtime_error("Cannot extract embedded tools. " + result.diagnostics);
}

static void checkHeadlessCode(Strata &project) {
    if (!project.directory("headless")) return;
    Scratch scratch;
    unpack(scratch.path);
    auto output = run(scratch.path/"node", @[native(scratch.path/"lint-headless.js")], project.root, scratch.path);
    if (output.status) throw runtime_error("ESLint failed: " + output.diagnostics);
    const auto lint = Json::parse(output.text);
    for (const auto &entry : lint.at("violations"))
        project.report["violations"].push_back(entry);
    for (const auto &entry : lint.at("errors"))
        project.report["errors"].push_back(entry);
    for (auto key : {"passed", "total"})
        project.report[key] = project.report[key].get<int>() + lint.at(key).get<int>();
}
