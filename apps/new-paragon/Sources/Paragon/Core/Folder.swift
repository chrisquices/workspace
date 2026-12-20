import Foundation

enum Folder {
    static let root = URL.downloadsDirectory.appending(path: "ParagonData", directoryHint: .isDirectory)

    private static let keys: Set<URLResourceKey> = [
        .isDirectoryKey, .isRegularFileKey, .isSymbolicLinkKey, .isPackageKey, .isHiddenKey
    ]

    private static func isFolder(_ info: URLResourceValues) -> Bool {
        info.isDirectory == true && info.isSymbolicLink != true && info.isPackage != true && info.isHidden != true
    }

    static func contents(at path: [String]) throws -> [[String: String]] {
        var directory = root
        guard isFolder(try directory.resourceValues(forKeys: keys)) else {
            throw CocoaError(.fileReadNoPermission)
        }
        for name in path {
            guard !name.isEmpty, !name.hasPrefix("."), !name.contains("/"), !name.utf8.contains(0) else {
                throw CocoaError(.fileReadInvalidFileName)
            }
            directory.appendPathComponent(name, isDirectory: true)
            guard isFolder(try directory.resourceValues(forKeys: keys)) else {
                throw CocoaError(.fileReadNoPermission)
            }
        }

        let entries = try FileManager.default.contentsOfDirectory(
            at: directory, includingPropertiesForKeys: Array(keys), options: [.skipsHiddenFiles]
        )
        let kind = path.isEmpty ? "space" : path.count == 1 ? "collection" : "folder"
        return entries.sorted { $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedAscending }
            .compactMap { entry in
                guard let info = try? entry.resourceValues(forKeys: keys), info.isSymbolicLink != true else { return nil }
                if isFolder(info) {
                    return ["name": entry.lastPathComponent, "kind": kind]
                }
                guard path.count >= 2, info.isRegularFile == true || info.isPackage == true else { return nil }
                return ["name": entry.lastPathComponent, "kind": "file"]
            }
    }
}
