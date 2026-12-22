import Darwin
import UniformTypeIdentifiers
import WebKit

// The local waveform analyser and album art canvas need same-origin access to the bytes.
private func mediaResponse(_ request: URLRequest, status: Int, headers: [String: String]) throws -> HTTPURLResponse {
    var headers = headers
    headers["Vary"] = "Origin"
    if let origin = request.value(forHTTPHeaderField: "Origin") {
        guard origin == "null" || origin == "file://" else { throw URLError(.noPermissionsToReadFile) }
        headers["Access-Control-Allow-Origin"] = origin
    }
    guard let url = request.url, let response = HTTPURLResponse(url: url, statusCode: status,
                                                              httpVersion: "HTTP/1.1", headerFields: headers) else {
        throw URLError(.badServerResponse)
    }
    return response
}

/// Serve local previews to the bundled web view without granting it access to the library.
@MainActor
final class PreviewHandler: NSObject, WKURLSchemeHandler {
    private let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "desktop")
    private let fileIndex: FileIndex

    init(fileIndex: FileIndex) { self.fileIndex = fileIndex }

    private var requests: [ObjectIdentifier: Task<Void, Never>] = [:]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let index, webView.url == index else {
            task.didFailWithError(URLError(.noPermissionsToReadFile))
            return
        }
        let id = ObjectIdentifier(task)
        requests[id] = Task {
            defer { requests[id] = nil }
            do {
                if let url = task.request.url, task.request.httpMethod == "GET", url.host != "library" {
                    let uid = url.lastPathComponent
                    let mime: String
                    let bytes: Data
                    switch url.host {
                    case "artwork":
                        (mime, bytes) = try await fileIndex.artwork(uid)
                    case "thumbnail", "animated":
                        let file = try await fileIndex.file(uid)
                        guard url.query == "v=" + file.revision else { throw URLError(.resourceUnavailable) }
                        let thumbnail = try await ThumbnailCache.shared.thumbnail(file, animated: url.host == "animated")
                        guard !Task.isCancelled else { return }
                        if !thumbnail.properties.isEmpty {
                            webView.callAsyncJavaScript(
                                "window.dispatchEvent(new CustomEvent('paragon-media-info', {detail: {uid, revision, properties}}))",
                                arguments: ["uid": uid, "revision": file.revision, "properties": thumbnail.properties],
                                in: nil, in: .page, completionHandler: nil)
                        }
                        guard let data = thumbnail.data else { throw URLError(.resourceUnavailable) }
                        (mime, bytes) = (thumbnail.mime, data)
                    default:
                        throw URLError(.badURL)
                    }
                    guard !Task.isCancelled else { return }
                    task.didReceive(try mediaResponse(task.request, status: 200, headers: [
                        "Content-Type": mime, "Content-Length": String(bytes.count),
                        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"
                    ]))
                    task.didReceive(bytes)
                    task.didFinish()
                    return
                }
                let stream = try await PreviewStream.open(task.request)
                guard !Task.isCancelled else { return }
                task.didReceive(stream.response)
                while !Task.isCancelled, let data = try await stream.read() {
                    guard !Task.isCancelled else { return }
                    task.didReceive(data)
                }
                if !Task.isCancelled { task.didFinish() }
            } catch {
                if !Task.isCancelled { task.didFailWithError(error) }
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        requests.removeValue(forKey: ObjectIdentifier(task))?.cancel()
    }
}

private actor PreviewStream {
    let response: HTTPURLResponse
    private let file: FileHandle
    private var remaining: Int64

    private init(response: HTTPURLResponse, file: FileHandle, remaining: Int64) {
        self.response = response
        self.file = file
        self.remaining = remaining
    }

    static func open(_ request: URLRequest) async throws -> PreviewStream {
        guard let url = request.url, url.host == "library",
              request.httpMethod == "GET" || request.httpMethod == "HEAD",
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            throw URLError(.badURL)
        }
        let path = try components.percentEncodedPath.split(separator: "/").map { part -> String in
            guard let name = String(part).removingPercentEncoding else { throw URLError(.badURL) }
            try Folder.validate(name)
            return name
        }
        guard path.count >= 3 else { throw URLError(.noPermissionsToReadFile) }
        let source = try Folder.source(at: path)
        guard let type = UTType(filenameExtension: source.pathExtension),
              type.conforms(to: .image) || type.conforms(to: .audio) || type.conforms(to: .movie),
              let mime = type.preferredMIMEType else { throw URLError(.unsupportedURL) }

        // Reject symlinks anywhere in the path, including swaps after validation.
        let fd = Darwin.open(source.path, O_RDONLY | O_NOFOLLOW_ANY | O_NONBLOCK | O_CLOEXEC)
        guard fd >= 0 else { throw URLError(.cannotOpenFile) }
        let file = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
        var info = stat()
        guard fstat(fd, &info) == 0, info.st_mode & S_IFMT == S_IFREG else {
            throw URLError(.cannotOpenFile)
        }

        let size = info.st_size
        var range = Int64(0)..<size
        var status = 200
        var headers = [
            "Content-Type": mime, "Accept-Ranges": "bytes",
            "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
        ]
        if let header = request.value(forHTTPHeaderField: "Range") {
            if let requested = byteRange(header, size: size) {
                range = requested
                status = 206
                headers["Content-Range"] = "bytes \(range.lowerBound)-\(range.upperBound - 1)/\(size)"
            } else {
                range = 0..<0
                status = 416
                headers["Content-Range"] = "bytes */\(size)"
            }
        }
        let length = range.upperBound - range.lowerBound
        headers["Content-Length"] = String(length)
        let response = try mediaResponse(request, status: status, headers: headers)
        try file.seek(toOffset: UInt64(range.lowerBound))
        return PreviewStream(response: response, file: file, remaining: request.httpMethod == "HEAD" ? 0 : length)
    }

    // WebKit probes media with a short range, then requests further ranges as playback seeks.
    private static func byteRange(_ header: String, size: Int64) -> Range<Int64>? {
        guard header.hasPrefix("bytes="), size > 0 else { return nil }
        let bounds = header.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard bounds.count == 2 else { return nil }
        if bounds[0].isEmpty {
            guard let suffix = Int64(bounds[1]), suffix > 0 else { return nil }
            return max(0, size - suffix)..<size
        }
        guard let start = Int64(bounds[0]), start >= 0, start < size else { return nil }
        if bounds[1].isEmpty { return start..<size }
        guard let end = Int64(bounds[1]), end >= start else { return nil }
        return start..<(min(end, size - 1) + 1)
    }

    func read() throws -> Data? {
        guard remaining > 0 else { return nil }
        guard let data = try file.read(upToCount: Int(min(remaining, 256 * 1024))), !data.isEmpty else {
            throw URLError(.cannotDecodeContentData)
        }
        remaining -= Int64(data.count)
        return data
    }
}
