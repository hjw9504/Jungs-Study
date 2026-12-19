import {useMemo, useRef, useState} from "react";
import Sequence from "./Sequence";
import {stages} from "./data/curriculum";
import {lessons} from "./library";

export function CoursePicker({course, select, done}) {
  const stage = stages.find(item => item.name === course);
  const ids = stage?.ids || lessons
    .filter(item => course === "all" || item.examples.length)
    .map(item => item.id);
  return (
    <section className="course-picker" aria-label="학습 순서">
      <div className="line">
        <select aria-label="학습 과정" value={course} onChange={e => select(e.target.value)}>
          <option value="all">전체 과정 · 핵심부터 심화까지</option>
          {stages.map(item => (
            <option key={item.name} value={item.name}>{item.name} · {item.years}</option>
          ))}
          <option value="labs">인증·보안 시퀀스와 코드</option>
        </select>
        <small>{ids.filter(id => done.includes(id)).length} / {ids.length} 완료</small>
      </div>
      {stage && (
        <details>
          <summary>{stage.goal}</summary>
          <p>{stage.task}</p>
        </details>
      )}
      {course === "labs" && <p>각 글의 개념 설명 뒤에 요청 순서와 예시 코드, 검증할 조건이 나옵니다.</p>}
    </section>
  );
}

const levels = ["basic", "mid", "adv"];
const labels = ["기초", "실무", "심화"];

// Only the bundled guide contains HTML. Keep inline markup, code and diagrams intact.
function prepareLesson(lesson) {
  const template = document.createElement("template");
  template.innerHTML = lesson.html || "";
  const body = template.content;
  for (const paragraph of body.querySelectorAll(".stage-box > p:not(.note)")) {
    if (paragraph.childElementCount) continue;
    paragraph.replaceWith(points(paragraph.textContent));
  }
  const sections = Array.from(body.querySelectorAll(".stage-box"), section => {
    section.remove();
    return section.innerHTML;
  });
  for (const card of body.querySelectorAll(".cheat-card")) {
    const summary = document.createElement("summary");
    summary.append(card.querySelector(".cheat-top"));
    const details = document.createElement("details");
    details.className = "cheat-card";
    details.append(summary, ...card.childNodes);
    card.replaceWith(details);
  }
  const question = body.querySelector(".qna-box");
  if (question) {
    const [prompt, ...answer] = question.innerHTML.split(" → ");
    if (answer.length) {
      const check = document.createElement("details");
      check.className = "self-check";
      check.innerHTML = `<summary><strong>${prompt}</strong></summary><p>→ ${answer.join(" → ")}</p>`;
      question.replaceWith(check);
    }
  }
  return {
    sections: lesson.sections?.map(text => points(text).outerHTML) || sections,
    rest: template.innerHTML,
  };
}

function points(text) {
  const list = document.createElement("ul");
  for (const sentence of text.trim().split(/(?<=다\.)\s+/)) {
    const item = document.createElement("li");
    item.textContent = sentence;
    list.append(item);
  }
  return list;
}

export function LessonBody({lesson}) {
  const {sections, rest} = useMemo(() => prepareLesson(lesson), [lesson]);
  const container = useRef(null);
  const [expanded, setExpanded] = useState(false);

  function toggleAll() {
    for (const item of container.current.querySelectorAll("details")) {
      item.open = !expanded;
    }
    setExpanded(!expanded);
  }

  function syncToggle() {
    setExpanded(!container.current.querySelector("details:not([open])"));
  }

  return (
    <div className="lesson-outline" ref={container} onToggleCapture={syncToggle}>
      <div className="line outline-heading">
        <h2>{lesson.highlights ? "세 줄 요약" : "주제별 비교"}</h2>
        <button onClick={toggleAll}>{expanded ? "전체 접기" : "전체 펼치기"}</button>
      </div>
      {sections.map((html, i) => (
        <details className={"stage-box stage-" + levels[i]} key={levels[i]}>
          <summary><span>{labels[i]}</span><strong>{lesson.highlights[i]}</strong></summary>
          <div className="stage-content" dangerouslySetInnerHTML={{__html: html}} />
        </details>
      ))}
      {lesson.tags?.length > 0 && <p className="lesson-tags">{lesson.tags.join(" · ")}</p>}
      {rest && <div dangerouslySetInnerHTML={{__html: rest}} />}
      {lesson.examples?.map(lab => (
        <details className="security-lab" key={lab.name}>
          <summary><span>실습</span><strong>{lab.name}</strong></summary>
          <Sequence lab={lab} />
          <ol className="sequence" aria-label="요청과 응답 시퀀스">
            {lab.flow.map(([from, to, message], i) => (
              <li key={i}>
                <strong>{from} → {to}</strong>
                <p>{message}</p>
              </li>
            ))}
          </ol>
          {lab.request && <CodeBlock title="HTTP 요청 예시 · 줄바꿈과 중괄호는 설명용" code={lab.request} />}
          {lab.browser && <CodeBlock title="브라우저 · SimpleWebAuthn" code={lab.browser} />}
          <CodeBlock title={lab.lang} code={lab.code} />
          <div className="qna-box"><strong>확인할 점</strong><p>{lab.check}</p></div>
          <p className="ref-line">참고 문서 · {lab.refs.map(([name, url]) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">{name}</a>
          ))}</p>
        </details>
      ))}
      {lesson.sample && (
        <section className="case-study">
          <h2>실전 연습 · 가상 사례</h2>
          <pre tabIndex={0}>{lesson.sample}</pre>
          <p>{lesson.question}</p>
        </section>
      )}
      {lesson.question && (
        <details className="self-check">
          <summary>{lesson.sample ? "답변 예시와 판단 근거" : lesson.question}</summary>
          <p>{lesson.answer}</p>
        </details>
      )}
      {lesson.ref && (
        <p className="ref-line">
          더 읽기 · <a href={lesson.ref[1]} target="_blank" rel="noreferrer">{lesson.ref[0]}</a>
        </p>
      )}
    </div>
  );
}

function CodeBlock({title, code}) {
  return (
    <figure>
      <figcaption>{title}</figcaption>
      <pre tabIndex={0} aria-label={title}><code>{code}</code></pre>
    </figure>
  );
}
