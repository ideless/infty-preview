# Infty Preview

<img src="app/AppIcon.svg" alt="Infty Preview app icon" width="128" height="128">

Infty Preview is a read-only macOS app for Markdown and JSON. Open a file, keep writing in your editor, and the preview updates when you save. It supports KaTeX in Markdown and works offline.

## Build and run

You’ll need macOS 13 or later, Xcode or the Xcode Command Line Tools with Swift 5.9 or later, and Node.js 22 or later with npm. If you don’t have Apple’s tools, install them with `xcode-select --install`.

From the repository root:

```sh
./scripts/build-app.sh
open "dist/Infty Preview.app"
```

The script installs the locked renderer dependencies, compiles the Swift app for the current Mac’s architecture, and ad-hoc signs `dist/Infty Preview.app` for local use. You can move the app to `/Applications` after building. A network connection is needed to download dependencies for the build; the app itself does not need Node.js, Swift, or a connection.

## Use the app

- Choose **File → Open…** (⌘O) or **Open With → Infty Preview** in Finder. Supported files are UTF-8 Markdown (`.md`, `.markdown`, `.mdown`, `.mkd`) and JSON (`.json`). Each file opens in its own window.
- Choose **Edit → Find…** (⌘F) to search the open preview. Search is case-insensitive. Press Return or Shift+Return to move between matches and Esc to close the search bar. Results update when the file changes.
- Save in your editor to update the preview. This works with editors that overwrite the file or replace it when saving. If a file is removed, the window shows a read error and resumes previewing when the file reappears at the same path. Use **File → Reload Preview** (⌘R) to refresh manually if needed.
- Choose **Infty Preview → Settings…** (⌘,) to configure Markdown rendering. Changes apply to open previews and are remembered between launches.

The JSON preview shows objects and arrays as a syntax-highlighted tree. Click a disclosure arrow to expand or collapse a branch. Find searches keys and values as displayed, including in collapsed branches.

The Markdown preview supports headings, lists, tables, fenced code, and strikethrough. Find searches rendered text, including metadata and code. A phrase can span inline formatting such as bold text and links. Relative links to supported files and relative images work within the open file’s folder tree. Remote images are not fetched; web and email links open in your default apps. Raw HTML is shown as text.

Put YAML front matter between `---` lines at the very start of a file to display its fields above the Markdown body. Fields such as `title`, `date`, and `tags` are shown as metadata, with support for lists and nested fields.

### Markdown settings

Under **Markdown fonts**, choose fonts for text and code separately. These settings leave JSON previews unchanged.

- **Text font** applies to headings and body text. Choose **Match Math (KaTeX)** to use the upright font bundled with KaTeX. For characters it lacks, leave **Fallback font** on **Automatic** or choose an installed font to try first.
- **Code font** applies to inline code and code blocks. The default is **System Monospaced**.
- Use **−** and **+** beside **Font size** to change the base size for text, code, and math from 8 to 72 px. The default is 16 px. Headings scale proportionally.
- **Math scale** adjusts inline and display math relative to the base size. **Automatic** compares the height of lowercase letters in the text font and KaTeX Main, keeping the scale between 95% and 125%. **Match Math (KaTeX)** uses 100% on Automatic. Choose **Custom** to set a percentage from 50% to 200% for the current text font. Switch back to **Automatic** to clear that font’s override.

**Show HTML comments** is on by default. Inline and multiline comments such as `<!-- Review this -->` appear as muted text with a small speech bubble. The preview hides the comment markers and keeps Markdown and math inside comments literal. Turn the setting off to hide comments from the preview and Find. Code examples always show comments as written.

All four KaTeX delimiter pairs are enabled by default and can be turned on or off independently:

| Delimiters | Renders as | Example |
| --- | --- | --- |
| `$…$` | Inline math | `$E=mc^2$` |
| `$$…$$` | Display math | `$$E=mc^2$$` |
| `\(…\)` | Inline math | `\(E=mc^2\)` |
| `\[…\]` | Display math | `\[E=mc^2\]` |

Put display math on its own line. For a multiline formula, put the opening and closing delimiters on their own lines. Math delimiters inside code spans and fenced code blocks are shown literally.

**Standard Markdown**, the default line-break rule, treats an ordinary newline within a paragraph like a space. **Preserve single newlines** shows each of those newlines as a visible break. Both modes preserve paragraph boundaries and explicit hard breaks made with two trailing spaces or a trailing backslash.

## Development

`Sources/InftyPreview/` contains the Swift app, its file watcher, and the bundled preview page. AppKit manages the windows and file picker; SwiftUI provides the settings UI. `renderer/` contains the Markdown-it and KaTeX integration and the JSON tree renderer that run in WebKit. `package-lock.json` pins the JavaScript dependency tree, and the build includes the dependencies’ license notices in the app bundle.

The app icon’s editable artwork is [`app/AppIcon.svg`](app/AppIcon.svg). The app bundles the multi-resolution `app/AppIcon.icns` for Finder and the Dock.

Run the renderer tests and build the debug executable:

```sh
npm ci
npm test
npm run build
swift build
```

With Swift 6 or later, run `swift test` to check automatic math scaling and per-font preferences.

Use `./scripts/build-app.sh` to rebuild a Finder-launchable app after changes. To check hot reload, open a Markdown file in the built app, save a change from your editor, then replace the file at the same path and save another change. The preview should update each time.
