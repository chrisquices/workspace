import AppKit
import WebKit

private final class WindowDragArea: NSView {
    override func mouseDown(with event: NSEvent) {
        window?.performDrag(with: event)
    }
}

@main
@MainActor
final class Paragon: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
    private var window: NSWindow?
    private var preview: PreviewWindow?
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
        let folders = FolderBridge(index: index)
        let tags = TagBridge(index: index, files: folders.fileIndex)
        let config = Self.webConfiguration(fileIndex: folders.fileIndex, tags: tags)
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "editLibrary")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "listFolder")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "folderTree")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "directoryInfo")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "mediaProperties")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "editFolder")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "openTrash")
        config.userContentController.addScriptMessageHandler(folders, contentWorld: .page, name: "download")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        let preview = PreviewWindow(browser: web, index: index, fileIndex: folders.fileIndex, tags: tags)
        config.userContentController.add(preview, name: "showPreview")
        config.userContentController.add(preview, name: "seekPreview")
        self.preview = preview
        let window = Self.makeWindow(web: web, title: "Paragon", size: NSSize(width: 1024, height: 700),
                                     dragLeading: 264, dragTrailing: 64)
        window.delegate = self
        self.window = window
        web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    static func webConfiguration(fileIndex: FileIndex, tags: TagBridge) -> WKWebViewConfiguration {
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(tags, contentWorld: .page, name: "fileTags")
        config.setURLSchemeHandler(PreviewHandler(fileIndex: fileIndex), forURLScheme: "paragon-media")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = true
        return config
    }

    static func makeWindow(web: WKWebView, title: String, size: NSSize,
                           dragLeading: CGFloat, dragTrailing: CGFloat) -> NSWindow {
        let window = NSWindow(contentRect: NSRect(origin: .zero, size: size),
                              styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                              backing: .buffered, defer: false)
        window.title = title
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.titlebarSeparatorStyle = .none
        window.toolbarStyle = .unified
        window.toolbar = NSToolbar(identifier: NSToolbar.Identifier(title))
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
            dragArea.leadingAnchor.constraint(equalTo: web.leadingAnchor, constant: dragLeading),
            dragArea.trailingAnchor.constraint(equalTo: web.trailingAnchor, constant: -dragTrailing),
        ])
        window.center()
        return window
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard frame.isMainFrame, frame.request.url == index, let window, webView.window === window else {
            completionHandler(nil)
            return
        }
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = !parameters.allowsDirectories
        panel.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.targetFrame?.isMainFrame == true && action.request.url == index ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        preview?.didLoad(webView)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        preview?.loadFailed(webView, error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        preview?.loadFailed(webView, error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        preview?.close()
    }

    func windowWillClose(_ notification: Notification) {
        preview?.close()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
