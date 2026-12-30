import Foundation
import GRDB
import ImageIO
import UniformTypeIdentifiers

typealias LibraryMetadata = [String: [String: String]]

enum LibraryEdit: Decodable, Sendable {
    case icon(uid: String, icon: String?)
    case order(spaceUid: String, uids: [String])
    case space(uid: String, originalName: String, name: String, description: String, type: String, allowedExtensions: [String],
               profileImage: String?, bannerImage: String?)
}

private enum SettingsError: LocalizedError {
    case stale, format, image
    var errorDescription: String? {
        switch self {
        case .stale: return "The library changed. Reopen the settings and try again."
        case .format: return "Choose formats from just one file family."
        case .image: return "Choose a valid JPEG, PNG, WebP, AVIF or GIF image."
        }
    }
}

extension FileIndex {
    // The browser joins this small snapshot to live entries by filesystem identity.
    func metadata() throws -> LibraryMetadata {
        guard let queue else { return [:] }
        return try queue.read { db in
            var result = LibraryMetadata()
            let spaces = try Row.fetchAll(db, sql: """
                SELECT s.*, p.revision AS profile, b.revision AS banner FROM spaces s
                LEFT JOIN space_images p ON p.space_uid = s.uid AND p.kind = 'profile'
                LEFT JOIN space_images b ON b.space_uid = s.uid AND b.kind = 'banner'
                WHERE s.missing_since IS NULL
                """)
            for row in spaces {
                var fields: [String: String] = [
                    "recordId": row["uid"], "icon": row["icon"], "color": row["color"],
                    "spaceType": row["type"], "allowedExtensions": row["allowed_extensions"]
                ]
                fields["description"] = row["description"]
                for kind in ["profile", "banner"] {
                    if let revision: String = row[kind] {
                        fields[kind + "ImageUrl"] = "paragon-media://artwork/" + revision
                    }
                }
                result["space:\(row["volume_uuid"] as String):\(row["file_id"] as String)"] = fields
            }
            for row in try Row.fetchAll(db, sql: "SELECT * FROM collections WHERE missing_since IS NULL") {
                var fields: [String: String] = ["recordId": row["uid"]]
                fields["icon"] = row["icon"]
                if let position: Int = row["position"] { fields["position"] = String(position) }
                result["collection:\(row["volume_uuid"] as String):\(row["file_id"] as String)"] = fields
            }
            return result
        }
    }

    func artwork(_ revision: String) throws -> (String, Data) {
        guard let queue else { throw URLError(.fileDoesNotExist) }
        return try queue.read { db in
            guard let row = try Row.fetchOne(db, sql: "SELECT mime, data FROM space_images WHERE revision = ?",
                                             arguments: [revision]) else { throw URLError(.fileDoesNotExist) }
            return (row["mime"], row["data"])
        }
    }

    func apply(_ edit: LibraryEdit) throws {
        guard let queue else { throw SettingsError.stale }
        try queue.write { db in
            let now = Date().timeIntervalSince1970
            switch edit {
            case let .icon(uid, icon):
                guard icon.map({ !$0.isEmpty && $0.utf8.count <= 100 && $0.allSatisfy { $0.isLetter || $0.isNumber } }) ?? true
                else { throw CocoaError(.validationMissingMandatoryProperty) }
                try db.execute(sql: "UPDATE collections SET icon = ?, updated_at = ? WHERE uid = ? AND missing_since IS NULL",
                               arguments: [icon, now, uid])
                guard db.changesCount == 1 else { throw SettingsError.stale }
            case let .order(spaceUid, uids):
                let existing = try String.fetchSet(db, sql: "SELECT uid FROM collections WHERE space_uid = ? AND missing_since IS NULL",
                                                   arguments: [spaceUid])
                guard existing.count == uids.count, existing == Set(uids) else { throw SettingsError.stale }
                for (index, uid) in uids.enumerated() {
                    try db.execute(sql: "UPDATE collections SET position = ?, updated_at = ? WHERE uid = ?",
                                   arguments: [index + 1, now, uid])
                }
            case let .space(uid, originalName, name, description, type, allowedExtensions, profile, banner):
                try Folder.validate(name)
                guard !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { throw CocoaError(.fileWriteInvalidFileName) }
                let families: [Set<String>] = [["jpg","jpeg","png","webp","avif","gif"], ["mp4","mov"], ["mp3","wav","ogg"], ["pdf"]]
                if type == "monomedia" {
                    let formats = Set(allowedExtensions)
                    guard !formats.isEmpty, formats.count == allowedExtensions.count,
                          families.contains(where: { formats.isSubset(of: $0) }) else { throw SettingsError.format }
                } else if !["multimedia", "database"].contains(type) || !allowedExtensions.isEmpty {
                    throw SettingsError.format
                }
                guard let row = try Row.fetchOne(db, sql: "SELECT * FROM spaces WHERE uid = ? AND missing_since IS NULL",
                                                 arguments: [uid]) else { throw SettingsError.stale }
                for (kind, image) in [("profile", profile), ("banner", banner)] {
                    if let image { try Self.saveImage(db, space: uid, kind: kind, image: image) }
                }
                try db.execute(sql: """
                    UPDATE spaces SET name = ?, description = ?, type = ?, allowed_extensions = ?, updated_at = ? WHERE uid = ?
                    """, arguments: [name, description, type, allowedExtensions.joined(separator: ","), now, uid])
                let original: String = row["name"]
                guard original == originalName else { throw SettingsError.stale }
                let source = try Folder.directory(at: [original])
                let info = try source.resourceValues(forKeys: [.fileIdentifierKey, .volumeUUIDStringKey])
                guard let id = info.fileIdentifier, String(id) == row["file_id"] as String,
                      info.volumeUUIDString == row["volume_uuid"] as String else { throw SettingsError.stale }
                if !name.utf8.elementsEqual(original.utf8) {
                    try FolderEditor.move(source, to: Folder.spaces.appendingPathComponent(name, isDirectory: true))
                }
            }
        }
    }

    // An omitted field leaves the image alone. An empty field explicitly removes it.
    private static func saveImage(_ db: Database, space: String, kind: String, image: String) throws {
        try db.execute(sql: "DELETE FROM space_images WHERE space_uid = ? AND kind = ?", arguments: [space, kind])
        if image.isEmpty { return }
        guard let bytes = Data(base64Encoded: image),
              let source = CGImageSourceCreateWithData(bytes as CFData, nil),
              let raw = CGImageSourceGetType(source), let mime = UTType(raw as String)?.preferredMIMEType,
              ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"].contains(mime),
              CGImageSourceGetCount(source) > 0, CGImageSourceCopyPropertiesAtIndex(source, 0, nil) != nil
        else { throw SettingsError.image }
        try db.execute(sql: "INSERT INTO space_images (space_uid, kind, revision, mime, data) VALUES (?, ?, ?, ?, ?)",
                       arguments: [space, kind, UUID().uuidString, mime, bytes])
    }
}

// As in App Paragon, restricted spaces check incoming files, including nested
// copies. Existing items and in-space moves remain browsable regardless of type.
struct SpaceFileRule {
    private let extensions: Set<String>

    init?(_ name: String, metadata: LibraryMetadata) throws {
        let space = try Folder.directory(at: [name])
        let info = try space.resourceValues(forKeys: [.volumeUUIDStringKey, .fileIdentifierKey])
        guard let volume = info.volumeUUIDString, let id = info.fileIdentifier,
              let settings = metadata["space:\(volume):\(id)"],
              settings["spaceType"] != "multimedia" else { return nil }
        extensions = Set((settings["allowedExtensions"] ?? "").split(separator: ",").map(String.init))
    }

    func validate(name: String) throws {
        guard extensions.contains((name as NSString).pathExtension.lowercased()) else {
            let reason = extensions.isEmpty ? "This space does not accept files." : "“\(name)” has a format that is not allowed in this space."
            throw NSError(domain: "Paragon", code: 1, userInfo: [NSLocalizedDescriptionKey: reason])
        }
    }

    func validate(_ source: URL) throws {
        let info = try source.resourceValues(forKeys: [.isDirectoryKey, .isPackageKey])
        if info.isDirectory != true || info.isPackage == true {
            try validate(name: source.lastPathComponent)
            return
        }
        for entry in try Folder.entries(in: source, depth: 2) {
            if entry.kind == "file" { try validate(name: entry.name) }
            else { try validate(entry.url) }
        }
    }
}
