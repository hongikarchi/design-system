import AppKit
import Sparkle

/// The program on macOS: starts the server, shows its page in a window, and ends both together.
final class AppDelegate: NSObject, NSApplicationDelegate {
    private static let restartsAtMost = 3
    private let server = ServerProcess()
    /// Looks at the latest release now and then, fetches a newer one and puts it in place once the program has ended; what
    /// it looks at and the key it trusts are in Info.plist (scripts/program/build-mac.ts).
    private let updater = SPUStandardUpdaterController(startingUpdater: true, updaterDelegate: nil, userDriverDelegate: nil)
    private var shell: ShellWindow!
    private var restarts = 0
    private var ending = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = mainMenu()
        shell = ShellWindow()
        shell.show()
        server.ended = { [weak self] code in self?.serverEnded(code) }
        startServer()
    }

    /// Opened again from the Dock or Finder: macOS starts no second copy, and the window comes to the front.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        shell.show()
        return false
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func applicationWillTerminate(_ notification: Notification) {
        ending = true
        server.stop()
    }

    private func startServer() {
        server.start { [weak self] result in
            switch result {
            case .success(let address): self?.shell.open(address)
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
