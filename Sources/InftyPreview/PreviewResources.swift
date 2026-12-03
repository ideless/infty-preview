import UniformTypeIdentifiers
import WebKit

final class PreviewResources: NSObject, WKURLSchemeHandler {
    static let scheme = "infty-preview"
    static let page = URL(string: "\(scheme)://app/index.html")!

    private let documentDirectory: URL
    private let assets: URL

    init(document: URL) {
        documentDirectory = document.deletingLastPathComponent()
        let bundled = Bundle.main.url(forResource: "InftyPreview_InftyPreview", withExtension: "bundle")
            .flatMap { Bundle(url: $0) }
        assets = (bundled ?? .module).resourceURL!.appendingPathComponent("Preview", isDirectory: true)
    }

    func documentResource(_ url: URL) -> URL? {
        let prefix = "/local/"
        let path = url.path(percentEncoded: false)
        guard url.scheme == Self.scheme, url.host == "document", path.hasPrefix(prefix) else { return nil }
        return containedFile(in: documentDirectory, path: String(path.dropFirst(prefix.count)))
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let request = task.request.url, let (file, mimeType) = resource(for: request),
              let values = try? file.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey]),
              values.isRegularFile == true, let size = values.fileSize, size <= 25 * 1024 * 1024,
              let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.resourceUnavailable))
            return
        }
        task.didReceive(URLResponse(
            url: request, mimeType: mimeType, expectedContentLength: data.count, textEncodingName: nil
        ))
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private func resource(for url: URL) -> (URL, String)? {
        if url.host == "app" {
            let path = String(url.path(percentEncoded: false).dropFirst())
            guard let file = containedFile(in: assets, path: path) else { return nil }
            let types = ["html": "text/html", "css": "text/css", "js": "text/javascript", "woff2": "font/woff2"]
            return types[file.pathExtension].map { (file, $0) }
        }

        guard let file = documentResource(url),
              let type = UTType(filenameExtension: file.pathExtension), type.conforms(to: .image),
              let mime = type.preferredMIMEType else { return nil }
        return (file, mime)
    }

    private func containedFile(in directory: URL, path: String) -> URL? {
        guard !path.isEmpty, !path.contains("\0") else { return nil }
        let root = directory.resolvingSymlinksInPath().standardizedFileURL
        let file = root.appendingPathComponent(path).resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(root.path.hasSuffix("/") ? root.path : root.path + "/") else { return nil }
        return file
    }
}
