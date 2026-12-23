import AppKit
import Testing
@testable import InftyPreview

@MainActor
@Test func automaticScaleUsesTheTextFont() {
    for size in [8, 16, 24, 72] {
        let height = NSFont.systemFont(ofSize: CGFloat(size)).xHeight
        let expected = Int((100 * height / (0.431 * CGFloat(size))).rounded())
        let system = MarkdownFonts.automaticMathScale(for: "", size: size)
        #expect(system == min(125, max(95, expected)))
        #expect(MarkdownFonts.automaticMathScale(for: "Missing font", size: size) == system)
        #expect(MarkdownFonts.automaticMathScale(for: MarkdownFonts.matchMath, size: size) == 100)
    }
}

@MainActor
@Test func customScaleFollowsTheTextFontAcrossResizingAndReset() throws {
    let suite = "MarkdownFontsTests.\(UUID().uuidString)"
    let defaults = try #require(UserDefaults(suiteName: suite))
    defer { defaults.removePersistentDomain(forName: suite) }
    let systemKey = MarkdownFonts.mathScaleKey(for: "")
    let matchKey = MarkdownFonts.mathScaleKey(for: MarkdownFonts.matchMath)

    defaults.set(140, forKey: systemKey)
    #expect(MarkdownFonts(defaults: defaults).mathScale == 140)
    defaults.set(MarkdownFonts.matchMath, forKey: MarkdownFonts.textKey)
    #expect(MarkdownFonts(defaults: defaults).mathScale == 100)
    defaults.set(110, forKey: matchKey)
    defaults.set(24, forKey: MarkdownFonts.sizeKey)
    defaults.set("Menlo", forKey: MarkdownFonts.codeKey)
    #expect(MarkdownFonts(defaults: defaults).mathScale == 110)
    defaults.set(0, forKey: matchKey)
    #expect(MarkdownFonts(defaults: defaults).mathScale == 100)
    defaults.set("", forKey: MarkdownFonts.textKey)
    #expect(MarkdownFonts(defaults: defaults).mathScale == 140)
}
