import AVFoundation
import Foundation
import GRDB
import ImageIO
import PDFKit
import UniformTypeIdentifiers

struct Thumbnail: Sendable {
    var data: Data?
    var mime = "image/jpeg"
    var properties = [String: String]()

    mutating func setDimensions(width: Int, height: Int) {
        properties["width"] = String(width)
        properties["height"] = String(height)
        properties["dimensions"] = "\(width) × \(height)"
    }
}

// This database contains only reproducible previews. A move leaves the key intact.
actor ThumbnailCache {
    static let shared = ThumbnailCache()
    private var queue: DatabaseQueue?

    private func database() throws -> DatabaseQueue {
        if let queue { return queue }
        let db = try DatabaseQueue(path: Folder.databaseURL("thumbnails.sqlite").path)
        try db.write { db in
            try db.execute(sql: """
                CREATE TABLE IF NOT EXISTS thumbnails (
                    uid TEXT NOT NULL, animated INTEGER NOT NULL, revision TEXT NOT NULL,
                    mime TEXT NOT NULL, data BLOB, properties BLOB NOT NULL,
                    PRIMARY KEY (uid, animated)
                ) WITHOUT ROWID
                """)
        }
        queue = db
        return db
    }

    func thumbnail(_ file: IndexedFile, animated: Bool) async throws -> Thumbnail {
        try Task.checkCancellation()
        let cache = try? database()
        if let existing = try? await cache?.read({ db -> Thumbnail? in
            guard let row = try Row.fetchOne(db, sql: """
                SELECT mime, data, properties FROM thumbnails WHERE uid = ? AND animated = ? AND revision = ?
                """, arguments: [file.uid, animated, file.revision]) else { return nil }
            let properties = try JSONDecoder().decode([String: String].self, from: row["properties"])
            return Thumbnail(data: row["data"], mime: row["mime"], properties: properties)
        }) { return existing }

        try Task.checkCancellation()
        let result = try await render(file.url, animated: animated)
        try Task.checkCancellation()
        try file.validate()
        do {
            try await cache?.write { db in
                // Remove both variants when the underlying content changes.
                try db.execute(sql: "DELETE FROM thumbnails WHERE uid = ? AND revision <> ?",
                               arguments: [file.uid, file.revision])
                let metadata = try JSONEncoder().encode(result.properties)
                try db.execute(sql: """
                    INSERT OR REPLACE INTO thumbnails(uid, animated, revision, mime, data, properties)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """, arguments: [file.uid, animated, file.revision, result.mime, result.data, metadata])
            }
        } catch {
            NSLog("Paragon thumbnail cache: %@", error.localizedDescription)
        }
        return result
    }

    // Sorting must include offscreen items without decoding their pictures or video frames.
    func properties(_ file: IndexedFile) async throws -> [String: String] {
        if let cache = try? database(),
           let data = try? await cache.read({ db in
               try Data.fetchOne(db, sql: """
                   SELECT properties FROM thumbnails WHERE uid = ? AND animated = 0 AND revision = ?
                   """, arguments: [file.uid, file.revision])
           }), let cached = try? JSONDecoder().decode([String: String].self, from: data) {
            return cached
        }
        let result = try await render(file.url, animated: false, metadataOnly: true)
        try file.validate()
        return result.properties
    }

    private func render(_ url: URL, animated: Bool, metadataOnly: Bool = false) async throws -> Thumbnail {
        guard let type = UTType(filenameExtension: url.pathExtension) else { throw URLError(.unsupportedURL) }
        if animated {
            guard type.conforms(to: .movie) else { throw URLError(.unsupportedURL) }
            return try await animation(AVURLAsset(url: url))
        }
        if type.conforms(to: .image), let source = CGImageSourceCreateWithURL(url as CFURL, nil) {
            return try image(source, metadataOnly: metadataOnly)
        }
        if !metadataOnly, type.conforms(to: .pdf), let page = PDFDocument(url: url)?.page(at: 0) {
            let size = page.bounds(for: .cropBox).size
            let scale = 384 / max(1, max(size.width, size.height))
            let pageImage = page.thumbnail(of: CGSize(width: size.width * scale, height: size.height * scale), for: .cropBox)
            if let frame = pageImage.cgImage(forProposedRect: nil, context: nil, hints: nil) {
                return try encode(frame)
            }
        }
        guard type.conforms(to: .movie) || type.conforms(to: .audio) else { throw URLError(.unsupportedURL) }
        let asset = AVURLAsset(url: url)
        var thumbnail = Thumbnail()
        if type.conforms(to: .movie) {
            if !metadataOnly {
                let generator = Self.frames(asset)
                let frame = try await generator.image(at: .zero).image
                thumbnail = try encode(frame)
            }
            if let track = try await asset.loadTracks(withMediaType: .video).first {
                let size = try await track.load(.naturalSize)
                let transform = try await track.load(.preferredTransform)
                let display = size.applying(transform)
                if let width = Int(exactly: abs(display.width).rounded()),
                   let height = Int(exactly: abs(display.height).rounded()) {
                    thumbnail.setDimensions(width: width, height: height)
                }
            }
        } else {
            let metadata = try await asset.load(.commonMetadata)
            if !metadataOnly, let cover = metadata.first(where: { $0.commonKey == .commonKeyArtwork }),
               let data = try? await cover.load(.dataValue),
               let source = CGImageSourceCreateWithData(data as CFData, nil) {
                thumbnail = (try? image(source, metadataOnly: false)) ?? Thumbnail()
                thumbnail.properties.removeAll()
            }
            if let artist = metadata.first(where: { $0.commonKey == .commonKeyArtist }) {
                thumbnail.properties["artist"] = try? await artist.load(.stringValue)
            }
        }
        if let seconds = try? await asset.load(.duration).seconds, seconds >= 0,
           let value = Int(exactly: seconds.rounded(.down)) {
            thumbnail.properties["duration"] = String(seconds)
            thumbnail.properties["durationFormatted"] = value >= 3600
                ? String(format: "%d:%02d:%02d", value / 3600, value / 60 % 60, value % 60)
                : String(format: "%02d:%02d", value / 60, value % 60)
        }
        return thumbnail
    }

    private func image(_ source: CGImageSource, metadataOnly: Bool) throws -> Thumbnail {
        var thumbnail = Thumbnail()
        if !metadataOnly {
            let options: [CFString: Any] = [
                kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 384,
                kCGImageSourceCreateThumbnailWithTransform: true
            ]
            guard let frame = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
                throw URLError(.cannotDecodeContentData)
            }
            thumbnail = try encode(frame)
        }
        if let info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
           let width = info[kCGImagePropertyPixelWidth] as? Int, let height = info[kCGImagePropertyPixelHeight] as? Int {
            let swapped = (info[kCGImagePropertyOrientation] as? Int ?? 1) >= 5
            thumbnail.setDimensions(width: swapped ? height : width, height: swapped ? width : height)
        }
        return thumbnail
    }

    private func encode(_ frame: CGImage) throws -> Thumbnail {
        let alpha = [.first, .last, .premultipliedFirst, .premultipliedLast].contains(frame.alphaInfo)
        let type: UTType = alpha ? .png : .jpeg
        let buffer = NSMutableData()
        guard let encoder = CGImageDestinationCreateWithData(buffer, type.identifier as CFString, 1, nil) else {
            throw URLError(.cannotCreateFile)
        }
        CGImageDestinationAddImage(encoder, frame, [kCGImageDestinationLossyCompressionQuality: 0.8] as CFDictionary)
        guard CGImageDestinationFinalize(encoder) else { throw URLError(.cannotCreateFile) }
        return Thumbnail(data: buffer as Data, mime: type.preferredMIMEType!)
    }

    static func frames(_ asset: AVAsset) -> AVAssetImageGenerator {
        let generator = AVAssetImageGenerator(asset: asset)
        generator.appliesPreferredTrackTransform = true
        generator.maximumSize = CGSize(width: 384, height: 384)
        return generator
    }

    private func animation(_ asset: AVAsset) async throws -> Thumbnail {
        let duration = try await asset.load(.duration).seconds
        guard duration.isFinite, duration > 0 else { throw URLError(.cannotDecodeContentData) }
        // App Paragon uses four 1.5-second cuts, or the first six seconds for short clips.
        let count = Int(ceil(min(6, duration) * 16))
        let times = (0..<count).map { i in
            let seconds = duration >= 6 ? Double(i / 24) * duration / 4 + Double(i % 24) / 16 : Double(i) / 16
            return CMTime(seconds: seconds, preferredTimescale: 600)
        }
        let generator = Self.frames(asset)
        // The final sample can fall just after the last encoded frame.
        generator.requestedTimeToleranceBefore = CMTime(value: 1, timescale: 16)
        generator.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 16)
        let buffer = NSMutableData()
        guard let writer = CGImageDestinationCreateWithData(buffer, UTType.gif.identifier as CFString, count, nil) else {
            throw URLError(.cannotCreateFile)
        }
        CGImageDestinationSetProperties(writer, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFLoopCount: 0]] as CFDictionary)
        let options = [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFDelayTime: 1.0 / 16]] as CFDictionary
        for time in times {
            try Task.checkCancellation()
            let frame = try await generator.image(at: time).image
            CGImageDestinationAddImage(writer, frame, options)
        }
        guard CGImageDestinationFinalize(writer) else { throw URLError(.cannotCreateFile) }
        return Thumbnail(data: buffer as Data, mime: "image/gif")
    }
}
