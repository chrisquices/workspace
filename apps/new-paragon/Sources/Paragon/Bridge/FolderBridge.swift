import WebKit

@MainActor
final class FolderBridge: NSObject, WKScriptMessageHandlerWithReply {
    private let index: URL
    private var monitor: FolderMonitor?
    private let editor = FolderEditor()

    init(index: URL) { self.index = index }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index else {
            replyHandler(nil, "Invalid folder request.")
            return
        }
        if monitor == nil {
            monitor = FolderMonitor(root: Folder.root) { [weak web = message.webView] in
                web?.evaluateJavaScript("window.dispatchEvent(new Event('paragon-folder-change'));void 0")
            }
        }
        guard monitor != nil else {
            replyHandler(nil, "Could not start live folder monitoring.")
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
                    try await editor.perform(command)
                    replyHandler(true, nil)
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
                let listing = try await Task.detached {
                    var location = path
                    while true {
                        do {
                            return (location, try Folder.contents(at: location))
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
