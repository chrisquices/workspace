import AppKit
import WebKit

@MainActor
final class PreviewWindow: NSObject, NSWindowDelegate, WKScriptMessageHandler {
    private weak var browser: WKWebView?
    private let index: URL
    private var window: NSWindow?
    private var web: WKWebView? { window?.contentView as? WKWebView }
    private var loaded = false
    private var state: [String: Any]?

    init(browser: WKWebView, index: URL) {
        self.browser = browser
        self.index = index
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index,
              let sender = message.webView, let body = message.body as? [String: Any],
              let session = body["session"] as? Int else { return }

        if sender === browser, message.name == "showPreview" {
            let opening = body["open"] as? Bool == true
            guard opening || session == state?["session"] as? Int else { return }
            guard let file = body["file"] as? [String: Any], let name = file["name"] as? String else {
                close()
                return
            }
            state = body
            if window == nil { createWindow() }
            window?.title = name
            if loaded { sendState() }
            if opening {
                window?.makeKeyAndOrderFront(nil)
                window?.makeFirstResponder(web)
            }
        } else if sender === web, message.name == "previewAction",
                  session == state?["session"] as? Int, let action = body["action"] as? String {
            switch action {
            case "close": close()
            case "next", "previous", "rename", "deleteFile": notifyBrowser(body)
            default: break
            }
        }
    }

    private func createWindow() {
        let config = Paragon.webConfiguration()
        config.userContentController.add(self, name: "previewAction")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = browser?.navigationDelegate
        let window = Paragon.makeWindow(web: web, title: "Preview", size: NSSize(width: 900, height: 640),
                                        dragLeading: 100, dragTrailing: 128)
        window.contentMinSize = NSSize(width: 400, height: 300)
        window.delegate = self
        window.setFrameAutosaveName("ParagonPreview")
        self.window = window
        web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
    }

    // The selection can change while the preview page is loading.
    func didLoad(_ sender: WKWebView) {
        guard sender === web else { return }
        loaded = true
        sendState()
    }

    func loadFailed(_ sender: WKWebView, _ error: Error) {
        guard sender === web else { return }
        NSLog("Paragon preview: %@", error.localizedDescription)
        close()
    }

    private func sendState() {
        guard let state, let web else { return }
        web.callAsyncJavaScript(
            "window.dispatchEvent(new CustomEvent('paragon-preview', {detail: state}))",
            arguments: ["state": state], in: nil, in: .page) { [weak self, weak web] result in
                if case .failure(let error) = result, let web {
                    self?.loadFailed(web, error)
                }
            }
    }

    private func notifyBrowser(_ action: [String: Any]) {
        browser?.callAsyncJavaScript(
            "window.dispatchEvent(new CustomEvent('paragon-preview-action', {detail: action}))",
            arguments: ["action": action], in: nil, in: .page, completionHandler: nil)
    }

    func close() {
        window?.close()
    }

    func windowWillClose(_ notification: Notification) {
        web?.pauseAllMediaPlayback(completionHandler: nil)
        web?.stopLoading()
        web?.configuration.userContentController.removeScriptMessageHandler(forName: "previewAction")
        if let session = state?["session"] {
            notifyBrowser(["session": session, "action": "close"])
        }
        state = nil
        loaded = false
        window = nil
    }
}
