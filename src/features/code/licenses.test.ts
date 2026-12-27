import {readFileSync} from "fs";
import {join} from "path";

test("the playground ships MIT notices for its runtime dependency tree", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
  const notices = read("public/code-licenses.txt");
  const pending = new Set(["@lezer/java", "quickjs-emscripten-core", "@jitl/quickjs-singlefile-browser-release-sync"]);
  for (const name of pending) {
    const directory = "node_modules/" + name;
    const pkg = JSON.parse(read(directory + "/package.json"));
    expect(pkg.license).toBe("MIT");
    expect(notices).toContain(name + "\n");
    expect(notices).toContain(read(directory + "/LICENSE").trim());
    for (const dependency of Object.keys(pkg.dependencies || {})) pending.add(dependency);
  }
});

test("Monaco editor notices match the installed editor and its dependencies", () => {
  const generate = require("../../../scripts/monaco-notices.cjs");
  expect(readFileSync(join(process.cwd(), "public/monaco-notices.txt"), "utf8")).toBe(generate());
});
