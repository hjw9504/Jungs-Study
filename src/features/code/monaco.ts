import type {EditorCallbacks, Language} from "./types";
import {starters} from "./starters";
import {editor, KeyCode, KeyMod} from "monaco-editor/editor/editor.api";
import "monaco-editor/editor/browser/coreCommands";
import "monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching";
import "monaco-editor/editor/contrib/clipboard/browser/clipboard";
import "monaco-editor/editor/contrib/comment/browser/comment";
import "monaco-editor/editor/contrib/contextmenu/browser/contextmenu";
import "monaco-editor/editor/contrib/find/browser/findController";
import "monaco-editor/editor/contrib/snippet/browser/snippetController2";
import "monaco-editor/editor/contrib/suggest/browser/suggestController";
import "monaco-editor/editor/contrib/tokenization/browser/tokenization";
import "monaco-editor/editor/contrib/wordOperations/browser/wordOperations";
import "monaco-editor/languages/definitions/java/register";
import "monaco-editor/languages/definitions/javascript/register";
import "monaco-editor/features/codicon/register";

globalThis.MonacoEnvironment = {
  getWorker() {
    return new Worker(new URL("monaco-editor/editor/editor.worker.js", import.meta.url));
  },
};

export function createEditor(container: HTMLElement, language: Language, callbacks: React.MutableRefObject<EditorCallbacks>) {
  const instance = editor.create(container, {
    language: language.toLowerCase(),
    value: callbacks.current.source,
    ariaLabel: language + " 코드",
    automaticLayout: true,
    theme: "vs-dark",
    fontFamily: '"JetBrains Mono Variable", monospace',
    fontSize: 15,
    lineHeight: 24,
    lineNumbersMinChars: 3,
    padding: {top: 14, bottom: 14},
    tabSize: language === "Java" ? 4 : 2,
    detectIndentation: false,
    minimap: {enabled: false},
    scrollBeyondLastLine: false,
    links: false,
    dragAndDrop: false,
    stickyScroll: {enabled: false},
    wordWrap: "on",
  });
  const starter = starters[language];
  const model = instance.getModel();
  if (model && callbacks.current.source === starter.source) {
    instance.setPosition(model.getPositionAt(starter.cursor));
    // Loading the editor can finish after the user has started writing a memo.
    const active = document.activeElement;
    if (active === document.body || active?.matches('.code-tools select, nav a[href="/code"]')) instance.focus();
  }
  instance.addCommand(KeyMod.CtrlCmd | KeyCode.Enter, () => callbacks.current.onRun());
  const subscription = instance.onDidChangeModelContent(() => {
    const value = instance.getValue();
    if (value !== callbacks.current.source) callbacks.current.onChange(value);
  });
  return {
    update(source: string) {
      if (source !== instance.getValue()) instance.setValue(source);
    },
    dispose() {
      subscription.dispose();
      instance.dispose();
    },
  };
}
