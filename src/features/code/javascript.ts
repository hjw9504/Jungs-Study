import {newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline} from "quickjs-emscripten-core";
import variant from "@jitl/quickjs-singlefile-browser-release-sync";

export async function runJavaScript(source: string): Promise<string> {
  const module = await newQuickJSWASMModuleFromVariant(variant);
  const vm = module.newContext();
  try {
    vm.runtime.setMemoryLimit(16 * 1024 * 1024);
    vm.runtime.setMaxStackSize(512 * 1024);
    vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + 1200));
    // Keep all user values inside QuickJS. Only read the bounded output string.
    const result = vm.evalCode(`(() => {
      let output = "";
      globalThis.console = {log(...args) {
        const line = args.map(x => typeof x === "object" ? JSON.stringify(x) : String(x)).join(" ");
        if (output.length + line.length >= 8192) throw Error("출력 제한을 초과했습니다.");
        output += line + "\\n";
      }};
      (0, eval)(${JSON.stringify(source)});
      return output;
    })()`);
    if (!("value" in result)) {
      const error = result.error;
      try { throw new Error(vm.getString(error).slice(0, 500)); }
      finally { error.dispose(); }
    }
    try { return vm.getString(result.value).replace(/\n$/, ""); }
    finally { result.value.dispose(); }
  } finally {
    vm.dispose();
  }
}
