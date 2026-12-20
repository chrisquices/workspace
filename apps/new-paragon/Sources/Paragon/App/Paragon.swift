import AppKit
import WebKit

private final class WindowDragArea: NSView {
    override func mouseDown(with event: NSEvent) {
        window?.performDrag(with: event)
    }
}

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
        config.setURLSchemeHandler(PreviewHandler(), forURLScheme: "paragon-media")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = true
        let folders = FolderBridge(index: index)
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "listFolder")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "editFolder")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1024, height: 700),
                              styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                              backing: .buffered, defer: false)
        window.title = "Paragon"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.titlebarSeparatorStyle = .none
        window.toolbarStyle = .unified
        window.toolbar = NSToolbar(identifier: "Paragon")
        window.showsToolbarButton = false
        window.isReleasedWhenClosed = false
        window.contentView = web

        // Keep the traffic lights and Vue navigation buttons clickable.
        let dragArea = WindowDragArea()
        dragArea.translatesAutoresizingMaskIntoConstraints = false
        web.addSubview(dragArea)
        NSLayoutConstraint.activate([
            dragArea.topAnchor.constraint(equalTo: web.topAnchor),
            dragArea.heightAnchor.constraint(equalToConstant: 48),
            dragArea.leadingAnchor.constraint(equalTo: web.leadingAnchor, constant: 264),
            dragArea.trailingAnchor.constraint(equalTo: web.trailingAnchor, constant: -64),
        ])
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
