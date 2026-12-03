#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

if [[ "$(uname -s)" != Darwin ]]; then
    echo "Building Infty Preview requires macOS." >&2
    exit 1
fi

npm ci --ignore-scripts --include=dev --include=optional
npm run build
swift build -c release
bin="$(swift build -c release --show-bin-path)"

mkdir -p dist
staging="$(mktemp -d "$root/dist/.build-app.XXXXXX")"
trap 'rm -rf "$staging"' EXIT
app="$staging/Infty Preview.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp app/Info.plist "$app/Contents/Info.plist"
cp app/AppIcon.icns "$app/Contents/Resources/"
cp "$bin/InftyPreview" "$app/Contents/MacOS/"
ditto "$bin/InftyPreview_InftyPreview.bundle" "$app/Contents/Resources/InftyPreview_InftyPreview.bundle"
codesign --force --sign - "$app"

destination="$root/dist/Infty Preview.app"
if [[ -e "$destination" ]]; then
    mv "$destination" "$staging/previous.app"
fi
mv "$app" "$destination"
echo "Built $destination"
