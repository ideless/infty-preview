import AppKit

struct MarkdownFonts: Equatable {
    static let textKey = "markdownTextFont"
    static let fallbackKey = "markdownFallbackFont"
    static let codeKey = "markdownCodeFont"
    static let sizeKey = "markdownFontSize"
    static let matchMath = "KaTeX_Main"
    static let defaultSize = 16
    static let sizes = 8...72
    static let customScales = 50...200

    let text: String
    let fallback: String
    let code: String
    let size: Int
    let mathScale: Int

    static func mathScaleKey(for text: String) -> String {
        "markdownMathScale:\(text)"
    }

    static func automaticMathScale(for text: String, size: Int) -> Int {
        guard text != matchMath else { return 100 }
        let pointSize = CGFloat(size)
        let height = xHeight(for: text, size: pointSize)
        // KaTeX Main's x-height is 0.431 em (KaTeX src/fontMetrics.ts).
        let percent = 100 * height / (pointSize * 0.431)
        guard percent.isFinite, percent > 0 else { return 100 }
        return Int(min(125, max(95, percent)).rounded())
    }

    private static func xHeight(for text: String, size: CGFloat) -> CGFloat {
        // Some fonts report a different x-height from the glyph WebKit draws.
        var x: UniChar = 0x78
        var glyph = CGGlyph()
        guard !text.isEmpty,
              let font = NSFontManager.shared.font(withFamily: text, traits: [], weight: 5, size: size),
              CTFontGetGlyphsForCharacters(font, &x, &glyph, 1) else {
            return NSFont.systemFont(ofSize: size).xHeight
        }
        return CTFontGetBoundingRectsForGlyphs(font, .horizontal, &glyph, nil, 1).maxY
    }

    init(defaults: UserDefaults = .standard) {
        text = defaults.string(forKey: Self.textKey) ?? ""
        fallback = text == Self.matchMath ? defaults.string(forKey: Self.fallbackKey) ?? "" : ""
        code = defaults.string(forKey: Self.codeKey) ?? ""
        let savedSize = defaults.integer(forKey: Self.sizeKey)
        size = Self.sizes.contains(savedSize) ? savedSize : Self.defaultSize
        let savedScale = defaults.integer(forKey: Self.mathScaleKey(for: text))
        mathScale = Self.customScales.contains(savedScale)
            ? savedScale : Self.automaticMathScale(for: text, size: size)
    }
}
