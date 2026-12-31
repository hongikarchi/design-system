import AppKit
import WebKit

/// The program's window: the server's page without a browser around it. Closing it ends the program.
final class ShellWindow: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, NSWindowDelegate {
    /// What the page asks of the program besides the folder dialog (src/lib/program/shell.ts): state, update-now,
    /// autostart-on, autostart-off, open-accountswitch. The answer comes back through `send`.
    var asked: ((String) -> Void)?
    /// The window was closed; the program stays in the menu bar.
    var closed: (() -> Void)?
    private var settingsAsked = false
    private let window: NSWindow
    private let view: WKWebView
    private let said = NSTextField(wrappingLabelWithString: "\(appName)을 여는 중입니다…")
    private var origin: String?
    private var picking = false

    override init() {
        let configuration = WKWebViewConfiguration()
        view = WKWebView(frame: .zero, configuration: configuration)
        let screen = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1440, height: 900)
        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: min(1480, screen.width - 40), height: min(940, screen.height - 40)),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        super.init()
        window.delegate = self
        configuration.userContentController.add(self, name: "shell")
        window.title = appName
        window.minSize = NSSize(width: 420, height: 480)
        window.isReleasedWhenClosed = false
        window.center()
        window.setFrameAutosaveName("DesignSystem")
        view.navigationDelegate = self
        view.uiDelegate = self
        view.isHidden = true
        said.alignment = .center
        said.textColor = .secondaryLabelColor

        let content = NSView()
        for child in [view, said] as [NSView] {
            child.translatesAutoresizingMaskIntoConstraints = false
            content.addSubview(child)
        }
        NSLayoutConstraint.activate([
            view.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            view.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            view.topAnchor.constraint(equalTo: content.topAnchor),
            view.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            said.centerXAnchor.constraint(equalTo: content.centerXAnchor),
            said.centerYAnchor.constraint(equalTo: content.centerYAnchor),
            said.widthAnchor.constraint(lessThanOrEqualTo: content.widthAnchor, constant: -40),
        ])
        window.contentView = content
    }

    func windowWillClose(_ notification: Notification) {
        closed?()
    }

    /// Tells the page something, as the folder dialog's answer is told.
    func send(_ object: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: object) else { return }
        let text = String(decoding: data, as: UTF8.self)
        view.evaluateJavaScript("window.dispatchEvent(new MessageEvent('shell', { data: \(text) }))")
    }

    /// The menu bar's 설정: the page opens that screen, once it is there.
    func openSettings() {
        show()
        if origin != nil && !view.isLoading { send(["type": "open-settings"]) } else { settingsAsked = true }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard settingsAsked else { return }
        settingsAsked = false
        send(["type": "open-settings"])
    }

    func show() {
        NSApp.setActivationPolicy(.regular)
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func open(_ address: URL) {
        origin = address.absoluteString
        said.isHidden = true
        view.isHidden = false
        guard let page = URL(string: address.absoluteString + "/") else { return }
        view.load(URLRequest(url: page))
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        // An address opened in the person's browser instead is a cancelled one here, and no failure.
        let code = (error as NSError).code
        guard code != NSURLErrorCancelled, code != 102 else { return }
        say("화면을 열지 못했습니다.\n\(error.localizedDescription)")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    func say(_ text: String) {
        said.stringValue = text
        said.isHidden = false
        view.isHidden = true
    }

    private func isOwn(_ url: URL?) -> Bool {
        guard let origin, let address = url?.absoluteString else { return false }
        return address == origin || address.hasPrefix(origin + "/")
    }

    private func openOutside(_ url: URL?) {
        guard let url, url.scheme == "http" || url.scheme == "https" else { return }
        NSWorkspace.shared.open(url)
    }

    // Only the program's own page is shown here; any other address opens in the person's browser. What the page shows in a
    // frame, the compared pages at their own address, is for its own policy to allow (server/src/page.rs).
    func webView(
        _ webView: WKWebView,
        decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        let own = isOwn(action.request.url) || action.targetFrame?.isMainFrame == false
        if !own { openOutside(action.request.url) }
        decisionHandler(own ? .allow : .cancel)
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for action: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        openOutside(action.request.url)
        return nil
    }

    /// The one thing the page asks of the window (src/lib/program/shell.ts): the system's folder dialog, for
    /// 프로젝트 연결. It is answered with the folder, or null when none was chosen.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? String, message.frameInfo.isMainFrame, isOwn(message.frameInfo.request.url)
        else { return }
        guard body == "pick-folder" else {
            asked?(body)
            return
        }
        guard !picking else { return }
        picking = true
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.message = "연결할 프로젝트 폴더"
        panel.prompt = "이 폴더 고르기"
        panel.beginSheetModal(for: window) { [weak self] response in
            guard let self else { return }
            self.picking = false
            let folder: Any = response == .OK ? (panel.url?.path as Any? ?? NSNull()) : NSNull()
            guard let data = try? JSONSerialization.data(withJSONObject: ["type": "folder", "folder": folder]) else { return }
            let answer = String(decoding: data, as: UTF8.self)
            self.view.evaluateJavaScript("window.dispatchEvent(new MessageEvent('shell', { data: \(answer) }))")
        }
    }
}
