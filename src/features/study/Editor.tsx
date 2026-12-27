import { useState } from "react";
import { Dialog } from "../../components/Dialog";

import type {StudyItem} from "./types";

export function Editor({ item, parts, categoryIds, save, close }: {
  item: StudyItem; parts: {id: string; name: string}[];
  categoryIds: Map<string, number>; save: (item: StudyItem) => Promise<void>; close: () => void;
}) {
  const [draft, set] = useState(item);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const note = item.kind === "notes";
  const canPublish = !note && !item.id && categoryIds.has(draft.part);
  const server = canPublish && draft.destination !== "local";
  function bind(key: "title" | "text" | "part") {
    return {
      value: draft[key] || "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set({ ...draft, [key]: e.target.value }),
    };
  }
  return (
    <Dialog
      title={(note ? "메모" : "학습 글") + (item.id ? " 수정" : " 작성")}
      close={busy ? null : close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !draft.title?.trim() || !draft.text?.trim()) return;
          setBusy(true);
          setError("");
          try {
            await save({
              ...draft,
              ...(!note && (server ? {destination: "server"} :
                {destination: "local", id: item.id || crypto.randomUUID(), date: Date.now()})),
              title: draft.title.trim(),
            });
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {item.sourceTitle && <small>{item.sourceTitle}</small>}
        <input
          disabled={busy}
          required
          maxLength={server ? 255 : undefined}
          aria-label="제목"
          placeholder="제목"
          {...bind("title")}
        />
        <select disabled={busy} aria-label="파트" {...bind("part")}>
          {note && <option value="">미분류</option>}
          {parts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <textarea
          disabled={busy}
          required
          aria-label="내용"
          placeholder={
            note
              ? "기억할 내용을 적어보세요."
              : "오늘 공부한 내용을 기록해 보세요."
          }
          {...bind("text")}
        />
        {canPublish && (
          <label>저장 위치
            <select disabled={busy} value={server ? "server" : "local"}
              onChange={event => set({...draft, destination: event.target.value === "server" ? "server" : "local"})}>
              <option value="server">서버</option>
              <option value="local">이 브라우저</option>
            </select>
          </label>
        )}
        {server ? (
          <label className="publish-page">
            <input type="checkbox" checked={!!draft.published} disabled={busy}
              onChange={event => set({...draft, published: event.target.checked})} />
            로그인한 회원에게 공개
          </label>
        ) : <small>{note ? (item.id && item.memoId == null
          ? "저장하면 이 브라우저의 메모를 서버로 옮깁니다."
          : "내 계정에 메모가 저장됩니다.") : "이 브라우저에 글이 저장됩니다."}</small>}
        {error && <p role="alert">{error}</p>}
        <button
          className="primary"
          disabled={busy || !draft.title?.trim() || !draft.text?.trim()}
        >
          {busy ? "저장 중…" : "저장"}
        </button>
      </form>
    </Dialog>
  );
}
