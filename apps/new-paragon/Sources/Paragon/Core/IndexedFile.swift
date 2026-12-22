import Foundation
import GRDB

struct IndexedFile: Sendable {
    let uid: String
    let url: URL
    let volume: String
    let fileID: String
    let modified: Double?
    let size: Int

    var revision: String {
        Self.revision(modified: modified, size: size)
    }

    static func revision(modified: Double?, size: Int) -> String {
        "\(modified?.bitPattern ?? 0)-\(size)"
    }

    // A replacement at the same path must never inherit a thumbnail, hash or tags.
    func validate() throws {
        let current = URL(fileURLWithPath: url.path)
        let info = try current.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .volumeUUIDStringKey,
                                                          .fileIdentifierKey, .contentModificationDateKey, .fileSizeKey])
        guard info.isRegularFile == true, info.isSymbolicLink != true, info.volumeUUIDString == volume,
              info.fileIdentifier.map(String.init) == fileID, info.fileSize == size,
              info.contentModificationDate?.timeIntervalSince1970 == modified else {
            throw CocoaError(.fileReadNoSuchFile)
        }
    }
}

extension FileIndex {
    // Fetch just the displayed directory after the scan has committed. Live browsing
    // remains available while the index is starting up or recovering from an error.
    func directoryInfo(_ path: [String]) throws -> [[String: String]] {
        guard path.count >= 2, let queue else { return [] }
        let directory = try Folder.directory(at: path)
        let info = try directory.resourceValues(forKeys: [.volumeUUIDStringKey, .fileIdentifierKey])
        guard let volume = info.volumeUUIDString, let id = info.fileIdentifier else { return [] }
        return try queue.read { db in
            let table = path.count == 2 ? "collections" : "files"
            guard let parent = try Row.fetchOne(db, sql: """
                SELECT * FROM \(table) WHERE volume_uuid = ? AND file_id = ? AND missing_since IS NULL
                """, arguments: [volume, String(id)]) else { return [] }
            let collection: String = path.count == 2 ? parent["uid"] : parent["collection_uid"]
            let folder: String? = path.count == 2 ? nil : parent["uid"]
            let rows = try Row.fetchAll(db, sql: """
                SELECT uid, name, kind, volume_uuid, file_id, file_modified_at, size
                FROM files WHERE collection_uid = ? AND parent_uid IS ? AND missing_since IS NULL
                """, arguments: [collection, folder])
            let previews = try db.cachedStatement(sql: """
                SELECT uid, file_modified_at, size FROM files
                WHERE collection_uid = ? AND parent_uid = ? AND missing_since IS NULL AND kind = 'file'
                  AND (mime_type LIKE 'image/%' OR mime_type LIKE 'video/%' OR mime_type = 'application/pdf')
                ORDER BY name COLLATE NOCASE, uid LIMIT 4
                """)
            return try rows.map { row in
                let uid: String = row["uid"]
                var entry = ["name": row["name"] as String, "recordId": uid,
                             "identity": "\(row["volume_uuid"] as String):\(row["file_id"] as String)"]
                if row["kind"] as String == "folder" {
                    entry["previews"] = try Row.fetchAll(previews, arguments: [collection, uid])
                        .map { "\($0["uid"] as String)?v=\(Self.revision($0))" }.joined(separator: ",")
                } else {
                    entry["revision"] = Self.revision(row)
                }
                return entry
            }
        }
    }

    private static func revision(_ row: Row) -> String {
        IndexedFile.revision(modified: row["file_modified_at"], size: row["size"] as Int? ?? 0)
    }

    func file(_ uid: String) throws -> IndexedFile {
        guard UUID(uuidString: uid) != nil, let queue else { throw CocoaError(.fileReadNoSuchFile) }
        let file = try queue.read { db -> IndexedFile in
            guard let row = try Row.fetchOne(db, sql: """
                WITH RECURSIVE path(parent, name, collection) AS (
                    SELECT parent_uid, name, collection_uid FROM files
                    WHERE uid = ? AND kind = 'file' AND missing_since IS NULL
                    UNION ALL
                    SELECT f.parent_uid, f.name || '/' || path.name, path.collection FROM path
                    JOIN files f ON f.uid = path.parent AND f.collection_uid = path.collection
                    WHERE f.missing_since IS NULL AND f.kind = 'folder' AND length(path.name) < 4096
                )
                SELECT f.*, s.name AS space, c.name AS collection, path.name AS relative FROM path
                JOIN collections c ON c.uid = path.collection JOIN spaces s ON s.uid = c.space_uid
                JOIN files f ON f.uid = ?
                WHERE path.parent IS NULL AND c.missing_since IS NULL AND s.missing_since IS NULL
                """, arguments: [uid, uid]) else { throw CocoaError(.fileReadNoSuchFile) }
            let path = [row["space"] as String, row["collection"] as String] +
                (row["relative"] as String).components(separatedBy: "/")
            return IndexedFile(uid: uid, url: try Folder.source(at: path), volume: row["volume_uuid"],
                               fileID: row["file_id"], modified: row["file_modified_at"], size: row["size"] as Int? ?? 0)
        }
        try file.validate()
        return file
    }
}
