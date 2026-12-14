// swift-tools-version:5.9
// The program's window on macOS (docs/adr/ADR-010-the-packed-program.md): the server's page in a WKWebView.
import PackageDescription

let package = Package(
    name: "DesignSystem",
    platforms: [.macOS(.v13)],
    dependencies: [
        // Updates. 2.10 and later take a program signed for running only (no Apple developer name) by their own key alone.
        .package(url: "https://github.com/sparkle-project/Sparkle", exact: "2.11.0")
    ],
    targets: [
        .executableTarget(
            name: "DesignSystem",
            dependencies: [.product(name: "Sparkle", package: "Sparkle")],
            path: "Sources/DesignSystem",
            // scripts/program/build-mac.ts puts Sparkle.framework there
            linkerSettings: [.unsafeFlags(["-Xlinker", "-rpath", "-Xlinker", "@executable_path/../Frameworks"])]
        )
    ]
)
