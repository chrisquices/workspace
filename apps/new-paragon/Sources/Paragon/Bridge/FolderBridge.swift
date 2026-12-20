import WebKit

@MainActor
final class FolderBridge: NSObject, WKScriptMessageHandlerWithReply {
    private let index: URL

    init(index: URL) { self.index = index }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index,
              let path = message.body as? [String] else {
            replyHandler(nil, "Invalid folder request.")
            return
        }
        Task {
            do {
                let entries = try await Task.detached { try Folder.contents(at: path) }.value
                replyHandler(entries, nil)
            } catch {
                replyHandler(nil, error.localizedDescription)
            }
        }
    }
}
