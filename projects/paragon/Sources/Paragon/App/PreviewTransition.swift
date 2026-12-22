import AppKit
import WebKit

/// Animate a single composited frame so WebKit never has to reflow the player
/// or change the user's saved window size during the zoom.
@MainActor
final class PreviewTransition {
    private var overlay: NSWindow?
    private var snapshot: Task<Void, Never>?

    var isRunning: Bool { snapshot != nil || overlay != nil }

    func cancel() {
        snapshot?.cancel()
        snapshot = nil
        overlay?.orderOut(nil)
        overlay = nil
    }

    func run(window: NSWindow, web: WKWebView, anchor: NSRect?, opening: Bool,
             completion: @escaping () -> Void) {
        // Reverse from the current on-screen position if Space interrupts opening.
        if !opening, let overlay, let layer = overlay.contentView?.layer?.sublayers?.first,
           let visible = layer.presentation(), let image = layer.contents as? NSImage, let anchor {
            let frame = visible.frame.offsetBy(dx: overlay.frame.minX, dy: overlay.frame.minY)
            cancel()
            zoom(image, window: window, anchor: anchor, opening: false, frame: frame, completion: completion)
            return
        }
        cancel()
        // If opening was cancelled before the first frame, there is nothing to shrink.
        guard opening || window.alphaValue > 0, let anchor, !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion,
              !window.styleMask.contains(.fullScreen), !window.isMiniaturized,
              window.screen?.frame.intersects(anchor) == true else {
            completion()
            return
        }

        snapshot = Task { [weak self] in
            let config = WKSnapshotConfiguration()
            config.afterScreenUpdates = opening
            let image = try? await web.takeSnapshot(configuration: config)
            guard let self, !Task.isCancelled else { return }
            self.snapshot = nil
            guard let image, window.isOnActiveSpace else {
                completion()
                return
            }
            self.zoom(image, window: window, anchor: anchor, opening: opening, frame: window.frame, completion: completion)
        }
    }

    private func zoom(_ image: NSImage, window: NSWindow, anchor: NSRect, opening: Bool,
                      frame: NSRect, completion: @escaping () -> Void) {
        let area = frame.union(anchor).integral
        let panel = NSWindow(contentRect: area, styleMask: .borderless, backing: .buffered, defer: false)
        panel.isReleasedWhenClosed = false
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.ignoresMouseEvents = true
        panel.collectionBehavior = window.collectionBehavior
        panel.animationBehavior = .none
        panel.isExcludedFromWindowsMenu = true
        overlay = panel

        let root = CALayer()
        let layer = CALayer()
        layer.contents = image
        layer.contentsGravity = .resizeAspectFill
        layer.masksToBounds = true
        layer.cornerRadius = 14
        layer.cornerCurve = .continuous
        let start = opening ? anchor : frame
        let end = opening ? frame : anchor
        layer.frame = end.offsetBy(dx: -area.minX, dy: -area.minY)
        layer.opacity = opening ? 1 : 0
        root.addSublayer(layer)
        panel.contentView?.layer = root
        panel.contentView?.wantsLayer = true
        CATransaction.begin()
        CATransaction.setAnimationDuration(opening ? 0.21 : 0.17)
        CATransaction.setAnimationTimingFunction(opening
            ? CAMediaTimingFunction(controlPoints: 0.16, 0.82, 0.24, 1)
            : CAMediaTimingFunction(controlPoints: 0.42, 0, 0.64, 1))
        CATransaction.setCompletionBlock { [weak self, weak panel] in
            guard let self, let panel, self.overlay === panel else { return }
            completion()
            panel.orderOut(nil)
            self.overlay = nil
        }
        let position = CABasicAnimation(keyPath: "position")
        position.fromValue = CGPoint(x: start.midX - area.minX, y: start.midY - area.minY)
        let bounds = CABasicAnimation(keyPath: "bounds")
        bounds.fromValue = CGRect(origin: .zero, size: start.size)
        let opacity = CABasicAnimation(keyPath: "opacity")
        opacity.fromValue = opening ? 0.3 : 1.0
        for animation in [position, bounds, opacity] {
            animation.duration = CATransaction.animationDuration()
            animation.timingFunction = CATransaction.animationTimingFunction()
            layer.add(animation, forKey: animation.keyPath)
        }
        panel.order(.above, relativeTo: window.windowNumber)
        panel.displayIfNeeded()
        window.alphaValue = 0
        CATransaction.commit()
    }
}
