function Text({value}) {
  if (value == null || value === "") return null;
  if (Array.isArray(value)) return value.map((part, index) => <Text key={index} value={part} />);
  if (typeof value === "object") {
    if (value.type === "code" || value.code) return <pre>{String(value.code ?? value.text ?? "")}</pre>;
    if (value.text != null) return <Text value={value.text} />;
    return <pre>{JSON.stringify(value, null, 2)}</pre>;
  }
  return <p className="plain">{String(value)}</p>;
}

// Network content is rendered as text, never passed to the bundled HTML reader.
export function ServerBody({content}) {
  if (!content || typeof content !== "object" || Array.isArray(content)) return <Text value={content} />;
  const sections = [
    ["기초", content.basic ?? content.sections?.[0]],
    ["실무", content.intermediate ?? content.sections?.[1]],
    ["심화", content.advanced ?? content.sections?.[2]],
    ["예시", content.example ?? content.examples],
    ["코드", content.code ?? content.sample],
  ].filter(([, value]) => value && (!Array.isArray(value) || value.length));
  const body = content.blocks ?? content.definition ?? content.body ?? content.text;
  if (!sections.length && !body && !content.question) return <Text value={content} />;
  return (
    <div className="server-body">
      <Text value={body} />
      {sections.map(([name, value]) => (
        <section key={name}>
          <h2>{name}</h2>
          {name === "코드" && typeof value === "string" ? <pre>{value}</pre> : <Text value={value} />}
        </section>
      ))}
      {typeof content.question === "string" && (
        <details className="self-check">
          <summary>{content.question}</summary>
          <Text value={content.answer} />
        </details>
      )}
    </div>
  );
}

export function PageStatus({pages, fallback}) {
  if (pages.loading) return <small role="status">학습 글을 불러오는 중…</small>;
  if (!pages.error) return null;
  return (
    <p role="alert" className="study-error">
      {pages.error} {fallback && "기본 학습 자료를 표시합니다."}
      <button className="link" onClick={pages.retry}>다시 시도</button>
    </p>
  );
}
