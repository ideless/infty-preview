import AppKit
import WebKit

final class PreviewWindowController: NSWindowController, NSWindowDelegate, WKNavigationDelegate {
    private struct Content: Equatable {
        var source = ""
        var message = ""

        init(file: URL) {
            do {
                let values = try file.resourceValues(forKeys: [.isRegularFileKey])
                guard values.isRegularFile == true else {
                    message = "This path is not a regular file."
                    return
                }
                source = try String(contentsOf: file, encoding: .utf8)
            } catch {
                message = "Couldn’t read \(file.lastPathComponent).\n\(error.localizedDescription)"
            }
        }
    }

    private let url: URL
    private let webView: WKWebView
    private let resources: PreviewResources
    private let onClose: () -> Void
    private let openDocument: (URL) -> Void
    private var watcher: FileWatcher?
    private var readRevision = 0
    private var pageReady = false
    private var content: Content?
    private var renderedContent: Content?
    private var renderedSettings: [String: Bool]?
    private var renderedFonts: MarkdownFonts?
    private var isJSON: Bool { url.pathExtension.lowercased() == "json" }
    var canFind: Bool { pageReady }

    init(url: URL, onClose: @escaping () -> Void, openDocument: @escaping (URL) -> Void) {
        self.url = url
        self.onClose = onClose
        self.openDocument = openDocument
        resources = PreviewResources(document: url)

        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.setURLSchemeHandler(resources, forURLScheme: PreviewResources.scheme)
        webView = WKWebView(frame: .zero, configuration: configuration)

        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 820, height: 680),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false
        )
        super.init(window: window)
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.minSize = NSSize(width: 360, height: 240)
        window.title = url.lastPathComponent
        window.representedURL = url
        window.contentView = webView
        window.initialFirstResponder = webView
        window.center()
        shouldCascadeWindows = true
        webView.navigationDelegate = self
        watcher = FileWatcher(url: url) { [weak self] in self?.reload() }
        loadPage()
        reload()
    }

    required init?(coder: NSCoder) { nil }

    func windowWillClose(_ notification: Notification) {
        watcher = nil
        onClose()
    }

    func reload(force: Bool = false) {
        if force {
            watcher?.refresh()
            if !pageReady { loadPage() }
        }
        readRevision += 1
        let revision = readRevision
        let file = url
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let content = Content(file: file)
            DispatchQueue.main.async {
                guard let self, revision == self.readRevision else { return }
                self.content = content
                if force { self.renderedContent = nil }
                self.renderIfNeeded()
            }
        }
    }

    private func loadPage() {
        pageReady = false
        webView.load(URLRequest(url: PreviewResources.page))
    }

    func showFind() {
        guard canFind else { return }
        window?.makeFirstResponder(webView)
        webView.evaluateJavaScript("showSearch();", completionHandler: nil)
    }

    // Update styles in place to preserve the current selection and Find highlights.
    private func applyMarkdownFonts() {
        let fonts = MarkdownFonts()
        guard fonts != renderedFonts else { return }
        webView.callAsyncJavaScript(
            "setMarkdownFonts(text, fallback, code, size, mathScale);",
            arguments: [
                "text": fonts.text, "fallback": fonts.fallback, "code": fonts.code,
                "size": fonts.size, "mathScale": fonts.mathScale,
            ],
            in: nil, in: .page, completionHandler: nil
        )
        renderedFonts = fonts
    }

    func renderIfNeeded() {
        guard pageReady, let content else { return }
        if !isJSON { applyMarkdownFonts() }

        let settings = isJSON ? [:] : RenderSettings.current
        guard content != renderedContent || settings != renderedSettings else { return }
        renderedContent = content
        renderedSettings = settings
        webView.callAsyncJavaScript(
            "updatePreview(source, options, message, isJSON);",
            arguments: ["source": content.source, "options": settings, "message": content.message, "isJSON": isJSON],
            in: nil, in: .page
        ) { [weak self] result in
            if case .failure = result {
                self?.webView.evaluateJavaScript("""
                    if (typeof updatePreview === 'function') {
                        updatePreview('', {}, 'The preview could not be rendered.');
                    } else {
                        document.querySelector('main').hidden = true;
                        const status = document.querySelector('[role=status]');
                        status.textContent = 'The preview could not be rendered.';
                        status.hidden = false;
                    }
                    """, completionHandler: nil)
            }
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageReady = true
        renderedContent = nil
        renderedFonts = nil
        renderIfNeeded()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        pageReady = false
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let destination = action.request.url else { return .cancel }
        if destination == PreviewResources.page { return .allow }
        guard action.navigationType == .linkActivated else { return .cancel }
        let page = PreviewResources.page
        if destination.scheme == page.scheme, destination.host == page.host,
           destination.path == page.path, destination.fragment != nil {
            return .allow
        }
        if let local = resources.documentResource(destination) {
            openDocument(local)
        } else if ["http", "https", "mailto"].contains(destination.scheme?.lowercased() ?? "") {
            NSWorkspace.shared.open(destination)
        }
        return .cancel
    }
}
