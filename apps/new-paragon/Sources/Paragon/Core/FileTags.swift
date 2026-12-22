import Foundation
import GRDB

enum TagCatalog {
    private struct Catalog: Decodable {
        struct Category: Decodable { let name: String; let tags: [String] }
        let categories: [Category]
        let num_classes: Int
    }
    private struct Group: Decodable {
        let code: String
        let tags: [String: Int?]
    }

    static func code(_ label: String) -> String {
        label.lowercased().split(whereSeparator: \.isWhitespace).joined(separator: "_")
    }

    static func name(_ code: String) -> String {
        let value = code.replacingOccurrences(of: "_", with: " ").trimmingCharacters(in: .whitespaces)
        return value.isEmpty ? code : value.capitalized
    }

    static func seed(_ db: Database) throws {
        guard let catalogURL = Bundle.main.url(forResource: "pixai-tags", withExtension: "json"),
              let groupsURL = Bundle.main.url(forResource: "tag-groups", withExtension: "json") else {
            throw CocoaError(.fileReadNoSuchFile)
        }
        let catalog = try JSONDecoder().decode(Catalog.self, from: Data(contentsOf: catalogURL))
        let groups = try JSONDecoder().decode([Group].self, from: Data(contentsOf: groupsURL))
        let order = Dictionary(uniqueKeysWithValues: groups.enumerated().map { ($0.element.code, $0.offset) })
        var placements: [String: (Int, Int?)] = [:]
        for (index, group) in groups.enumerated() {
            for (code, position) in group.tags { placements[code] = (index, position) }
        }
        let insert = try db.cachedStatement(sql: """
            INSERT INTO tags(category, code, name, group_order, sort_order) VALUES (?, ?, ?, ?, ?)
            """)
        var count = 0
        for category in catalog.categories {
            let fallback = order[category.name] ?? order["misc"] ?? groups.count
            for label in category.tags {
                let key = code(label)
                let placement = category.name == "general" ? placements[key] : nil
                try insert.execute(arguments: [category.name, key, name(key), placement?.0 ?? fallback, placement?.1])
                count += 1
            }
        }
        guard count == catalog.num_classes else { throw CocoaError(.fileReadCorruptFile) }
    }
}

extension FileIndex {
    func tags(_ uid: String, search: String? = nil) throws -> [[String: Any]] {
        guard let queue else { throw CocoaError(.fileReadNoSuchFile) }
        return try queue.read { db in
            let rows: [Row]
            let order = "group_order, sort_order IS NULL, sort_order, name COLLATE NOCASE, id"
            if let search {
                let term = search.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                rows = try Row.fetchAll(db, sql: """
                    SELECT id, name, category FROM tags
                    WHERE instr(lower(name), ?) > 0 AND NOT EXISTS (
                        SELECT 1 FROM file_tags WHERE file_uid = ? AND tag_id = tags.id
                    )
                    ORDER BY CASE WHEN lower(name) = ? THEN 0 WHEN instr(lower(name), ?) = 1 THEN 1 ELSE 2 END,
                        \(order) LIMIT 30
                    """, arguments: [term, uid, term, term])
            } else {
                rows = try Row.fetchAll(db, sql: """
                    SELECT id, name, category FROM tags JOIN file_tags ON tag_id = id
                    WHERE file_uid = ? ORDER BY \(order)
                    """, arguments: [uid])
            }
            return rows.map { ["id": $0["id"] as Int, "name": $0["name"] as String, "category": $0["category"] as String] }
        }
    }

    func addTags(_ ids: [Int], to uid: String) throws {
        guard let queue, !ids.isEmpty else { throw CocoaError(.fileReadNoSuchFile) }
        try queue.write { db in
            guard try Bool.fetchOne(db, sql: "SELECT EXISTS(SELECT 1 FROM files WHERE uid = ? AND missing_since IS NULL)",
                                    arguments: [uid]) == true else { throw CocoaError(.fileReadNoSuchFile) }
            let attach = try db.cachedStatement(sql: """
                INSERT INTO file_tags(file_uid, tag_id) VALUES (?, ?)
                ON CONFLICT(file_uid, tag_id) DO UPDATE SET generated = 0
                """)
            for id in Set(ids) { try attach.execute(arguments: [uid, id]) }
        }
    }

    func saveGeneratedTags(_ suggestions: [String: [String: Double]], for file: IndexedFile) throws {
        guard let queue else { throw CocoaError(.fileReadNoSuchFile) }
        try file.validate()
        try queue.write { db in
            // Reprocessing must preserve the user's explicit selections.
            try db.execute(sql: "DELETE FROM file_tags WHERE file_uid = ? AND generated = 1", arguments: [file.uid])
            let insert = try db.cachedStatement(sql: """
                INSERT OR IGNORE INTO tags(category, code, name, group_order) VALUES (?, ?, ?, 1000)
                """)
            let attach = try db.cachedStatement(sql: """
                INSERT OR IGNORE INTO file_tags(file_uid, tag_id, generated)
                SELECT ?, id, 1 FROM tags WHERE category = ? AND code = ?
                """)
            for category in ["general", "character", "copyright"] {
                guard let labels = suggestions[category] else { continue }
                for label in labels.keys {
                    let code = TagCatalog.code(label)
                    guard !code.isEmpty else { continue }
                    try insert.execute(arguments: [category, code, TagCatalog.name(code)])
                    try attach.execute(arguments: [file.uid, category, code])
                }
            }
        }
    }

    func saveHash(_ hash: String, for file: IndexedFile) throws {
        guard let queue else { throw CocoaError(.fileReadNoSuchFile) }
        try file.validate()
        try queue.write { db in
            try db.execute(sql: """
                INSERT OR REPLACE INTO file_hashes(file_uid, sha256, revision, saved_at) VALUES (?, ?, ?, ?)
                """, arguments: [file.uid, hash, file.revision, Date().timeIntervalSince1970])
            try db.execute(sql: """
                INSERT OR IGNORE INTO hash_tags(sha256, category, code)
                SELECT ?, category, code FROM tags JOIN file_tags ON tag_id = id WHERE file_uid = ?
                """, arguments: [hash, file.uid])
        }
    }
}
