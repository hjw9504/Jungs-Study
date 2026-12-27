import {useEffect, useRef, useState} from "react";
import {PlayIcon, StopIcon} from "@heroicons/react/24/outline";
import {RUN_LIMIT, useRunQuota} from "./useRunQuota";
import {starters} from "./starters";
import CodeEditor from "./CodeEditor";
import {createRunner} from "./workerFactory";
import "../../styles/code.css";

import type {CodeSession, Draft, Language, RunRequest, RunResult} from "./types";

interface WorkspaceProps {
  language: Language;
  memberId: string;
  draft: Draft;
  select: (language: Language) => void;
  edit: (draft: Draft) => void;
}

function Workspace({language, select, draft, edit, memberId}: WorkspaceProps) {
  const {remaining, requestRun} = useRunQuota(memberId);
  const {source, memo} = draft;
  const [result, setResult] = useState<Partial<RunResult> & {running?: boolean}>({});
  const [copy, setCopy] = useState("복사");
  const task = useRef<(() => void) | null>(null);
  useEffect(() => () => task.current?.(), []);

  function finish(next: Partial<RunResult>) {
    task.current?.();
    task.current = null;
    setResult(next);
  }

  async function run() {
    if (task.current || !source.trim() || !remaining) return;
    if (source.length > 20000) return finish({error: "코드는 20,000자까지 실행할 수 있습니다."});
    const controller = new AbortController();
    let worker: Worker, timer: number;
    task.current = () => {
      controller.abort();
      clearTimeout(timer);
      worker?.terminate();
    };
    setResult({running: true});
    try {
      const started = await requestRun(controller.signal, () => {
        worker = createRunner();
        timer = window.setTimeout(() => finish({error: "실행 시간이 초과되었습니다."}), 5000);
        worker.onmessage = (event: MessageEvent<RunResult>) => finish(event.data);
        worker.onerror = () => finish({error: "실행기를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."});
        const request: RunRequest = {source, language};
        worker.postMessage(request);
      });
      if (!controller.signal.aborted && !started) finish({});
    } catch {
      if (!controller.signal.aborted) finish({error: "실행할 수 없습니다. 브라우저 저장소와 실행기 설정을 확인하세요."});
    }
  }

  function update(next: string) {
    finish({});
    edit({...draft, source: next});
    setCopy("복사");
  }

  return (
    <div className="code-columns">
      <section className="code-frame" aria-label="코드 편집기">
        <div className="code-tools">
          <select aria-label="언어 선택" value={language} onChange={event => select(event.target.value as Language)}>
            <option>Java</option>
            <option>JavaScript</option>
          </select>
          <span className="code-quota" role="status">
            {remaining == null ? "실행 횟수 확인 불가" : remaining === 0
              ? "실행 한도 소진 · 0회 남음" : "남은 실행 " + remaining + " / " + RUN_LIMIT + "회"}
          </span>
          <button onClick={async () => {
            try { await navigator.clipboard.writeText(source); setCopy("복사 완료"); }
            catch { setCopy("직접 복사해 주세요"); }
          }}>{copy}</button>
          {result.running ?
            <button className="execute" onClick={() => finish({output: "중지했습니다."})}><StopIcon />중지</button> :
            <button className="execute" disabled={!source.trim() || !remaining} onClick={run} title="Ctrl / ⌘ + Enter"><PlayIcon />실행</button>}
        </div>
        <CodeEditor language={language} source={source} onChange={update} onRun={run} />
        {(result.running || result.error || result.output != null) && (
          <div className="code-output">
            <strong>실행 결과</strong>
            <pre aria-live="polite" className={result.error ? "failed" : ""}>
              {result.running ? "실행 중…" : result.error || result.output || "(출력 없음)"}
            </pre>
          </div>
        )}
      </section>
      <label className="code-memo">
        <span>메모</span>
        <textarea value={memo} placeholder="메모를 입력하세요" onChange={event => edit({...draft, memo: event.target.value})} />
      </label>
    </div>
  );
}

// Keep drafts in the signed-in dashboard only, outside persistent member data.
export default function CodeNotes({session, memberId}: {session: React.MutableRefObject<CodeSession | null>; memberId: string}) {
  const [state, setState] = useState<CodeSession>(() => session.current || {language: "Java"});
  const {language} = state;
  function change(patch: Partial<CodeSession>) {
    session.current = {...state, ...patch};
    setState(session.current);
  }
  return (
    <main className="code-notes">
      <h1>코드 노트</h1>
      <Workspace key={language} memberId={memberId} language={language} select={next => change({language: next})}
        draft={state[language] || {source: starters[language].source, memo: ""}} edit={draft => change({[language]: draft})} />
      <div className="code-credits">
        <small>코드와 메모는 새로고침하거나 로그아웃하면 사라집니다.</small>
        <details>
          <summary>오픈소스 라이선스</summary>
          <a href="/monaco-notices.txt" target="_blank" rel="noopener noreferrer">Monaco Editor 및 제3자 고지</a>
          <a href="/code-licenses.txt" target="_blank" rel="noopener noreferrer">QuickJS 및 Lezer</a>
        </details>
      </div>
    </main>
  );
}
