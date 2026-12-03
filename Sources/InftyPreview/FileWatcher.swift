import Foundation

/// Watch the selected path, including saves that replace the original inode.
/// The sources and the callback are confined to the main queue.
final class FileWatcher {
    private let url: URL
    private let onChange: () -> Void
    private var directorySource: DispatchSourceFileSystemObject?
    private var fileSource: DispatchSourceFileSystemObject?
    private var pending: DispatchWorkItem?

    init(url: URL, onChange: @escaping () -> Void) {
        self.url = url
        self.onChange = onChange
        refresh()
    }

    deinit {
        pending?.cancel()
        fileSource?.cancel()
        directorySource?.cancel()
    }

    func refresh() {
        directorySource?.cancel()
        directorySource = watch(url.deletingLastPathComponent(), events: [.write, .delete, .rename, .revoke]) {
            [weak self] source in
            if !source.data.intersection([.delete, .rename, .revoke]).isEmpty {
                source.cancel()
                self?.directorySource = nil
            }
            self?.scheduleChange()
        }
        watchFile()
    }

    private func watchFile() {
        fileSource?.cancel()
        fileSource = watch(url, events: [.write, .extend, .attrib, .delete, .rename, .revoke]) { [weak self] _ in
            self?.scheduleChange()
        }
    }

    private func scheduleChange() {
        pending?.cancel()
        let item = DispatchWorkItem { [weak self] in
            guard let self else { return }
            if directorySource == nil { refresh() } else { watchFile() }
            onChange()
        }
        pending = item
        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(125), execute: item)
    }

    private func watch(
        _ url: URL,
        events: DispatchSource.FileSystemEvent,
        handler: @escaping (DispatchSourceFileSystemObject) -> Void
    ) -> DispatchSourceFileSystemObject? {
        let descriptor = url.withUnsafeFileSystemRepresentation { path in
            path.map { Darwin.open($0, O_EVTONLY | O_CLOEXEC) } ?? -1
        }
        guard descriptor >= 0 else { return nil }
        let source = DispatchSource.makeFileSystemObjectSource(fileDescriptor: descriptor, eventMask: events, queue: .main)
        source.setEventHandler { [weak source] in
            if let source { handler(source) }
        }
        source.setCancelHandler { Darwin.close(descriptor) }
        source.resume()
        return source
    }
}
