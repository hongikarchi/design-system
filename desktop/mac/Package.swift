// swift-tools-version:5.9
// The program's window on macOS (docs/adr/ADR-010-the-packed-program.md): the server's page in a WKWebView.
import PackageDescription

let package = Package(
    name: "DesignSystem",
    platforms: [.macOS(.v13)],
    targets: [.executableTarget(name: "DesignSystem", path: "Sources/DesignSystem")]
)
