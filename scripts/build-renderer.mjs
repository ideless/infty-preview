import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const vendor = join(root, "Sources/InftyPreview/Preview/vendor");
const katex = join(root, "node_modules/katex/dist");

await mkdir(join(vendor, "fonts"), { recursive: true });
const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: ["renderer/preview.mjs"],
  outfile: join(vendor, "preview.js"),
  bundle: true,
  minify: true,
  target: "safari16",
  metafile: true,
});

const css = await readFile(join(katex, "katex.min.css"), "utf8");
// WebKit on all supported macOS versions can use the smaller WOFF2 fonts.
await writeFile(join(vendor, "katex.min.css"), css.replace(/,url\(fonts\/[^)]+\.(?:woff|ttf)\) format\("[^"]+"\)/g, ""));
for (const font of await readdir(join(katex, "fonts"))) {
  if (font.endsWith(".woff2")) {
    await copyFile(join(katex, "fonts", font), join(vendor, "fonts", font));
  }
}

const packages = new Set();
for (const input of Object.keys(metafile.inputs)) {
  let directory = dirname(input);
  while (directory.startsWith("node_modules/")) {
    const files = await readdir(join(root, directory));
    if (files.includes("package.json")) {
      packages.add(directory);
      break;
    }
    directory = dirname(directory);
  }
}

const notices = [];
for (const directory of [...packages].sort()) {
  const path = join(root, directory);
  const { name, version } = JSON.parse(await readFile(join(path, "package.json"), "utf8"));
  const licenses = (await readdir(path)).filter((file) => /^licen[cs]e\b/i.test(file));
  if (!licenses.length) throw new Error(`Missing license for ${name}`);
  const text = await Promise.all(licenses.map((file) => readFile(join(path, file), "utf8")));
  notices.push(`${name} ${version}\n\n${text.join("\n")}`);
}
await writeFile(join(vendor, "THIRD-PARTY-NOTICES.txt"), notices.join("\n\n"));
