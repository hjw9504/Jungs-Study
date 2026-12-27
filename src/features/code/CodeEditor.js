import {useEffect, useLayoutEffect, useRef, useState} from "react";

export default function CodeEditor({language, source, onChange, onRun}) {
  const container = useRef(null);
  const editor = useRef(null);
  const callbacks = useRef(null);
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
      if (!active) return;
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
