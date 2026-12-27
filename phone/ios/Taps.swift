// Throwaway: presses on the simulator's screen what the driver asks for, one file per command.
import XCTest

final class Taps: XCTestCase {
  let io = "/tmp/phone-io"
  func testTaps() throws {
    continueAfterFailure = true
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    safari.activate()
    var n = 0
    answer("ready", [:])
    let idle = 300.0
    var since = Date()
    while Date().timeIntervalSince(since) < idle {
      guard let data = FileManager.default.contents(atPath: "\(io)/do-\(n).json"),
        let ask = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
      else { usleep(30_000); continue }
      since = Date()
      let what = ask["do"] as? String ?? ""
      if what == "end" { answer("did-\(n)", [:]); return }
      answer("did-\(n)", run(what, ask, safari))
      n += 1
    }
  }

  func answer(_ name: String, _ value: [String: Any]) {
    let data = try! JSONSerialization.data(withJSONObject: value)
    let path = "\(io)/\(name).json"
    try! data.write(to: URL(fileURLWithPath: path), options: .atomic)
  }

  func rect(_ r: CGRect) -> [String: Double] {
    ["x": r.minX, "y": r.minY, "w": r.width, "h": r.height]
  }

  func run(_ what: String, _ ask: [String: Any], _ safari: XCUIApplication) -> [String: Any] {
    func at(_ x: String, _ y: String) -> XCUICoordinate {
      safari.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: ask[x] as? Double ?? 0, dy: ask[y] as? Double ?? 0))
    }
    switch what {
    case "tap": at("x", "y").tap()
    case "drag":
      at("x", "y").press(forDuration: 0.05, thenDragTo: at("x2", "y2"), withVelocity: 300, thenHoldForDuration: 0.3)
    case "type": safari.typeText(ask["text"] as? String ?? "")
    case "pinch": safari.webViews.firstMatch.pinch(withScale: ask["scale"] as? Double ?? 2, velocity: 2)
    case "activate": safari.activate()
    case "rotate":
      XCUIDevice.shared.orientation = (ask["side"] as? Bool ?? false) ? .landscapeLeft : .portrait
      sleep(2)
    case "keyboard":
      let k = safari.keyboards.firstMatch
      var out: [String: Any] = ["screen": rect(safari.frame), "up": k.exists]
      if k.exists {
        out["frame"] = rect(k.frame)
        out["bars"] = safari.toolbars.allElementsBoundByIndex.map { rect($0.frame) }
      }
      return out
    case "hide":
      for name in ["Done", "done", "완료", "Close", "Hide keyboard", "Dismiss", "checkmark"] {
        for b in [safari.toolbars.buttons[name], safari.keyboards.buttons[name], safari.buttons[name]] {
          if b.exists && b.isHittable { b.tap(); return ["by": name] }
        }
      }
      return ["tree": safari.debugDescription]
    case "tree": return ["tree": safari.debugDescription]
    case "shot":
      try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: ask["file"] as! String))
    default: return ["error": "unknown \(what)"]
    }
    return [:]
  }
}
