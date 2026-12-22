import AppKit
import WebKit

@MainActor
final class FolderBridge: NSObject, WKScriptMessageHandlerWithReply {
    private let index: URL
    private var monitor: FolderMonitor?
    private let editor = FolderEditor()
    let fileIndex = FileIndex()
    private var metadata = LibraryMetadata()
    private var pendingChanges = Set<String>()
    private var indexing = false

    init(index: URL) { self.index = index }

    // Coalesce changes arriving during a scan. Browsing never waits for the database.
    private func synchronize(_ paths: Set<String>, web: WKWebView?) {
        pendingChanges.formUnion(paths)
        guard !indexing else { return }
        indexing = true
        Task { [weak web] in
            defer { indexing = false }
            var retryDelay = 1
            while !pendingChanges.isEmpty {
                let batch = pendingChanges
                pendingChanges.removeAll()
                do {
                    try await fileIndex.synchronize(changed: batch)
                    try await refreshMetadata(web)
                    // Deep changes can leave the space and collection metadata unchanged.
                    _ = try? await web?.evaluateJavaScript("window.dispatchEvent(new Event('paragon-index-change'));void 0")
                    if retryDelay > 1 {
                        _ = try? await web?.evaluateJavaScript("window.dispatchEvent(new Event('paragon-index-status'));void 0")
                        retryDelay = 1
                    }
                } catch {
                    let reason = error.localizedDescription
                    NSLog("Paragon file index: %@", reason)
                    web?.callAsyncJavaScript(
                        "window.dispatchEvent(new CustomEvent('paragon-index-status', {detail: reason}))",
                        arguments: ["reason": reason], in: nil, in: .page, completionHandler: nil)
                    pendingChanges.insert(Folder.spaces.path)
                    try? await Task.sleep(for: .seconds(retryDelay))
                    retryDelay = min(60, retryDelay * 2)
                }
            }
        }
    }

    private func refreshMetadata(_ web: WKWebView?) async throws {
        let current = try await fileIndex.metadata()
        guard current != metadata else { return }
        metadata = current
        _ = try? await web?.evaluateJavaScript("window.dispatchEvent(new Event('paragon-folder-change'));void 0")
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index else {
            replyHandler(nil, "Invalid folder request.")
            return
        }
        if message.name == "download" {
            guard let paths = message.body as? [[String]], let window = message.webView?.window else {
                replyHandler(nil, "Invalid download request.")
                return
            }
            Task {
                do {
                    replyHandler(try await FileDownload.save(paths, in: window), nil)
                } catch {
                    replyHandler(nil, error.localizedDescription)
                }
            }
            return
        }
        if message.name == "openTrash" {
            do {
                let trash = try FileManager.default.url(for: .trashDirectory, in: .userDomainMask,
                                                        appropriateFor: nil, create: false)
                if NSWorkspace.shared.open(trash) {
                    replyHandler(true, nil)
                } else {
                    replyHandler(nil, "Finder could not open the Trash.")
                }
            } catch {
                replyHandler(nil, error.localizedDescription)
            }
            return
        }
        if monitor == nil {
            do {
                try Folder.prepareSpaces()
            } catch {
                replyHandler(nil, error.localizedDescription)
                return
            }
            monitor = FolderMonitor(root: Folder.spaces) { [weak self, weak web = message.webView] paths in
                self?.synchronize(paths, web: web)
                web?.evaluateJavaScript("window.dispatchEvent(new Event('paragon-folder-change'));void 0")
            }
            // Watch first, so changes during the startup scan are queued for the next pass.
            synchronize([Folder.spaces.path], web: message.webView)
        }
        guard monitor != nil else {
            replyHandler(nil, "Could not start live folder monitoring.")
            return
        }
        if message.name == "directoryInfo", let path = message.body as? [String] {
            Task {
                do {
                    replyHandler(try await fileIndex.directoryInfo(path), nil)
                } catch let error as CocoaError where error.code == .fileNoSuchFile || error.code == .fileReadNoSuchFile {
                    replyHandler([], nil)
                } catch {
                    replyHandler(nil, error.localizedDescription)
                }
            }
            return
        }
        if message.name == "mediaProperties" {
            guard let uids = message.body as? [String], uids.count <= 32,
                  uids.allSatisfy({ UUID(uuidString: $0) != nil }) else {
                replyHandler(nil, "Invalid media request.")
                return
            }
            Task {
                var result = [String: [String: String]]()
                for uid in uids {
                    // A bad file or a concurrent move should not prevent sorting the rest.
                    guard let file = try? await fileIndex.file(uid),
                          let properties = try? await ThumbnailCache.shared.properties(file) else { continue }
                    result[uid + "?v=" + file.revision] = properties
                }
                replyHandler(result, nil)
            }
            return
        }
        if message.name == "folderTree" {
            guard let uid = message.body as? String, UUID(uuidString: uid) != nil else {
                replyHandler(nil, "Invalid space.")
                return
            }
            Task {
                do {
                    replyHandler(try await fileIndex.folderTree(spaceUID: uid), nil)
                } catch {
                    replyHandler(nil, error.localizedDescription)
                }
            }
            return
        }
        if message.name == "editLibrary" {
            guard let body = message.body as? [String: Any],
                  let data = try? JSONSerialization.data(withJSONObject: body),
                  let edit = try? JSONDecoder().decode(LibraryEdit.self, from: data) else {
                replyHandler(nil, "Invalid space or collection settings.")
                return
            }
            Task {
                do {
                    try await fileIndex.apply(edit)
                    try await refreshMetadata(message.webView)
                    replyHandler(true, nil)
                } catch let error as CocoaError where error.code == .fileWriteFileExists {
                    replyHandler(nil, "An item with that name already exists.")
                } catch {
                    replyHandler(nil, error.localizedDescription)
                }
            }
            return
        }
        if message.name == "editFolder" {
            guard let body = message.body as? [String: Any],
                  let data = try? JSONSerialization.data(withJSONObject: body),
                  let command = try? JSONDecoder().decode(FolderCommand.self, from: data) else {
                replyHandler(nil, "Invalid file operation.")
                return
            }
            Task {
                do {
                    if let transferredName = try await editor.perform(command, metadata: metadata) {
                        replyHandler(transferredName, nil)
                    } else {
                        replyHandler(true, nil)
                    }
                } catch let error as CocoaError where error.code == .fileWriteFileExists {
                    replyHandler(nil, "An item with that name already exists.")
                } catch {
                    replyHandler(nil, error.localizedDescription)
                }
            }
            return
        }
        guard message.name == "listFolder", let path = message.body as? [String] else {
            replyHandler(nil, "Invalid folder request.")
            return
        }
        Task {
            do {
                let listing = try await Task.detached { [metadata] in
                    var location = path
                    while true {
                        do {
                            return (location, try Folder.contents(at: location, metadata: metadata))
                        } catch let error as CocoaError where !location.isEmpty &&
                            (error.code == .fileNoSuchFile || error.code == .fileReadNoSuchFile) {
                            // A parent may have been renamed or removed in Finder.
                            location.removeLast()
                        }
                    }
                }.value
                replyHandler(["path": listing.0, "entries": listing.1], nil)
            } catch {
                replyHandler(nil, error.localizedDescription)
            }
        }
    }
}
