import SwiftUI

enum RenderSettings: String, CaseIterable {
    case hardBreaks, showHTMLComments, inlineDollar, displayDollar, inlineBracket, displayBracket

    var defaultValue: Bool { self != .hardBreaks }

    static func registerDefaults() {
        UserDefaults.standard.register(defaults: Dictionary(uniqueKeysWithValues: allCases.map {
            ($0.rawValue, $0.defaultValue)
        }))
    }

    static var current: [String: Bool] {
        Dictionary(uniqueKeysWithValues: allCases.map {
            ($0.rawValue, UserDefaults.standard.bool(forKey: $0.rawValue))
        })
    }
}

struct SettingsView: View {
    @AppStorage(RenderSettings.hardBreaks.rawValue) private var hardBreaks = RenderSettings.hardBreaks.defaultValue
    @AppStorage(RenderSettings.showHTMLComments.rawValue) private var showHTMLComments = RenderSettings.showHTMLComments.defaultValue
    @AppStorage(RenderSettings.inlineDollar.rawValue) private var inlineDollar = RenderSettings.inlineDollar.defaultValue
    @AppStorage(RenderSettings.displayDollar.rawValue) private var displayDollar = RenderSettings.displayDollar.defaultValue
    @AppStorage(RenderSettings.inlineBracket.rawValue) private var inlineBracket = RenderSettings.inlineBracket.defaultValue
    @AppStorage(RenderSettings.displayBracket.rawValue) private var displayBracket = RenderSettings.displayBracket.defaultValue

    var body: some View {
        Form {
            Section("KaTeX delimiters") {
                VStack(alignment: .leading, spacing: 7) {
                    Toggle("Inline: $…$", isOn: $inlineDollar)
                    Toggle("Display: $$…$$", isOn: $displayDollar)
                    Toggle(#"Inline: \(…\)"#, isOn: $inlineBracket)
                    Toggle(#"Display: \[…\]"#, isOn: $displayBracket)
                }
                .toggleStyle(.checkbox)
                .padding(.vertical, 5)
            }

            Section {
                Picker("Line breaks", selection: $hardBreaks) {
                    Text("Standard Markdown").tag(false)
                    Text("Preserve single newlines").tag(true)
                }
            } footer: {
                Text(hardBreaks
                     ? "Every newline within a paragraph starts a new line."
                     : "Single newlines within a paragraph are treated like spaces.")
            }

            Section {
                Toggle("Show HTML comments", isOn: $showHTMLComments)
            }
        }
        .formStyle(.grouped)
    }
}
