import CoreServices
import Foundation

/// One recursive stream for the library. All delivery and teardown happen on the main queue.
final class FolderMonitor {
    private var stream: FSEventStreamRef?
    private let changed: () -> Void

    init?(root: URL, changed: @escaping () -> Void) {
        self.changed = changed
        var context = FSEventStreamContext(version: 0, info: Unmanaged.passUnretained(self).toOpaque(),
                                           retain: nil, release: nil, copyDescription: nil)
        let callback: FSEventStreamCallback = { _, info, _, _, _, _ in
            guard let info else { return }
            Unmanaged<FolderMonitor>.fromOpaque(info).takeUnretainedValue().changed()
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
