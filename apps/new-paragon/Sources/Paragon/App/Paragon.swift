import AppKit
import WebKit

@main
@MainActor
final class Paragon: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    private var window: NSWindow?
    private let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "desktop")

    static func main() {
        let app = NSApplication.shared
        let delegate = Paragon()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let index else {
            let alert = NSAlert()
            alert.messageText = "Paragon’s desktop files are missing. Rebuild the app."
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        let config = WKWebViewConfiguration()
        let folders = FolderBridge(index: index)
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "listFolder")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "editFolder")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1024, height: 700),
                              styleMask: [.titled, .closable, .miniaturizable, .resizable],
                              backing: .buffered, defer: false)
        window.title = "Paragon"
        window.isReleasedWhenClosed = false
        window.contentView = web
        window.center()
        self.window = window
        web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.targetFrame?.isMainFrame == true && action.request.url == index ? .allow : .cancel)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
