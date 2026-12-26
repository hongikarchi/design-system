import Foundation

let appName = "Design System"

struct ServerError: Error {
    let message: String
}

/// The program's server (Contents/MacOS/design-system-server), a hidden child process. It ends when its input closes:
/// on `stop`, and also when this program is killed, since the system then closes what it held.
final class ServerProcess {
    /// Far longer than a write takes: only a server that hangs is still there then.
    private static let stopWithin: TimeInterval = 120
    private var process: Process?
    private var input: Pipe?
    private var stopping = false
    /// The server ended by itself, with this exit code. On the main thread.
    var ended: ((Int32) -> Void)?

    /// Starts the server; `done` gets the address of its page, on the main thread.
    func start(_ done: @escaping (Result<URL, ServerError>) -> Void) {
        let program = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/design-system-server")
        guard FileManager.default.isExecutableFile(atPath: program.path) else {
            return done(.failure(ServerError(message: "서버 파일이 없습니다: \(program.path)")))
        }
        let process = Process()
        let input = Pipe(), output = Pipe(), errors = Pipe()
        process.executableURL = program
        process.arguments = ["--with-parent"]
        process.environment = Self.environment()
        process.standardInput = input
        process.standardOutput = output
        process.standardError = errors

        // Only touched on the main thread.
        var answered = false
        var heard = ""
        var last = ""
        func answer(_ result: Result<URL, ServerError>) {
            guard !answered else { return }
            answered = true
            done(result)
        }
        func listen(_ pipe: Pipe, _ take: @escaping (String) -> Void) {
            pipe.fileHandleForReading.readabilityHandler = { handle in
                let data = handle.availableData
                // Empty: the other end is closed, and the handler would be called for ever.
                guard !data.isEmpty else { return handle.readabilityHandler = nil }
                let text = String(decoding: data, as: UTF8.self)
                DispatchQueue.main.async { take(text) }
            }
        }
        listen(output) { text in
            heard += text
            let said = heard.range(of: #"design-system: http://127\.0\.0\.1:\d+(?=\s)"#, options: .regularExpression)
            guard let said, let address = URL(string: String(heard[said].dropFirst("design-system: ".count))) else { return }
            answer(.success(address))
        }
        listen(errors) { text in
            last = text.split(separator: "\n").last.map(String.init) ?? last
            Self.log(text)
        }
        process.terminationHandler = { finished in
            DispatchQueue.main.async { [weak self] in
                let code = finished.terminationStatus
                let starting = !answered
                answer(.failure(ServerError(message: last.isEmpty ? "종료 코드 \(code)" : last)))
                guard let self, !starting, !self.stopping else { return }
                self.ended?(code)
            }
        }
        do {
            try process.run()
        } catch {
            return answer(.failure(ServerError(message: error.localizedDescription)))
        }
        self.process = process
        self.input = input
    }

    /// Ends the server and waits until it has, so that a write that has begun is not cut off. It bounds the rest itself
    /// (server/src/http.ts). One that hangs is ended by force.
    func stop() {
        stopping = true
        guard let process, process.isRunning else { return }
        try? input?.fileHandleForWriting.close()
        let end = Date().addingTimeInterval(Self.stopWithin)
        while process.isRunning && Date() < end { Thread.sleep(forTimeInterval: 0.05) }
        if process.isRunning { process.terminate() }
    }

    /// The environment for the server. An app opened from Finder looks for programs in the system's folders only; the
    /// person's git may lie elsewhere, where their terminal finds it.
    private static func environment() -> [String: String] {
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = terminalPath()
        // Meant for the person's own Node, not for this one.
        env.removeValue(forKey: "NODE_OPTIONS")
        env.removeValue(forKey: "NODE_PATH")
        return env
    }

    private static func terminalPath() -> String {
        let usual = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
        let shell = ProcessInfo.processInfo.environment["SHELL"].flatMap { $0.isEmpty ? nil : $0 } ?? "/bin/zsh"
        let process = Process()
        let output = Pipe()
        process.executableURL = URL(fileURLWithPath: shell)
        process.arguments = ["-ilc", "printf '\\n%s' \"$PATH\""]
        process.standardInput = FileHandle.nullDevice
        process.standardOutput = output
        process.standardError = FileHandle.nullDevice
        guard (try? process.run()) != nil else { return usual }
        let end = Date().addingTimeInterval(5)
        while process.isRunning && Date() < end { Thread.sleep(forTimeInterval: 0.05) }
        guard !process.isRunning else {
            process.terminate()
            return usual
        }
        // What a start-up file prints comes first; the path is the last line.
        let text = String(decoding: output.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
        guard let path = text.split(separator: "\n").last, path.contains("/") else { return usual }
        return path + ":" + usual
    }

    /// What the server says went wrong, in logs/server-YYYY-MM-DD.log of the settings folder.
    private static func log(_ text: String) {
        let custom = ProcessInfo.processInfo.environment["DESIGN_SYSTEM_DATA"].flatMap { $0.isEmpty ? nil : $0 }
        let data = custom.map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Application Support/design-system")
        let folder = data.appendingPathComponent("logs")
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let day = ISO8601DateFormatter.string(from: Date(), timeZone: .current, formatOptions: [.withFullDate])
        let file = folder.appendingPathComponent("server-\(day).log")
        if !FileManager.default.fileExists(atPath: file.path) {
            FileManager.default.createFile(atPath: file.path, contents: nil)
        }
        guard let handle = try? FileHandle(forWritingTo: file) else { return }
        _ = try? handle.seekToEnd()
        try? handle.write(contentsOf: Data(text.utf8))
        try? handle.close()
    }
}
