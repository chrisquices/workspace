import Foundation
import Darwin

struct FolderCommand: Decodable, Sendable {
    enum Action: String, Decodable, Sendable { case create, rename, copy, move, trash, upload, cancelUpload }
    let action: Action
    let path: [String]
    let destination: [String]?
    let name: String?
    let upload: UploadChunk?

    struct UploadChunk: Decodable, Sendable {
        let id: String
        let offset: Int
        let total: Int
        let data: String
    }

    func requestedName() throws -> String {
        guard let name, !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw CocoaError(.fileWriteInvalidFileName)
        }
        try Folder.validate(name)
        return name
    }
}

/// Serialize writes while directory reads and the web view stay responsive.
actor FolderEditor {
    private let manager = FileManager.default
    private var pending: [String: PendingFile] = [:]

    private final class PendingFile {
        let url: URL
        let handle: FileHandle
        let target: URL
        let total: Int

        init(target: URL, total: Int) throws {
            self.target = target
            self.total = total
            url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try Data().write(to: url, options: .withoutOverwriting)
            do {
                handle = try FileHandle(forWritingTo: url)
            } catch {
                try? FileManager.default.removeItem(at: url)
                throw error
            }
        }

        deinit {
            try? handle.close()
            try? FileManager.default.removeItem(at: url)
        }
    }

    // Keep incomplete drops out of the library. Publish only the exact byte count.
    private func write(_ command: FolderCommand) throws {
        guard command.path.count >= 2, let chunk = command.upload,
              (0...536_870_912).contains(chunk.total), (0...chunk.total).contains(chunk.offset),
              let bytes = Data(base64Encoded: chunk.data), bytes.count <= 1_048_576,
              bytes.count <= chunk.total - chunk.offset, !bytes.isEmpty || chunk.total == 0 else {
            throw CocoaError(.fileWriteInvalidFileName)
        }
        let parent = try Folder.directory(at: command.path)
        let target = try parent.appendingPathComponent(command.requestedName(), isDirectory: false)
        let file: PendingFile
        if chunk.offset == 0 {
            guard !manager.fileExists(atPath: target.path) else { throw CocoaError(.fileWriteFileExists) }
            file = try PendingFile(target: target, total: chunk.total)
        } else {
            guard let current = pending.removeValue(forKey: chunk.id),
                  current.target == target, current.total == chunk.total,
                  try current.handle.offset() == UInt64(chunk.offset) else { throw CocoaError(.fileWriteUnknown) }
            file = current
        }
        try file.handle.write(contentsOf: bytes)
        if chunk.offset + bytes.count == chunk.total {
            try file.handle.close()
            try Self.move(file.url, to: target)
        } else {
            pending[chunk.id] = file
        }
    }


    func perform(_ command: FolderCommand, metadata: LibraryMetadata) throws -> String? {
        let path = command.path
        switch command.action {
        case .upload:
            if let space = path.first, command.upload?.offset == 0,
               let rule = try SpaceFileRule(space, metadata: metadata) {
                try rule.validate(name: command.requestedName())
            }
            try write(command)
        case .cancelUpload:
            if let id = command.name { pending.removeValue(forKey: id) }
        case .create:
            let parent = try Folder.directory(at: path)
            let url = try parent.appendingPathComponent(command.requestedName(), isDirectory: true)
            try manager.createDirectory(at: url, withIntermediateDirectories: false)
        case .trash:
            try manager.trashItem(at: Folder.source(at: path), resultingItemURL: nil)
        case .rename:
            let source = try Folder.source(at: path)
            let name = try command.requestedName()
            if name.utf8.elementsEqual(source.lastPathComponent.utf8) { return nil }
            try Self.move(source, to: source.deletingLastPathComponent().appendingPathComponent(name))
        case .copy, .move:
            let source = try Folder.source(at: path)
            guard let destination = command.destination else { throw EditError.hierarchy }
            // Spaces stay at root, collections stay in spaces, and ordinary
            // items can move freely within or between collections.
            guard min(path.count - 1, 2) == min(destination.count, 2) else {
                throw EditError.hierarchy
            }
            let parent = try Folder.directory(at: destination)
            if try source.resourceValues(forKeys: [.isDirectoryKey]).isDirectory == true {
                var relationship = FileManager.URLRelationship.other
                try manager.getRelationship(&relationship, ofDirectoryAt: source, toItemAt: parent)
                guard relationship == .other else { throw EditError.recursive }
            }
            if let space = destination.first, command.action == .copy || space != path.first,
               let rule = try SpaceFileRule(space, metadata: metadata) {
                try rule.validate(source)
            }
            let sameParent = Array(path.dropLast()) == destination
            let target = parent.appendingPathComponent(source.lastPathComponent)
            if command.action == .move {
                guard !sameParent else { throw EditError.sameFolder }
                try Self.move(source, to: target)
                return target.lastPathComponent
            } else {
                let output = sameParent ? try duplicateURL(for: source) : target
                try manager.copyItem(at: source, to: output)
                return output.lastPathComponent
            }
        }
        return nil
    }

    static func move(_ source: URL, to target: URL) throws {
        // Atomic on this volume. Even if Finder creates the destination after
        // validation, the kernel must never replace an existing item.
        try source.withUnsafeFileSystemRepresentation { old in
            try target.withUnsafeFileSystemRepresentation { new in
                guard let old, let new else { throw CocoaError(.fileWriteInvalidFileName) }
                if renamex_np(old, new, UInt32(RENAME_EXCL)) != 0 {
                    let code = errno
                    if code == EEXIST { throw CocoaError(.fileWriteFileExists) }
                    throw POSIXError(POSIXErrorCode(rawValue: code) ?? .EIO)
                }
            }
        }
    }

    private func duplicateURL(for source: URL) throws -> URL {
        let folder = try source.resourceValues(forKeys: [.isDirectoryKey]).isDirectory == true
        let ext = folder ? "" : source.pathExtension
        let stem = ext.isEmpty ? source.lastPathComponent : source.deletingPathExtension().lastPathComponent
        let suffix = ext.isEmpty ? "" : "." + ext
        let parent = source.deletingLastPathComponent()
        for index in 1...10000 {
            let copy = index == 1 ? " copy" : " copy " + String(index)
            let url = parent.appendingPathComponent(stem + copy + suffix)
            if !manager.fileExists(atPath: url.path) { return url }
        }
        throw CocoaError(.fileWriteFileExists)
    }

    private enum EditError: LocalizedError {
        case recursive, sameFolder, hierarchy
        var errorDescription: String? {
            switch self {
            case .hierarchy: return "Collections belong in spaces. Files and folders belong inside collections."
            case .recursive: return "A folder cannot be copied or moved inside itself."
            case .sameFolder: return "The item is already in this folder."
            }
        }
    }
}
