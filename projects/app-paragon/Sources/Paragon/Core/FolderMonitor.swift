import CoreServices
import Foundation

/// One recursive stream for the library. All delivery and teardown happen on the main queue.
final class FolderMonitor {
    private var stream: FSEventStreamRef?
    private let changed: (Set<String>) -> Void
    private let root: String

    init?(root: URL, changed: @escaping (Set<String>) -> Void) {
        self.root = root.path
        self.changed = changed
        var context = FSEventStreamContext(version: 0, info: Unmanaged.passUnretained(self).toOpaque(),
                                           retain: nil, release: nil, copyDescription: nil)
        let callback: FSEventStreamCallback = { _, info, count, rawPaths, flags, _ in
            guard let info else { return }
            let monitor = Unmanaged<FolderMonitor>.fromOpaque(info).takeUnretainedValue()
            let paths = rawPaths.assumingMemoryBound(to: UnsafePointer<CChar>.self)
            let rescan = FSEventStreamEventFlags(kFSEventStreamEventFlagMustScanSubDirs |
                kFSEventStreamEventFlagUserDropped | kFSEventStreamEventFlagKernelDropped |
                kFSEventStreamEventFlagRootChanged | kFSEventStreamEventFlagEventIdsWrapped)
            var changes = Set<String>()
            for i in 0..<count {
                let path = String(cString: paths[i])
                guard flags[i] & rescan == 0, path.hasPrefix(monitor.root + "/") else {
                    monitor.changed([monitor.root])
                    return
                }
                changes.insert(path)
            }
            monitor.changed(changes)
        }
        let flags = FSEventStreamCreateFlags(kFSEventStreamCreateFlagWatchRoot | kFSEventStreamCreateFlagFileEvents)
        guard let events = FSEventStreamCreate(nil, callback, &context, [root.path] as CFArray,
                                                FSEventStreamEventId(kFSEventStreamEventIdSinceNow),
                                                0.2, flags) else { return nil }
        FSEventStreamSetDispatchQueue(events, .main)
        guard FSEventStreamStart(events) else {
            FSEventStreamInvalidate(events)
            FSEventStreamRelease(events)
            return nil
        }
        stream = events
    }

    deinit {
        guard let stream else { return }
        FSEventStreamStop(stream)
        FSEventStreamInvalidate(stream)
        FSEventStreamRelease(stream)
    }
}
