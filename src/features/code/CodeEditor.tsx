import {useEffect, useLayoutEffect, useRef, useState} from "react";

import type {EditorCallbacks, Language} from "./types";
import type {createEditor} from "./monaco";

export default function CodeEditor({language, source, onChange, onRun}: EditorCallbacks & {language: Language}) {
  const container = useRef<HTMLDivElement>(null);
  const editor = useRef<ReturnType<typeof createEditor> | null>(null);
  const callbacks = useRef<EditorCallbacks>({source, onChange, onRun});
  const [status, setStatus] = useState("loading");
  const [attempt, retry] = useState(0);

  useLayoutEffect(() => {
    callbacks.current = {source, onChange, onRun};
    editor.current?.update(source);
  }, [source, onChange, onRun]);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    import("./monaco").then(({createEditor}) => {
      if (!active || !container.current) return;
      editor.current = createEditor(container.current, language, callbacks);
      setStatus("ready");
    }).catch(() => {
      if (active) setStatus("failed");
    });
    return () => {
      active = false;
      editor.current?.dispose();
      editor.current = null;
    };
  }, [language, attempt]);

  return <>
    {status !== "ready" && <div className="code-editor-status" role="status">
      {status === "loading" ? "편집기를 불러오는 중…" :
        <>편집기를 불러오지 못했습니다. <button onClick={() => retry(attempt + 1)}>다시 시도</button></>}
    </div>}
    <div className="code-editor" ref={container} />
  </>;
}
