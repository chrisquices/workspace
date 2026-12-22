import Foundation
import GRDB

enum LibraryDatabase {
    static func open() throws -> DatabaseQueue {
        let url = try Folder.databaseURL()
        let queue = try DatabaseQueue(path: url.path)
        var migrations = DatabaseMigrator()
        migrations.registerMigration("create_files") { db in
            // A collection has its own identity, even when its containing space is renamed.
            for table in ["spaces", "collections", "files"] {
                try db.create(table: table) { t in
                    t.primaryKey("uid", .text)
                    t.column("volume_uuid", .text).notNull()
                    t.column("file_id", .text).notNull()
                    t.column("name", .text).notNull()
                    t.column("file_created_at", .double)
                    t.column("file_modified_at", .double)
                    t.column("created_at", .double).notNull()
                    t.column("updated_at", .double).notNull()
                    t.column("last_seen_at", .double).notNull()
                    t.column("missing_since", .double)
                    if table == "collections" {
                        t.column("space_uid", .text).notNull().indexed().references("spaces", column: "uid")
                    } else if table == "files" {
                        t.column("collection_uid", .text).notNull().references("collections", column: "uid")
                        t.column("parent_uid", .text).indexed().references("files", column: "uid")
                        t.column("kind", .text).notNull()
                        t.check(sql: "kind IN ('file', 'folder')")
                        t.column("size", .integer)
                        t.column("mime_type", .text)
                    }
                }
                // Hard links can have identical device and inode identifiers.
                try db.create(index: "\(table)_identity", on: table, columns: ["volume_uuid", "file_id"])
            }
            try db.create(index: "files_listing", on: "files", columns: ["collection_uid", "parent_uid", "missing_since"])
        }
        migrations.registerMigration("space_settings_and_collection_order") { db in
            try db.alter(table: "spaces") { t in
                t.add(column: "description", .text)
                t.add(column: "type", .text).notNull().defaults(to: "multimedia")
                t.add(column: "allowed_extensions", .text).notNull().defaults(to: "")
                t.add(column: "icon", .text).notNull().defaults(to: "Lens")
                t.add(column: "color", .text).notNull().defaults(to: "blue")
            }
            try db.alter(table: "collections") { t in
                t.add(column: "icon", .text)
                t.add(column: "position", .integer)
            }
            // Keep artwork out of the rows read by every filesystem scan.
            try db.create(table: "space_images") { t in
                t.column("space_uid", .text).notNull().references("spaces", column: "uid", onDelete: .cascade)
                t.column("kind", .text).notNull()
                t.column("revision", .text).notNull().unique()
                t.column("mime", .text).notNull()
                t.column("data", .blob).notNull()
                t.primaryKey(["space_uid", "kind"])
            }
        }
        migrations.registerMigration("file_tags_and_hashes") { db in
            try db.execute(sql: """
                CREATE TABLE tags (
                    id INTEGER PRIMARY KEY, category TEXT NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL,
                    group_order INTEGER NOT NULL, sort_order INTEGER, UNIQUE(category, code)
                );
                CREATE TABLE file_tags (
                    file_uid TEXT NOT NULL REFERENCES files(uid) ON DELETE CASCADE,
                    tag_id INTEGER NOT NULL REFERENCES tags(id), generated INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (file_uid, tag_id)
                );
                CREATE TABLE file_hashes (
                    file_uid TEXT NOT NULL REFERENCES files(uid) ON DELETE CASCADE,
                    sha256 TEXT NOT NULL, revision TEXT NOT NULL, saved_at REAL NOT NULL,
                    PRIMARY KEY (file_uid, sha256)
                );
                CREATE TABLE hash_tags (
                    sha256 TEXT NOT NULL, category TEXT NOT NULL, code TEXT NOT NULL,
                    PRIMARY KEY (sha256, category, code)
                );
                """)
            try TagCatalog.seed(db)
        }
        try migrations.migrate(queue)
        return queue
    }
}
