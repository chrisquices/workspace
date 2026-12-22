import AppKit
import UniformTypeIdentifiers

enum FileDownload {
    @MainActor
    static func save(_ paths: [[String]], in window: NSWindow) async throws -> Bool {
        guard let first = paths.first, first.count >= 3, Set(paths).count == paths.count,
              paths.allSatisfy({ $0.dropLast() == first.dropLast() }) else {
            throw CocoaError(.fileReadInvalidFileName)
        }
        let source = try Folder.source(at: first)
        let info = try source.resourceValues(forKeys: [.isDirectoryKey])
        let archive = paths.count > 1 || info.isDirectory == true
        let panel = NSSavePanel()
        panel.directoryURL = .downloadsDirectory
        panel.nameFieldStringValue = archive
            ? (paths.count > 1 ? "files.zip" : source.lastPathComponent + ".zip")
            : source.lastPathComponent
        if archive { panel.allowedContentTypes = [.zip] }
        guard await panel.beginSheetModal(for: window) == .OK, let destination = panel.url else { return false }
        try await Task.detached(priority: .userInitiated) {
            try write(paths, archive: archive, to: destination)
        }.value
        return true
    }

    private static func write(_ paths: [[String]], archive: Bool, to destination: URL) throws {
        let manager = FileManager.default
        let sources = try paths.map { try Folder.source(at: $0) }
        var relationship = FileManager.URLRelationship.other
        try manager.getRelationship(&relationship, ofDirectoryAt: Folder.root,
                                    toItemAt: destination.deletingLastPathComponent().resolvingSymlinksInPath())
        guard relationship == .other else {
            throw NSError(domain: "Paragon", code: 1, userInfo: [
                NSLocalizedDescriptionKey: "Choose a download location outside Paragon Data."
            ])
        }

        // Finish the entire export before replacing a file confirmed in the save panel.
        let previous = try? destination.resourceValues(forKeys: [.fileIdentifierKey]).fileIdentifier
        let staging = try manager.url(for: .itemReplacementDirectory, in: .userDomainMask,
                                      appropriateFor: destination, create: true)
        defer { try? manager.removeItem(at: staging) }
        let output = staging.appendingPathComponent("download")
        if archive {
            let contents = staging.appendingPathComponent("contents", isDirectory: true)
            try manager.createDirectory(at: contents, withIntermediateDirectories: false)
            for url in sources {
                try stage(url, in: contents)
            }
            let zip = Process()
            zip.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
            zip.arguments = ["-c", "-k", "--norsrc", contents.path, output.path]
            try zip.run()
            zip.waitUntilExit()
            guard zip.terminationStatus == 0 else { throw CocoaError(.fileWriteUnknown) }
        } else {
            try manager.copyItem(at: sources[0], to: output)
        }
        if let previous {
            let current = try URL(fileURLWithPath: destination.path).resourceValues(forKeys: [
                .fileIdentifierKey, .isRegularFileKey, .isSymbolicLinkKey
            ])
            guard current.isRegularFile == true, current.isSymbolicLink != true, previous == current.fileIdentifier else {
                throw CocoaError(.fileWriteFileExists)
            }
            _ = try manager.replaceItemAt(destination, withItemAt: output)
        } else {
            try manager.moveItem(at: output, to: destination)
        }
    }

    private static func stage(_ source: URL, in directory: URL) throws {
        let target = directory.appendingPathComponent(source.lastPathComponent)
        let info = try source.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey, .isPackageKey])
        guard info.isSymbolicLink != true else { throw CocoaError(.fileReadNoPermission) }
        if info.isDirectory == true && info.isPackage != true {
            try FileManager.default.createDirectory(at: target, withIntermediateDirectories: false)
            for entry in try Folder.entries(in: source, depth: 2) {
                try stage(entry.url, in: target)
            }
        } else {
            try FileManager.default.copyItem(at: source, to: target)
        }
    }
}
