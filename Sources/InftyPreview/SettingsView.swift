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
    @AppStorage(MarkdownFonts.textKey) private var textFont = ""
    @AppStorage(MarkdownFonts.fallbackKey) private var fallbackFont = ""
    @AppStorage(MarkdownFonts.codeKey) private var codeFont = ""
    @AppStorage(MarkdownFonts.sizeKey) private var fontSize = MarkdownFonts.defaultSize
    @AppStorage(RenderSettings.hardBreaks.rawValue) private var hardBreaks = RenderSettings.hardBreaks.defaultValue
    @AppStorage(RenderSettings.showHTMLComments.rawValue) private var showHTMLComments = RenderSettings.showHTMLComments.defaultValue
    @AppStorage(RenderSettings.inlineDollar.rawValue) private var inlineDollar = RenderSettings.inlineDollar.defaultValue
    @AppStorage(RenderSettings.displayDollar.rawValue) private var displayDollar = RenderSettings.displayDollar.defaultValue
    @AppStorage(RenderSettings.inlineBracket.rawValue) private var inlineBracket = RenderSettings.inlineBracket.defaultValue
    @AppStorage(RenderSettings.displayBracket.rawValue) private var displayBracket = RenderSettings.displayBracket.defaultValue

    private let fontFamilies = NSFontManager.shared.availableFontFamilies
        .filter { $0 != MarkdownFonts.matchMath }
        .sorted { $0.localizedStandardCompare($1) == .orderedAscending }

    @ViewBuilder
    private func installedFonts(selection: String) -> some View {
        if !selection.isEmpty && selection != MarkdownFonts.matchMath && !fontFamilies.contains(selection) {
            Text("\(selection) (unavailable)").tag(selection)
        }
        ForEach(fontFamilies, id: \.self) { family in
            Text(family).tag(family)
        }
    }

    var body: some View {
        Form {
            Section("Markdown fonts") {
                Picker("Text font", selection: $textFont) {
                    Text("System Default").tag("")
                    Text("Match Math (KaTeX)").tag(MarkdownFonts.matchMath)
                    Divider()
                    installedFonts(selection: textFont)
                }
                if textFont == MarkdownFonts.matchMath {
                    Picker("Fallback font", selection: $fallbackFont) {
                        Text("Automatic").tag("")
                        Divider()
                        installedFonts(selection: fallbackFont)
                    }
                    .help("Used for characters missing from KaTeX.")
                }
                Picker("Code font", selection: $codeFont) {
                    Text("System Monospaced").tag("")
                    Divider()
                    installedFonts(selection: codeFont)
                }
                LabeledContent("Font size") {
                    FontAdjustment(name: "font size", value: $fontSize, range: MarkdownFonts.sizes, unit: " px")
                }
                MathScalePicker(textFont: textFont, size: fontSize)
                    .id(textFont)
            }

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
                LabeledContent {
                    Picker("Line breaks", selection: $hardBreaks) {
                        Text("Standard Markdown").tag(false)
                        Text("Preserve single newlines").tag(true)
                    }
                    .labelsHidden()
                } label: {
                    SettingLabel(title: "Line breaks", help: hardBreaks
                        ? "Every newline within a paragraph starts a new line."
                        : "Single newlines within a paragraph are treated like spaces.")
                }
            }

            Section {
                Toggle("Show HTML comments", isOn: $showHTMLComments)
            }
        }
        .formStyle(.grouped)
    }
}

private struct SettingLabel: View {
    let title: String
    let help: String
    // Use the property wrapper directly on Command Line Tools without the SwiftUI macro plug-in.
    private typealias HelpState = State<Bool>
    @HelpState private var showingHelp = false

    var body: some View {
        HStack(spacing: 4) {
            Text(title)
            Button {
                showingHelp.toggle()
            } label: {
                Image(systemName: "exclamationmark.circle")
                    .foregroundStyle(.secondary)
                    .frame(width: 20, height: 20)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("About \(title)")
            .help(help)
            .popover(isPresented: $showingHelp) {
                Text(help)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(width: 240, alignment: .leading)
                    .padding()
            }
        }
    }
}

private struct MathScalePicker: View {
    @AppStorage private var scale: Int
    private let automatic: Int

    init(textFont: String, size: Int) {
        _scale = AppStorage(wrappedValue: 0, MarkdownFonts.mathScaleKey(for: textFont))
        automatic = MarkdownFonts.automaticMathScale(for: textFont, size: size)
    }

    var body: some View {
        let custom = Binding(
            get: { MarkdownFonts.customScales.contains(scale) },
            set: { scale = $0 ? automatic : 0 }
        )
        LabeledContent {
            HStack(spacing: 12) {
                Picker("Math scale", selection: custom) {
                    Text("Automatic (\(automatic)%)").tag(false)
                    Text("Custom").tag(true)
                }
                .labelsHidden()
                .fixedSize()
                if custom.wrappedValue {
                    FontAdjustment(name: "math scale", value: $scale, range: MarkdownFonts.customScales, unit: "%")
                }
            }
        } label: {
            SettingLabel(title: "Math scale", help: "Automatic matches the height of lowercase letters. Custom percentages are saved per text font.")
        }
    }
}

private struct FontAdjustment: View {
    let name: String
    @Binding var value: Int
    let range: ClosedRange<Int>
    let unit: String

    var body: some View {
        if #available(macOS 14, *) {
            buttons.buttonRepeatBehavior(.enabled)
        } else {
            buttons
        }
    }

    private var buttons: some View {
        HStack(spacing: 6) {
            Button { value = max(range.lowerBound, value - 1) } label: {
                Label("Decrease \(name)", systemImage: "minus")
                    .frame(width: 16, height: 16)
            }
            .disabled(value <= range.lowerBound)

            Text("\(value)\(unit)")
                .monospacedDigit()
                .foregroundStyle(.primary)
                .frame(width: 52)

            Button { value = min(range.upperBound, value + 1) } label: {
                Label("Increase \(name)", systemImage: "plus")
                    .frame(width: 16, height: 16)
            }
            .disabled(value >= range.upperBound)
        }
        .labelStyle(.iconOnly)
        .buttonStyle(.bordered)
    }
}
