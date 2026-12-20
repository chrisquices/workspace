import Foundation
import GRDB
import UniformTypeIdentifiers

/// A scan is a single transaction. Failed listings must never look like empty directories.
actor FileIndex {
    private(set) var queue: DatabaseQueue?

    // Send only the current space's collections and folders. Counts include direct files too.
    func folderTree(spaceUID: String) throws -> [[String: String]] {
        guard let queue else { return [] }
        return try queue.read { db in
            let rows = try Row.fetchAll(db, sql: """
                WITH roots AS (
                    SELECT uid, name FROM collections WHERE space_uid = ? AND missing_since IS NULL
                )
                SELECT r.uid, r.name, NULL AS parent,
                    (SELECT COUNT(*) FROM files WHERE collection_uid = r.uid AND parent_uid IS NULL
                        AND missing_since IS NULL) AS item_count
                FROM roots r
                UNION ALL
                SELECT f.uid, f.name, COALESCE(f.parent_uid, f.collection_uid),
                    (SELECT COUNT(*) FROM files WHERE collection_uid = f.collection_uid AND parent_uid = f.uid
                        AND missing_since IS NULL)
                FROM roots r JOIN files f ON f.collection_uid = r.uid
                WHERE f.kind = 'folder' AND f.missing_since IS NULL
                """, arguments: [spaceUID])
            return rows.map { row in
                var node: [String: String] = ["uid": row["uid"], "name": row["name"],
                                              "itemCount": String(row["item_count"] as Int)]
                node["parent"] = row["parent"]
                return node
            }
        }
    }

    func synchronize(changed: Set<String>) throws {
        let database = try queue ?? LibraryDatabase.open()
        queue = database
        let root = try Folder.directory(at: [])
        var affected = Set<String>()
        for path in changed {
            var url = URL(fileURLWithPath: path)
            while url.path.hasPrefix(root.path + "/") {
                if !affected.insert(url.path).inserted { break }
                url.deleteLastPathComponent()
            }
        }
        try database.write { db in
            let scan = Scan(db: db, affected: affected)
            try scan.visit(root, depth: 0, owner: nil, collection: nil, recursive: changed.contains(root.path))
        }
    }
}

private struct Scan {
    let db: Database
    let affected: Set<String>
    let now = Date().timeIntervalSince1970
    private static let keys: Set<URLResourceKey> = [
        .fileIdentifierKey, .volumeUUIDStringKey, .creationDateKey, .contentModificationDateKey, .linkCountKey
    ]

    func visit(_ folder: URL, depth: Int, owner: String?, collection: String?, recursive: Bool) throws {
        let entries = try Folder.entries(in: folder, depth: depth, extraKeys: Self.keys)
        let table = depth == 0 ? "spaces" : depth == 1 ? "collections" : "files"
        let scope: String
        let arguments: StatementArguments
        switch depth {
        case 0:
            scope = "1"
            arguments = []
        case 1:
            scope = "space_uid = ?"
            arguments = [owner]
        case 2:
            scope = "collection_uid = ? AND parent_uid IS NULL"
            arguments = [collection]
        default:
            // A folder's children follow its UUID, even when it changes collections.
            scope = "parent_uid = ?"
            arguments = [owner]
        }
        let previous = try Row.fetchAll(db, sql: "SELECT * FROM \(table) WHERE \(scope) AND missing_since IS NULL", arguments: arguments)
        var remaining = Dictionary(uniqueKeysWithValues: previous.map { ($0["uid"] as String, $0) })
        let byName = Dictionary(previous.map { ($0["name"] as String, $0) }, uniquingKeysWith: { first, _ in first })
        let lookup = try db.cachedStatement(sql: """
            SELECT * FROM \(table) WHERE volume_uuid = ? AND file_id = ?
              AND (missing_since IS NULL OR file_created_at IS ?)
            LIMIT 2
            """)
        var columns = ["uid", "volume_uuid", "file_id", "name", "file_created_at", "file_modified_at",
                       "created_at", "updated_at", "last_seen_at", "missing_since"]
        if depth == 1 { columns.append("space_uid") }
        if depth >= 2 { columns += ["collection_uid", "parent_uid", "kind", "size", "mime_type"] }
        let names = columns.joined(separator: ", ")
        let placeholders = columns.map { _ in "?" }.joined(separator: ", ")
        let assignments = columns.dropFirst().map { "\($0) = excluded.\($0)" }.joined(separator: ", ")
        let resetPosition = depth == 1 ? ", position = CASE WHEN space_uid = excluded.space_uid THEN position END" : ""
        let save = try db.cachedStatement(sql: """
            INSERT INTO \(table) (\(names)) VALUES (\(placeholders))
            ON CONFLICT(uid) DO UPDATE SET \(assignments)\(resetPosition)
            """)
        for entry in entries {
            guard let volume = entry.info.volumeUUIDString, let identifier = entry.info.fileIdentifier else {
                throw CocoaError(.fileReadUnknown, userInfo: [NSFilePathErrorKey: entry.url.path])
            }
            let id = String(identifier)
            let birth = entry.info.creationDate?.timeIntervalSince1970
            let modified = entry.info.contentModificationDate?.timeIntervalSince1970
            let size = entry.kind == "file" ? entry.info.fileSize : nil
            var old = byName[entry.name]
            if old?["file_id"] as String? != id || old?["volume_uuid"] as String? != volume {
                old = nil
                // Only relink a unique identity. A copy or an ambiguous hard link gets a new UUID.
                if entry.kind != "file" || entry.info.linkCount == 1 || entry.info.isPackage == true {
                    let matches = try Row.fetchAll(lookup, arguments: [volume, id, birth])
                    if matches.count == 1 { old = matches[0] }
                }
            }
            let uid: String = old?["uid"] ?? UUID().uuidString.lowercased()
            let previousEntry = remaining.removeValue(forKey: uid)
            let moved = previousEntry == nil || previousEntry?["name"] as String? != entry.name
            let changed = moved || old.map { row in
                let previousModified: Double? = row["file_modified_at"]
                let previousBirth: Double? = row["file_created_at"]
                if previousModified != modified || previousBirth != birth { return true }
                guard depth >= 2 else { return false }
                let previousSize: Int? = row["size"]
                return previousSize != size || row["kind"] as String != entry.kind ||
                    row["collection_uid"] as String != collection
            } ?? true
            if changed {
                let created: Double = old?["created_at"] ?? now
                var values: StatementArguments = [uid, volume, id, entry.name, birth, modified, created, now, now, nil]
                if depth == 1 {
                    values += [owner]
                } else if depth >= 2 {
                    let mime = entry.kind == "file" ? UTType(filenameExtension: entry.url.pathExtension)?.preferredMIMEType : nil
                    values += [collection, owner, entry.kind, size, mime]
                }
                try save.execute(arguments: values)
            }
            if entry.kind != "file" && (recursive || moved || affected.contains(entry.url.path)) {
                try visit(entry.url, depth: depth + 1, owner: depth == 1 ? nil : uid,
                          collection: depth == 1 ? uid : collection, recursive: recursive || moved)
            }
        }
        for row in remaining.values {
            let uid: String = row["uid"]
            // A destination encountered earlier in this scan may already own the row.
            try db.execute(sql: "UPDATE \(table) SET missing_since = ?, updated_at = ? WHERE uid = ? AND \(scope) AND missing_since IS NULL",
                           arguments: [now, now, uid] + arguments)
            if db.changesCount > 0 && (depth < 2 || row["kind"] as String == "folder") {
                try markDescendantsMissing(of: uid, in: table)
            }
        }
        if !previous.isEmpty {
            try db.execute(sql: "UPDATE \(table) SET last_seen_at = ? WHERE \(scope) AND missing_since IS NULL AND last_seen_at <> ?",
                           arguments: [now] + arguments + [now])
        }
    }

    private func markDescendantsMissing(of uid: String, in table: String) throws {
        if table == "spaces" {
            try db.execute(sql: "UPDATE collections SET missing_since = ?, updated_at = ? WHERE space_uid = ? AND missing_since IS NULL",
                           arguments: [now, now, uid])
        }
        let scope: String
        switch table {
        case "spaces": scope = "collection_uid IN (SELECT uid FROM collections WHERE space_uid = ?)"
        case "collections": scope = "collection_uid = ?"
        default:
            scope = """
                uid IN (WITH RECURSIVE descendants(uid) AS (
                    SELECT uid FROM files WHERE parent_uid = ?
                    UNION SELECT f.uid FROM files f JOIN descendants d ON f.parent_uid = d.uid
                ) SELECT uid FROM descendants)
                """
        }
        try db.execute(sql: "UPDATE files SET missing_since = ?, updated_at = ? WHERE missing_since IS NULL AND \(scope)",
                       arguments: [now, now, uid])
    }
}
