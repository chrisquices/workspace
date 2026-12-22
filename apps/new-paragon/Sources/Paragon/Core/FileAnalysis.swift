import CryptoKit
import Darwin
import Foundation
import UniformTypeIdentifiers

extension IndexedFile {
    func sha256() throws -> String {
        let fd = Darwin.open(url.path, O_RDONLY | O_NOFOLLOW_ANY | O_NONBLOCK | O_CLOEXEC)
        guard fd >= 0 else { throw CocoaError(.fileReadNoPermission) }
        let input = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
        defer { try? input.close() }
        var info = stat()
        guard fstat(fd, &info) == 0, info.st_mode & S_IFMT == S_IFREG,
              String(info.st_ino) == fileID, info.st_size == size else { throw CocoaError(.fileReadUnknown) }
        var digest = SHA256()
        var bytes = 0
        while let data = try input.read(upToCount: 1 << 20), !data.isEmpty {
            try Task.checkCancellation()
            bytes += data.count
            digest.update(data: data)
        }
        guard bytes == size else { throw CocoaError(.fileReadUnknown) }
        return digest.finalize().map { String(format: "%02x", $0) }.joined()
    }
}

// FrameTag loads a model per process, so run one request at a time.
actor FrameTag {
    private struct Result: Decodable { let tags: [String: [String: Double]] }

    func generate(_ file: IndexedFile) throws -> [String: [String: Double]] {
        guard let type = UTType(filenameExtension: file.url.pathExtension),
              type.conforms(to: .image) || type.conforms(to: .movie) else { throw URLError(.unsupportedURL) }
        let candidates = [
            Bundle.main.bundleURL.appendingPathComponent("Contents/Binaries/frametag/frametag").path,
            "/opt/homebrew/bin/frametag", "/usr/local/bin/frametag",
            "/Applications/Paragon.app/Contents/Binaries/frametag/frametag"
        ]
        guard let executable = candidates.first(where: FileManager.default.isExecutableFile(atPath:)) else {
            throw NSError(domain: "Paragon", code: 1, userInfo: [
                NSLocalizedDescriptionKey: "FrameTag is unavailable. Install FrameTag to generate tags."
            ])
        }
        try file.validate()
        let process = Process()
        let output = Pipe()
        process.executableURL = URL(fileURLWithPath: executable)
        process.arguments = ["--grouped", "--categories", "general,character,copyright", file.url.path]
        process.standardOutput = output
        process.standardError = FileHandle.nullDevice
        try process.run()
        let timeout = DispatchWorkItem { if process.isRunning { process.terminate() } }
        DispatchQueue.global().asyncAfter(deadline: .now() + 180, execute: timeout)
        defer { timeout.cancel() }
        let data = output.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        guard process.terminationStatus == 0 else {
            throw NSError(domain: "Paragon", code: 2, userInfo: [
                NSLocalizedDescriptionKey: "FrameTag couldn't generate tags for this file."
            ])
        }
        return try JSONDecoder().decode(Result.self, from: data).tags
    }
}
