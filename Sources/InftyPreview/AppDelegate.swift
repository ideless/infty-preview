import AppKit
import SwiftUI
import UniformTypeIdentifiers

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuItemValidation {
    static let name = "Infty Preview"
    private static let extensions = ["md", "markdown", "mdown", "mkd", "json"]
    private var previews: [URL: PreviewWindowController] = [:]
    private var welcome: NSWindowController?
    private var settings: NSWindowController?

    func applicationWillFinishLaunching(_ notification: Notification) {
        RenderSettings.registerDefaults()
        makeMenus()
        NotificationCenter.default.addObserver(
            self, selector: #selector(settingsChanged),
            name: UserDefaults.didChangeNotification, object: UserDefaults.standard
        )
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        if previews.isEmpty { showWelcome() }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        if !hasVisibleWindows { showWelcome() }
        return true
    }

    func application(_ application: NSApplication, openFiles filenames: [String]) {
        var openedAll = true
        for path in filenames {
            if !openDocument(URL(fileURLWithPath: path)) { openedAll = false }
        }
        application.reply(toOpenOrPrint: openedAll ? .success : .failure)
    }

    private func showWelcome() {
        if welcome == nil {
            let view = WelcomeView(open: { [weak self] in self?.chooseFile() })
            welcome = utilityWindow(title: Self.name, size: NSSize(width: 390, height: 250), view: view)
        }
        welcome?.showWindow(nil)
    }

    @objc private func chooseFile() {
        let panel = NSOpenPanel()
        panel.title = "Open Preview"
        panel.prompt = "Open"
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = true
        panel.allowedContentTypes = Self.extensions.compactMap { UTType(filenameExtension: $0) }
        panel.begin { [weak self] response in
            guard response == .OK, let self else { return }
            for url in panel.urls { _ = self.openDocument(url) }
        }
    }

    private func openDocument(_ url: URL) -> Bool {
        guard url.isFileURL, Self.extensions.contains(url.pathExtension.lowercased()) else { return false }
        let file = url.standardizedFileURL
        if let preview = previews[file] {
            preview.showWindow(nil)
        } else {
            let preview = PreviewWindowController(url: file, onClose: { [weak self] in
                self?.previews.removeValue(forKey: file)
            }, openDocument: { [weak self] in
                _ = self?.openDocument($0)
            })
            previews[file] = preview
            preview.showWindow(nil)
        }
        welcome?.close()
        return true
    }

    @objc private func showSettings() {
        if settings == nil {
            settings = utilityWindow(
                title: "Settings", size: NSSize(width: 460, height: 270), view: SettingsView()
            )
        }
        settings?.showWindow(nil)
    }

    @objc private func settingsChanged(_ notification: Notification) {
        for preview in previews.values { preview.renderIfNeeded() }
    }

    @objc private func reloadPreview() {
        currentPreview?.reload(force: true)
    }

    @objc private func findInPreview() {
        currentPreview?.showFind()
    }

    private var currentPreview: PreviewWindowController? {
        NSApp.keyWindow?.windowController as? PreviewWindowController
    }

    func validateMenuItem(_ menuItem: NSMenuItem) -> Bool {
        switch menuItem.action {
        case #selector(reloadPreview): return currentPreview != nil
        case #selector(findInPreview): return currentPreview?.canFind == true
        default: return true
        }
    }

    private func utilityWindow<Content: View>(title: String, size: NSSize, view: Content) -> NSWindowController {
        let window = NSWindow(
            contentRect: NSRect(origin: .zero, size: size),
            styleMask: [.titled, .closable], backing: .buffered, defer: false
        )
        window.title = title
        window.isReleasedWhenClosed = false
        window.contentView = NSHostingView(rootView: view)
        window.center()
        return NSWindowController(window: window)
    }

    private func makeMenus() {
        let bar = NSMenu()
        NSApp.mainMenu = bar

        let appMenu = addMenu(Self.name, to: bar)
        appMenu.addItem(withTitle: "About \(Self.name)", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Settings…", action: #selector(showSettings), keyEquivalent: ",").target = self
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit \(Self.name)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let fileMenu = addMenu("File", to: bar)
        fileMenu.addItem(withTitle: "Open…", action: #selector(chooseFile), keyEquivalent: "o").target = self
        fileMenu.addItem(withTitle: "Reload Preview", action: #selector(reloadPreview), keyEquivalent: "r").target = self
        fileMenu.addItem(.separator())
        fileMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")

        let editMenu = addMenu("Edit", to: bar)
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "Find…", action: #selector(findInPreview), keyEquivalent: "f").target = self

        let windowMenu = addMenu("Window", to: bar)
        windowMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        NSApp.windowsMenu = windowMenu
    }

    private func addMenu(_ title: String, to bar: NSMenu) -> NSMenu {
        let menu = NSMenu(title: title)
        let item = NSMenuItem()
        item.submenu = menu
        bar.addItem(item)
        return menu
    }
}

private struct WelcomeView: View {
    let open: () -> Void

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: "doc.text")
                .font(.system(size: 34, weight: .light))
                .foregroundStyle(.tint)
                .accessibilityHidden(true)
            Text(AppDelegate.name).font(.title2.weight(.semibold))
            Text("Open a Markdown or JSON file to preview it.")
                .foregroundStyle(.secondary)
            Button("Open File…", action: open)
                .keyboardShortcut(.defaultAction)
                .padding(.top, 9)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
