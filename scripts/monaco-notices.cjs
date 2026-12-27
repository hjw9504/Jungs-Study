const fs = require("node:fs");
const path = require("node:path");

function notices() {
  const parts = [
    "Monaco Editor for Jungs Tech code notes",
    "https://github.com/microsoft/monaco-editor",
    "Bundled and minified for the web with the embedded DOMPurify replaced by the version listed below.",
    "VS Code Codicons © Microsoft Corporation. Icons used without modification.",
    "https://github.com/microsoft/vscode-codicons",
    "CC BY 4.0 https://creativecommons.org/licenses/by/4.0/",
    "DOMPurify © Cure53 and other contributors, distributed under Apache-2.0.",
    "https://github.com/cure53/DOMPurify",
  ];
  const packages = {
    "monaco-editor": ["MIT", "LICENSE", "ThirdPartyNotices.txt"],
    "marked": ["MIT", "LICENSE.md"],
    "@vscode/diff": ["MIT", "LICENSE"],
    "dompurify": ["(MPL-2.0 OR Apache-2.0)", "LICENSE"],
  };
  for (const [name, [license, ...files]] of Object.entries(packages)) {
    const dir = path.join(__dirname, "../node_modules", name);
    const pkg = require(path.join(dir, "package.json"));
    if (pkg.license !== license) throw Error("Review license for " + name);
    for (const dependency of Object.keys(pkg.dependencies || {})) {
      if (!Object.hasOwn(packages, dependency)) throw Error("Review license for " + dependency);
    }
    parts.push("\n" + name + " " + pkg.version);
    for (const file of files) parts.push(fs.readFileSync(path.join(dir, file), "utf8"));
  }
  return parts.join("\n").replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "").trimEnd() + "\n";
}

if (require.main === module) fs.writeFileSync(path.join(__dirname, "../public/monaco-notices.txt"), notices());
module.exports = notices;
