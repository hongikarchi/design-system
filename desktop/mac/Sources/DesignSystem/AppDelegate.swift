import AppKit
import ServiceManagement
import Sparkle

/// The program on macOS: starts the server, shows its page in a window, and stays in the menu bar when the window is
/// closed; its menu there opens it again and quits it (docs/SPEC.md, "Installing and running").
final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private static let restartsAtMost = 3
    private let server = ServerProcess()
    /// Looks at the latest release now and then, fetches a newer one and puts it in place once the program has ended; what
    /// it looks at and the key it trusts are in Info.plist (scripts/program/build-mac.ts).
    private let updater = SPUStandardUpdaterController(startingUpdater: true, updaterDelegate: nil, userDriverDelegate: nil)
    private var shell: ShellWindow!
    private var restarts = 0
    private var ending = false
    private var statusItem: NSStatusItem!
    private let aiItem = NSMenuItem(title: "AI 연결 준비 중", action: nil, keyEquivalent: "")
    private var origin: URL?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = mainMenu()
        shell = ShellWindow()
        shell.asked = { [weak self] asked in self?.pageAsked(asked) }
        shell.closed = { NSApp.setActivationPolicy(.accessory) }
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.button?.image = NSImage(systemSymbolName: "square.grid.2x2", accessibilityDescription: appName)
        statusItem.button?.toolTip = appName
        statusItem.menu = statusMenu()
        // started at login it waits in the menu bar
        if !launchedAsLoginItem() { shell.show() } else { NSApp.setActivationPolicy(.accessory) }
        server.ended = { [weak self] code in self?.serverEnded(code) }
        startServer()
    }

    /// Opened again from the Dock or Finder: macOS starts no second copy, and the window comes to the front.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        shell.show()
        return false
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationWillTerminate(_ notification: Notification) {
        ending = true
        server.stop()
    }

    private func startServer() {
        server.start { [weak self] result in
            switch result {
            case .success(let address):
                self?.origin = address
                self?.shell.open(address)
            case .failure(let error): self?.shell.say("\(appName)을 열지 못했습니다.\n\(error.message)")
            }
        }
    }

    private func serverEnded(_ code: Int32) {
        guard !ending else { return }
        restarts += 1
        guard restarts <= Self.restartsAtMost else {
            shell.say("프로그램의 서버가 자꾸 멈춥니다 (코드 \(code)). 프로그램을 닫고 다시 여세요.")
            return
        }
        shell.say("프로그램의 서버가 멈춰 다시 켜고 있습니다…")
        startServer()
    }

    private func launchedAsLoginItem() -> Bool {
        guard let event = NSAppleEventManager.shared().currentAppleEvent else { return false }
        return event.eventID == kAEOpenApplication
            && event.paramDescriptor(forKeyword: keyAEPropData)?.enumCodeValue == keyAELaunchedAsLogInItem
    }

    /// Open, 설정, the update, the AI connection's state, quit: as on Windows.
    private func statusMenu() -> NSMenu {
        let menu = NSMenu()
        let open = NSMenuItem(title: "\(appName) 열기", action: #selector(showWindow), keyEquivalent: "")
        open.target = self
        menu.addItem(open)
        let settings = NSMenuItem(title: "설정", action: #selector(showSettings), keyEquivalent: ",")
        settings.target = self
        menu.addItem(settings)
        menu.addItem(.separator())
        let update = NSMenuItem(
            title: "업데이트 확인… (\(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") ?? ""))",
            action: #selector(SPUStandardUpdaterController.checkForUpdates(_:)), keyEquivalent: "")
        update.target = updater
        menu.addItem(update)
        aiItem.isEnabled = false
        menu.addItem(aiItem)
        menu.addItem(.separator())
        menu.addItem(NSMenuItem(title: "끝내기", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        menu.delegate = self
        return menu
    }

    @objc private func showWindow() { shell.show() }
    @objc private func showSettings() { shell.openSettings() }

    /// What the page asks of the program (src/lib/program/shell.ts).
    private func pageAsked(_ asked: String) {
        switch asked {
        case "update-now": updater.checkForUpdates(nil)
        case "autostart-on", "autostart-off":
            do {
                if asked == "autostart-on" { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
            } catch {
                let alert = NSAlert()
                alert.messageText = "PC를 켤 때 같이 켜기를 바꾸지 못했습니다."
                alert.informativeText = error.localizedDescription
                alert.runModal()
            }
        case "open-accountswitch":
            let app = URL(fileURLWithPath: "/Applications/AccountSwitch.app")
            if FileManager.default.fileExists(atPath: app.path) {
                NSWorkspace.shared.openApplication(at: app, configuration: NSWorkspace.OpenConfiguration())
            } else if let page = URL(string: "https://github.com/hongikarchi/AccountSwitch/releases/latest") {
                NSWorkspace.shared.open(page)
            }
        default: break
        }
        // Sparkle says nothing of a newer version before it is asked: 설정 offers to ask
        shell.send([
            "type": "state",
            "version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") ?? "",
            "update": "ask",
            "available": NSNull(),
            "autostart": SMAppService.mainApp.status == .enabled,
        ])
    }

    /// The usual menus: without them ⌘C, ⌘V, ⌘A, ⌘W and ⌘Q do nothing.
    private func mainMenu() -> NSMenu {
        let main = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) {
            let menu = NSMenu(title: title)
            items.forEach(menu.addItem)
            let item = NSMenuItem()
            item.submenu = menu
            main.addItem(item)
        }
        func item(_ title: String, _ action: Selector, _ key: String) -> NSMenuItem {
            NSMenuItem(title: title, action: action, keyEquivalent: key)
        }
        add(appName, [
            item("\(appName) 가리기", #selector(NSApplication.hide(_:)), "h"),
            .separator(),
            item("\(appName) 종료", #selector(NSApplication.terminate(_:)), "q"),
        ])
        add("편집", [
            item("실행 취소", Selector(("undo:")), "z"),
            item("실행 복귀", Selector(("redo:")), "Z"),
            .separator(),
            item("오려두기", #selector(NSText.cut(_:)), "x"),
            item("복사하기", #selector(NSText.copy(_:)), "c"),
            item("붙여넣기", #selector(NSText.paste(_:)), "v"),
            item("모두 선택", #selector(NSText.selectAll(_:)), "a"),
        ])
        add("윈도우", [
            item("닫기", #selector(NSWindow.performClose(_:)), "w"),
            item("최소화", #selector(NSWindow.performMiniaturize(_:)), "m"),
        ])
        return main
    }
}

extension AppDelegate {
    /// The state of the AI connection, read as the menu opens.
    func menuWillOpen(_ menu: NSMenu) {
        guard let origin, let url = URL(string: origin.absoluteString + "/api/v1/ai_access") else { return }
        URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
            let answer = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
            let on = answer?["on"] as? Bool ?? false
            let port = answer?["port"].map { "\($0)" } ?? ""
            DispatchQueue.main.async {
                self?.aiItem.title = on ? "AI 연결 켜짐 · \(port)" : "AI 연결 꺼짐: 다른 프로그램이 \(port) 포트를 씁니다"
            }
        }.resume()
    }
}
