// Monaco exposes this ESM entry through package exports. CRA uses classic Node resolution.
declare module "monaco-editor/editor/editor.api" {
  export {editor, KeyCode, KeyMod} from "monaco-editor/esm/vs/editor/editor.api";
}
