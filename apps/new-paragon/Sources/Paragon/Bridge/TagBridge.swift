import WebKit

@MainActor
final class TagBridge: NSObject, WKScriptMessageHandlerWithReply {
    private let index: URL
    private let files: FileIndex
    private let worker = FrameTag()
    private let views = NSHashTable<WKWebView>.weakObjects()
    private var generating = Set<String>()

    init(index: URL, files: FileIndex) {
        self.index = index
        self.files = files
    }

    private func notify(_ uid: String) {
        for web in views.allObjects {
            web.callAsyncJavaScript(
                "window.dispatchEvent(new CustomEvent('paragon-tags-changed', {detail: uid}))",
                arguments: ["uid": uid], in: nil, in: .page, completionHandler: nil)
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index,
              let web = message.webView, let body = message.body as? [String: Any],
              let uid = body["uid"] as? String, UUID(uuidString: uid) != nil,
              let action = body["action"] as? String else {
            replyHandler(nil, "Invalid tag request.")
            return
        }
        views.add(web)
        Task {
            do {
                switch action {
                case "list":
                    let tags = try await files.tags(uid)
                    replyHandler(["tags": tags, "generating": generating.contains(uid)], nil)
                case "options":
                    guard let term = body["search"] as? String, term.count <= 255 else { throw URLError(.badURL) }
                    replyHandler(try await files.tags(uid, search: term), nil)
                case "add":
                    guard !generating.contains(uid) else {
                        replyHandler(nil, "Wait for tag generation to finish before adding tags.")
                        return
                    }
                    guard let ids = body["ids"] as? [Int], !ids.isEmpty,
                          ids.allSatisfy({ $0 > 0 }), Set(ids).count == ids.count else {
                        throw URLError(.badURL)
                    }
                    try await files.addTags(ids, to: uid)
                    notify(uid)
                    replyHandler(true, nil)
                case "generate":
                    guard generating.insert(uid).inserted else {
                        replyHandler(nil, "Tags are already being generated.")
                        return
                    }
                    notify(uid)
                    defer { generating.remove(uid); notify(uid) }
                    let file = try await files.file(uid)
                    let suggestions = try await worker.generate(file)
                    try await files.saveGeneratedTags(suggestions, for: file)
                    replyHandler(true, nil)
                case "hash":
                    let file = try await files.file(uid)
                    let hash = try await Task.detached(priority: .utility) { try file.sha256() }.value
                    try await files.saveHash(hash, for: file)
                    replyHandler(true, nil)
                default:
                    replyHandler(nil, "Invalid tag request.")
                }
            } catch {
                replyHandler(nil, error.localizedDescription)
            }
        }
    }
}
