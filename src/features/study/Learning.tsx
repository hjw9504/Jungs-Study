import {useEffect, useMemo, useRef, useState} from "react";
import type {StudyItem} from "./types";
import DOMPurify from "dompurify";
import Sequence from "./Sequence";
import {stages} from "./data/curriculum";

export function CoursePicker({course, select, done, pool, random, read}: {
  course: string; select: (value: string) => void; done: string[];
  pool: StudyItem[]; random: () => void; read: (item: StudyItem) => void;
}) {
  const pending = pool.find(item => !done.includes(item.id));
  const stage = stages.find(item => item.name === course);
  return (
    <section className="course-picker" aria-label="학습 순서">
      <div className="line">
        <select aria-label="학습 과정" value={course} onChange={e => select(e.target.value)}>
          <option value="all">전체 과정 · 파트별 정주행</option>
          {stages.map(item => (
            <option key={item.name} value={item.name}>{item.name} · {item.years}</option>
          ))}
          <option value="mock">연차별 모의 면접</option>
          <option value="weak">애매함 · 모름 다시 보기</option>
          <option value="due">복습일이 된 글</option>
          <option value="labs">인증·보안 시퀀스와 코드</option>
        </select>
        <small>{pool.filter(item => done.includes(item.id)).length} / {pool.length} 완료</small>
        {pool.length > 0 && <button className="link" onClick={random}>랜덤 면접 질문</button>}
      </div>
      {pending && pool.some(item => done.includes(item.id)) && (
        <button className="link" onClick={() => read(pending)}>첫 미완료 글 · {pending.title} →</button>
      )}
      {course === "all" && <p>처음이라면 ‘입문’을 선택하세요. 정주행할 때는 기초와 예제부터 읽고, 두 번째 읽을 때 실무와 심화를 펼쳐 보세요.</p>}
      {course === "weak" && <p>글 아래에서 애매함이나 모름을 선택한 주제를 모았습니다.</p>}
      {course === "due" && <p>이해도에 따라 1일, 3일, 7일 뒤 복습할 글이 여기에 표시됩니다.</p>}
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

// Legacy articles contain HTML. Only allow their formatting and links.
function prepareLesson(lesson: StudyItem) {
  const template = document.createElement("template");
  template.innerHTML = DOMPurify.sanitize(lesson.html || "", {
    ALLOWED_TAGS: ["div", "ul", "li", "strong", "br", "em", "span", "code", "p", "pre", "small", "a"],
    ALLOWED_ATTR: ["class", "href"],
    ALLOW_DATA_ATTR: false,
  });
  const body = template.content;
  for (const link of body.querySelectorAll("a")) {
    if (!/^https:\/\//i.test(link.getAttribute("href") || "")) link.removeAttribute("href");
    link.target = "_blank";
    link.rel = "noreferrer";
  }
  for (const paragraph of body.querySelectorAll(".stage-box > p:not(.note)")) {
    if (paragraph.childElementCount) continue;
    paragraph.replaceWith(points(paragraph.textContent ?? ""));
  }
  const sections = Array.from(body.querySelectorAll(".stage-box"), section => {
    section.remove();
    return section.innerHTML;
  });
  for (const card of body.querySelectorAll(".cheat-card")) {
    const summary = document.createElement("summary");
    const heading = card.querySelector(".cheat-top");
    if (!heading) continue;
    summary.append(heading);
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
    prompt: lesson.question || body.querySelector(".self-check summary")?.textContent,
    solution: lesson.answer || body.querySelector(".self-check p")?.textContent,
  };
}

function points(text: string) {
  const list = document.createElement("ul");
  for (const sentence of text.trim().split(/(?<=다\.)\s+/)) {
    const item = document.createElement("li");
    item.textContent = sentence;
    list.append(item);
  }
  return list;
}

export function LessonBody({lesson, quiz = false}: {lesson: StudyItem; quiz?: boolean}) {
  const {sections, rest, prompt, solution} = useMemo(() => prepareLesson(lesson), [lesson]);
  const container = useRef<HTMLDivElement>(null);
  const [reveal, setReveal] = useState(false);
  const [expanded, setExpanded] = useState(false);

  function toggleAll() {
    if (!container.current) return;
    for (const item of container.current.querySelectorAll("details")) {
      item.open = !expanded;
    }
    setExpanded(!expanded);
  }

  useEffect(() => {
    const outline = container.current;
    if (!outline) return;
    const syncToggle = () => setExpanded(!outline.querySelector("details:not([open])"));
    outline.addEventListener("toggle", syncToggle, true);
    return () => outline.removeEventListener("toggle", syncToggle, true);
  }, [quiz, reveal]);

  if (quiz && !reveal) {
    return (
      <section className="case-study">
        <h2>먼저 30초 동안 답해 보세요</h2>
        {lesson.sample && <pre tabIndex={0}>{lesson.sample}</pre>}
        <p>{prompt}</p>
        <details className="self-check">
          <summary>답변 확인</summary>
          <p>{solution}</p>
        </details>
        <button className="link" onClick={() => setReveal(true)}>개념과 실습 보기</button>
      </section>
    );
  }
  return (
    <div className="lesson-outline" ref={container}>
      <div className="line outline-heading">
        <h2>{lesson.highlights ? "세 줄 요약" : "주제별 비교"}</h2>
        <button onClick={toggleAll}>{expanded ? "전체 접기" : "전체 펼치기"}</button>
      </div>
      {sections.map((html, i) => (
        <details className={"stage-box stage-" + levels[i]} key={levels[i]}>
          <summary><span>{labels[i]}</span><strong>{lesson.highlights?.[i]}</strong></summary>
          <div className="stage-content" dangerouslySetInnerHTML={{__html: html}} />
        </details>
      ))}
      {lesson.walkthrough && (
        <section className="walkthrough">
          <h3>{lesson.walkthrough.scene}</h3>
          <p>{lesson.walkthrough.why}</p>
          <details>
            <summary><span>확인 문제</span>{lesson.walkthrough.question}</summary>
            <p>{lesson.walkthrough.answer}</p>
          </details>
        </section>
      )}
      {!!lesson.tags?.length && <p className="lesson-tags">{lesson.tags.join(" · ")}</p>}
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
          <h2>예제로 연습하기</h2>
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

function CodeBlock({title, code}: {title: string; code: string}) {
  return (
    <figure>
      <figcaption>{title}</figcaption>
      <pre tabIndex={0} aria-label={title}><code>{code}</code></pre>
    </figure>
  );
}
