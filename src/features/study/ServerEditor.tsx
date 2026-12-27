import {useState} from "react";
import {Dialog} from "../../components/Dialog";

import type {PageContent, PageEdit, ServerItem} from "./studyPages";

type FieldPath = (string | number)[];
interface Field { label: string; value: string; path: FieldPath }

const labels = {
  text: "내용", body: "내용", definition: "정의", example: "예시",
  english: "영문명", short: "약어", aliases: "다른 이름",
  basic: "기초", intermediate: "실무", advanced: "심화",
  sample: "코드 예시", code: "코드", question: "질문", answer: "답변",
};

// Expose text fields without flattening the rest of the stored JSON.
function fieldsFor(content: string | PageContent): Field[] {
  if (typeof content === "string") return [{label: "내용", value: content, path: []}];
  const fields: Field[] = [];
  function add(label: string, path: FieldPath) {
    const value = path.reduce<unknown>((obj, key) => obj && typeof obj === "object" ? Reflect.get(obj, key) : undefined, content);
    if (typeof value === "string") fields.push({label, path, value});
  }
  if (Array.isArray(content.blocks)) {
    content.blocks.forEach((block, i, blocks) => {
      const label = blocks.length === 1 ? "내용" : "내용 " + (i + 1);
      if (typeof block === "string") add(label, ["blocks", i]);
      else add(label, ["blocks", i, typeof block?.code === "string" ? "code" : "text"]);
    });
  }
  for (const key of ["sections", "highlights"]) {
    const rows = content[key];
    if (Array.isArray(rows)) rows.forEach((_, i) => {
      const label = key === "sections" ? ["기초", "실무", "심화"][i] : null;
      add(label || (key === "sections" ? "단락 " : "핵심 요약 ") + (i + 1), [key, i]);
    });
  }
  for (const [key, label] of Object.entries(labels)) add(label, [key]);
  return fields;
}

function replaceField(value: unknown, path: FieldPath, next: string): unknown {
  if (!path.length) return next;
  const [key, ...rest] = path;
  if (!value || typeof value !== "object") throw Error("본문 형식을 확인해 주세요.");
  const copy = Array.isArray(value) ? value.slice() : {...value};
  Reflect.set(copy, key, replaceField(Reflect.get(value, key), rest, next));
  return copy;
}

export default function ServerEditor({item, save, close}: {item: ServerItem; save: (fields: PageEdit) => Promise<void>; close: () => void}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields] = useState(() => fieldsFor(item.content));
  const tags = item.tags.join(", ");
  const simpleTags = item.originalTags == null ||
    (Array.isArray(item.originalTags) && item.originalTags.every(tag => typeof tag === "string"));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      const title = String(form.get("title") ?? "").trim();
      if (!title) throw Error("제목을 입력해 주세요.");
      let content: unknown = item.content;
      if (fields.length) {
        fields.forEach(({path, value}, i) => {
          const next = String(form.get("field" + i) ?? "");
          if (next === value.replace(/\r\n?/g, "\n")) return;
          if (i === 0 && !next.trim()) throw Error("본문을 입력해 주세요.");
          content = replaceField(content, path, next);
        });
        if (item.content.pageType === "GLOSSARY" && typeof content === "object") content = {...content, name: title};
      } else {
        try { content = JSON.parse(String(form.get("json") ?? "")); }
        catch { throw Error("본문의 JSON 형식을 확인해 주세요."); }
        if (content == null) throw Error("본문을 입력해 주세요.");
      }
      const summary = String(form.get("summary") ?? "");
      const rawTags = String(form.get("tags") ?? "");
      setBusy(true);
      await save({
        title, content,
        summary: summary === item.summary ? item.originalSummary : summary.trim() || null,
        tags: !simpleTags || rawTags === tags ? item.originalTags :
          rawTags.split(",").map(tag => tag.trim()).filter(Boolean),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={item.content.pageType === "GLOSSARY" ? "개발 용어 수정" : "학습 글 수정"}
      close={busy ? null : close}>
      <form className="server-editor" onSubmit={submit}>
        <small>페이지 #{item.pageId} · {item.published ? "회원 공개" : "비공개"}</small>
        <label>제목<input name="title" defaultValue={item.title} required maxLength={255} disabled={busy} /></label>
        {item.content.html && <small>본문을 변경하면 서식 없이 텍스트로 표시됩니다. 원본 HTML은 보존됩니다.</small>}
        {fields.map(({label, value, path}, i) => (
          <label key={i}>{label}
            <textarea name={"field" + i} defaultValue={value} disabled={busy}
              rows={path[0] === "highlights" ? 2 : Math.min(14, Math.max(3, Math.ceil(value.length / 56)))} />
          </label>
        ))}
        {!fields.length && <label>본문 JSON
          <textarea name="json" rows={12} defaultValue={JSON.stringify(item.content, null, 2)} disabled={busy} />
        </label>}
        <label>요약<textarea name="summary" rows={3} defaultValue={item.summary} disabled={busy} /></label>
        {simpleTags && <label>태그
          <input name="tags" defaultValue={tags} placeholder="쉼표로 구분하세요" disabled={busy} />
        </label>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "저장 중…" : "저장"}</button>
      </form>
    </Dialog>
  );
}
