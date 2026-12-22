import AppKit
import WebKit

@MainActor
final class PreviewWindow: NSObject, NSWindowDelegate, WKScriptMessageHandler {
    private weak var browser: WKWebView?
    private let index: URL
    private let fileIndex: FileIndex
    private let tags: TagBridge
    private var window: NSWindow?
    private var web: WKWebView? { window?.contentView as? WKWebView }
    private var loaded = false
    private var state: [String: Any]?
    private var openingAnchor: NSRect?
    private var keyMonitor: Any?
    private let transition = PreviewTransition()

    init(browser: WKWebView, index: URL, fileIndex: FileIndex, tags: TagBridge) {
        self.tags = tags
        self.fileIndex = fileIndex
        self.browser = browser
        self.index = index
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == index,
              let sender = message.webView, let body = message.body as? [String: Any],
              let session = body["session"] as? Int else { return }

        if sender === browser, message.name == "seekPreview" {
            guard loaded, session == state?["session"] as? Int,
                  let file = state?["file"] as? [String: Any],
                  let uid = body["uid"] as? String, uid == file["uid"] as? String,
                  let key = body["key"] as? String, key == "ArrowLeft" || key == "ArrowRight" else { return }
            web?.callAsyncJavaScript("window.seekPreview(key)", arguments: ["key": key],
                                     in: nil, in: .page, completionHandler: nil)
            return
        }

        if sender === browser, message.name == "showPreview" {
            let opening = body["open"] as? Bool == true
            guard opening || session == state?["session"] as? Int else { return }
            guard let file = body["file"] as? [String: Any], let name = file["name"] as? String else {
                hide(anchor: screenRect(body))
                return
            }
            if window == nil { createWindow() }
            if opening {
                transition.cancel()
                if state == nil { window?.alphaValue = 0 }
                openingAnchor = screenRect(body)
            }
            state = body
            window?.title = name
            if opening, let window {
                // Reorder a visible preview left behind on another Space without taking keyboard focus.
                if window.isVisible && !window.isOnActiveSpace && !window.styleMask.contains(.fullScreen) {
                    window.orderOut(nil)
                }
                window.orderFront(nil)
            }
            if loaded { sendState() }
        } else if sender === web, message.name == "previewAction",
                  session == state?["session"] as? Int, let action = body["action"] as? String {
            switch action {
            case "close", "next", "previous", "rename", "download", "deleteFile": notifyBrowser(body)
            default: break
            }
        }
    }

    // DOM coordinates start at the top left. AppKit screen coordinates start at the bottom left.
    private func screenRect(_ body: [String: Any]) -> NSRect? {
        guard let browser, let parent = browser.window, parent.isVisible, !parent.isMiniaturized,
              let rect = body["anchor"] as? [String: Double],
              let x = rect["x"], let y = rect["y"], let width = rect["width"], let height = rect["height"],
              [x, y, width, height].allSatisfy({ $0.isFinite }), width > 0, height > 0 else { return nil }
        let local = NSRect(x: x, y: browser.isFlipped ? y : browser.bounds.height - y - height,
                           width: width, height: height).intersection(browser.bounds)
        guard !local.isEmpty else { return nil }
        return parent.convertToScreen(browser.convert(local, to: nil))
    }

    private func createWindow() {
        let config = Paragon.webConfiguration(fileIndex: fileIndex, tags: tags)
        config.userContentController.add(self, name: "previewAction")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = browser?.navigationDelegate
        let window = Paragon.makeWindow(web: web, title: "Preview", size: NSSize(width: 900, height: 640),
                                        dragLeading: 100, dragTrailing: 128)
        window.backgroundColor = NSColor(srgbRed: 0.07, green: 0.07, blue: 0.07, alpha: 1)
        web.underPageBackgroundColor = window.backgroundColor
        // The preloaded window can outlive the Space where it was first displayed.
        window.collectionBehavior = [.moveToActiveSpace, .fullScreenAuxiliary]
        window.animationBehavior = .none
        window.contentMinSize = NSSize(width: 400, height: 300)
        window.delegate = self
        window.setFrameAutosaveName("ParagonPreview")
        self.window = window
        keyMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self, weak window] event in
            guard let self, let window, self.state != nil,
                  window.isKeyWindow || self.browser?.window?.isKeyWindow == true else { return event }
            let modifiers = event.modifierFlags.intersection([.control, .command, .option, .shift])
            let closeShortcut = (modifiers == .control || modifiers == .command)
                && event.charactersIgnoringModifiers?.lowercased() == "w"
            let earlySpace = window.isKeyWindow && modifiers.isEmpty && window.alphaValue == 0 && event.characters == " "
            guard closeShortcut || earlySpace else { return event }
            if !event.isARepeat { self.requestClose() }
            return nil
        }
        web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
    }

    func didLoad(_ sender: WKWebView) {
        // Warm the preview once, after the browser has loaded.
        if sender === browser, window == nil { createWindow() }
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
        guard let state, let web, let window, let session = state["session"] as? Int else { return }
        web.callAsyncJavaScript(
            "await window.showPreview(state)",
            arguments: ["state": state], in: nil, in: .page) { [weak self, weak web] result in
                guard let self, let web, self.web === web, session == self.state?["session"] as? Int else { return }
                if case .failure(let error) = result {
                    self.loadFailed(web, error)
                } else if window.alphaValue == 0, !self.transition.isRunning {
                    self.transition.run(window: window, web: web, anchor: self.openingAnchor, opening: true) {
                        window.alphaValue = 1
                    }
                }
            }
    }

    private func notifyBrowser(_ action: [String: Any]) {
        browser?.callAsyncJavaScript(
            "window.dispatchEvent(new CustomEvent('paragon-preview-action', {detail: action}))",
            arguments: ["action": action], in: nil, in: .page, completionHandler: nil)
    }

    private func requestClose() {
        if let session = state?["session"] {
            notifyBrowser(["session": session, "action": "close"])
        }
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        requestClose()
        return false
    }

    private func hide(anchor: NSRect?) {
        guard let window, let web else { return }
        state = nil
        web.pauseAllMediaPlayback(completionHandler: nil)
        transition.run(window: window, web: web, anchor: anchor, opening: false) {
            window.orderOut(nil)
            web.evaluateJavaScript("void window.showPreview(null)")
        }
    }

    // Only tear down the web view on failure or when the browser closes.
    func close() {
        transition.cancel()
        requestClose()
        state = nil
        loaded = false
        if let keyMonitor { NSEvent.removeMonitor(keyMonitor) }
        keyMonitor = nil
        web?.stopLoading()
        web?.configuration.userContentController.removeScriptMessageHandler(forName: "previewAction")
        window?.close()
        window = nil
    }
}
