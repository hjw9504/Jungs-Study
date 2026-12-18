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

const headings = ["핵심 · 개념 복습", "실무 · 적용 방법", "심화 · 설계와 판단"];
const levels = ["basic", "mid", "adv"];

export function LessonBody({lesson}) {
  return (
    <>
      {lesson.html && <div dangerouslySetInnerHTML={{__html: lesson.html}} />}
      {lesson.sections?.map((paragraph, i) => (
        <section className={"stage-box stage-" + levels[i]} key={headings[i]}>
          <h2 className="stage-badge">{headings[i]}</h2>
          <p>{paragraph}</p>
        </section>
      ))}
      {lesson.examples?.map(lab => (
        <section className="security-lab" key={lab.name}>
          <h2>{lab.name}</h2>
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
        </section>
      ))}
      {lesson.question && (
        <details className="self-check">
          <summary>{lesson.question}</summary>
          <p>{lesson.answer}</p>
        </details>
      )}
    </>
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
