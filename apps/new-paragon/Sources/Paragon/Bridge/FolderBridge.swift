import WebKit

@MainActor
final class FolderBridge: NSObject, WKScriptMessageHandlerWithReply {
    private let index: URL
    private var monitor: FolderMonitor?

    init(index: URL) { self.index = index }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index,
              let path = message.body as? [String] else {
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
