import type {useStudyPages} from "./studyPages";

function Text({value}: {value: unknown}) {
  if (value == null || value === "") return null;
  if (Array.isArray(value)) return <>{value.map((part, index) => <Text key={index} value={part} />)}</>;
  if (typeof value === "object") {
    const {type, code, text} = value as Record<string, unknown>;
    if (type === "code" || code) return <pre>{String(code ?? text ?? "")}</pre>;
    if (text != null) return <Text value={text} />;
    return <pre>{JSON.stringify(value, null, 2)}</pre>;
  }
  return <p className="plain">{String(value)}</p>;
}

// Network content is rendered as text, never passed to the bundled HTML reader.
export function ServerBody({content}: {content: unknown}) {
  if (!content || typeof content !== "object" || Array.isArray(content)) return <Text value={content} />;
  const fields = content as Record<string, unknown>;
  const parts = Array.isArray(fields.sections) ? fields.sections : [];
  const sections = ([
    ["기초", fields.basic ?? parts[0]],
    ["실무", fields.intermediate ?? parts[1]],
    ["심화", fields.advanced ?? parts[2]],
    ["예시", fields.example ?? fields.examples],
    ["코드", fields.code ?? fields.sample],
  ] as [string, unknown][]).filter(([, value]) => value && (!Array.isArray(value) || value.length));
  const body = fields.blocks ?? fields.definition ?? fields.body ?? fields.text;
  if (!sections.length && !body && !fields.question) return <Text value={content} />;
  return (
    <div className="server-body">
      <Text value={body} />
      {sections.map(([name, value]) => (
        <section key={name}>
          <h2>{name}</h2>
          {name === "코드" && typeof value === "string" ? <pre>{value}</pre> : <Text value={value} />}
        </section>
      ))}
      {typeof fields.question === "string" && (
        <details className="self-check">
          <summary>{fields.question}</summary>
          <Text value={fields.answer} />
        </details>
      )}
    </div>
  );
}

export function PageStatus({pages, fallback}: {pages: ReturnType<typeof useStudyPages>; fallback: boolean}) {
  if (pages.loading) return <small role="status">학습 글을 불러오는 중…</small>;
  if (!pages.error) return null;
  return (
    <p role="alert" className="study-error">
      {pages.error} {fallback && "기본 학습 자료를 표시합니다."}
      <button className="link" onClick={pages.retry}>다시 시도</button>
    </p>
  );
}
