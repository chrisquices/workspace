import Foundation

enum Folder {
    static let root = URL.downloadsDirectory.appending(path: "ParagonData", directoryHint: .isDirectory)

    static let spaces = root.appending(path: "Spaces", directoryHint: .isDirectory)

    private static let keys: Set<URLResourceKey> = [
        .isDirectoryKey, .isRegularFileKey, .isSymbolicLinkKey, .isPackageKey, .isHiddenKey
    ]

    private static func isFolder(_ info: URLResourceValues) -> Bool {
        info.isDirectory == true && info.isSymbolicLink != true && info.isPackage != true && info.isHidden != true
    }

    static func validate(_ name: String) throws {
        guard !name.isEmpty, !name.hasPrefix("."), !name.contains("/"), !name.utf8.contains(0) else {
            throw CocoaError(.fileReadInvalidFileName)
        }
    }

    private static func requireFolder(_ url: URL) throws {
        guard isFolder(try url.resourceValues(forKeys: keys)) else {
            throw CocoaError(.fileReadNoPermission)
        }
    }

    static func prepareSpaces() throws {
        let manager = FileManager.default
        try manager.createDirectory(at: root, withIntermediateDirectories: true)
        try requireFolder(root)
        try manager.createDirectory(at: spaces, withIntermediateDirectories: true)
        try requireFolder(spaces)
    }

    static func databaseURL(_ name: String = "database.sqlite") throws -> URL {
        try requireFolder(root)
        let folder = root.appending(path: "Database", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try requireFolder(folder)
        let url = folder.appending(path: name, directoryHint: .notDirectory)
        do {
            let info = try url.resourceValues(forKeys: [.isSymbolicLinkKey, .isRegularFileKey])
            guard info.isRegularFile == true, info.isSymbolicLink != true else {
                throw CocoaError(.fileWriteNoPermission)
            }
        } catch let error as CocoaError where error.code == .fileReadNoSuchFile || error.code == .fileNoSuchFile {
            // GRDB creates the database on the first launch.
        }
        return url
    }

    static func directory(at path: [String]) throws -> URL {
        try requireFolder(root)
        var directory = spaces
        try requireFolder(directory)
        for name in path {
            try validate(name)
            directory.appendPathComponent(name, isDirectory: true)
            try requireFolder(directory)
        }

        return directory
    }

    static func source(at path: [String]) throws -> URL {
        guard let name = path.last else { throw CocoaError(.fileWriteNoPermission) }
        try validate(name)
        let parent = try directory(at: Array(path.dropLast()))
        let url = parent.appendingPathComponent(name)
        let info = try url.resourceValues(forKeys: keys)
        guard info.isSymbolicLink != true, info.isHidden != true,
              isFolder(info) || (path.count >= 3 && (info.isRegularFile == true || info.isPackage == true)) else {
            throw CocoaError(.fileWriteNoPermission)
        }
        return url
    }

    struct Entry {
        let url: URL
        let kind: String
        let info: URLResourceValues
        var name: String { url.lastPathComponent }
    }

    // Browsing and indexing must agree on which entries belong to the library.
    static func entries(in directory: URL, depth: Int, extraKeys: Set<URLResourceKey> = []) throws -> [Entry] {
        try requireFolder(directory)
        var listingKeys = keys.union(extraKeys)
        if depth >= 2 { listingKeys.formUnion([.fileSizeKey, .creationDateKey]) }
        let urls = try FileManager.default.contentsOfDirectory(
            at: directory, includingPropertiesForKeys: Array(listingKeys), options: [.skipsHiddenFiles]
        )
        let kind = depth == 0 ? "space" : depth == 1 ? "collection" : "folder"
        return try urls.compactMap { url in
            let info = try url.resourceValues(forKeys: listingKeys)
            guard info.isSymbolicLink != true, info.isHidden != true else { return nil }
            let folder = isFolder(info)
            guard folder || (depth >= 2 && (info.isRegularFile == true || info.isPackage == true)) else { return nil }
            return Entry(url: url, kind: folder ? kind : "file", info: info)
        }
    }

    static func contents(at path: [String], metadata: LibraryMetadata) throws -> [[String: String]] {
        let directory = try directory(at: path)
        let keys: Set<URLResourceKey> = [.volumeUUIDStringKey, .fileIdentifierKey]
        return try entries(in: directory, depth: path.count, extraKeys: keys)
            .sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
            .map { entry in
                var row = ["name": entry.name, "kind": entry.kind]
                if path.count < 2, let volume = entry.info.volumeUUIDString, let id = entry.info.fileIdentifier,
                   let settings = metadata["\(entry.kind):\(volume):\(id)"] {
                    row.merge(settings) { original, _ in original }
                }
                if path.count >= 2, let volume = entry.info.volumeUUIDString, let id = entry.info.fileIdentifier {
                    row["identity"] = "\(volume):\(id)"
                }
                if entry.kind == "file", let size = entry.info.fileSize { row["size"] = String(size) }
                if let date = entry.info.creationDate { row["createdAt"] = String(date.timeIntervalSince1970) }
                return row
            }
    }
}
