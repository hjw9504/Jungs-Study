import {useState} from "react";
import {ArrowRightIcon, MagnifyingGlassIcon, LightBulbIcon} from "@heroicons/react/24/outline";
import {partPath, viewPath} from "../../app/routes";
import {lessons, parts} from "./library";
import {searchTerms} from "./Glossary";
import {dayNumber} from "./LearningHome";
import {PageLink} from "./PageLink";
import "../../styles/home.css";

const questions = lessons.filter(item => item.question && item.answer);

export default function Home({query, change, navigate, articles, recent}) {
  const [expanded, setExpanded] = useState(false);
  const today = questions[dayNumber() % questions.length];
  const searching = Boolean(query.trim());
  const terms = searching ? searchTerms(query).map(({entry}) => entry) : [];

  function link(item, label, className) {
    const term = item.lessonId != null;
    const tab = term ? "glossary" : "interview";
    const id = term ? item.pageId : item.id;
    const filter = term ? item.lesson.part : item.part;
    const open = () => navigate(tab, filter, id);
    if (!item.pageId) return <button className={className} onClick={open}>{label}</button>;
    return (
      <PageLink key={id} className={className} path={viewPath({tab, id})} open={open}>
        {label}<ArrowRightIcon aria-hidden="true" />
      </PageLink>
    );
  }

  function matches(title, tab, items) {
    if (!items.length) return null;
    return (
      <section className="home-results">
        <div className="line">
          <h2>{title} <em>{items.length}</em></h2>
          {items.length > 4 && <button onClick={() => change({tab})}>전체 보기 →</button>}
        </div>
        {items.slice(0, 4).map(item => link(item, item.title || item.name, "home-result"))}
      </section>
    );
  }

  return (
    <main className="home-page">
      <section className="home-intro">
        <div>
          <h1>오늘은 무엇을 공부할까요?</h1>
          <label className="home-search">
            <MagnifyingGlassIcon aria-hidden="true" />
            <input type="search" aria-label="통합 검색" placeholder="기술면접 질문과 개발 용어 검색"
              value={query} onChange={event => change({query: event.target.value}, {push: !query})} />
          </label>
        </div>
        <img src={process.env.PUBLIC_URL + "/pipeline.svg"} alt="" />
      </section>
      {searching ? (
        <>
          {matches("기술면접 백과", "interview", articles)}
          {matches("개발 용어", "glossary", terms)}
          {!articles.length && !terms.length && <p className="empty" role="status">검색 결과가 없습니다. 다른 키워드로 검색해 보세요.</p>}
        </>
      ) : (
        <>
          {recent && link(recent, <><strong>이어서 공부하기</strong><span>{recent.title}</span></>, "home-resume")}
          <section className="home-topics">
            <div className="line">
              <h2>분야별 학습</h2>
              <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                {expanded ? "접기" : "전체 " + parts.length + "개 보기"}
              </button>
            </div>
            <div className="home-grid">
              {parts.slice(0, expanded ? parts.length : 8).map(part => (
                <PageLink key={part.id} className={"tone" + part.color} path={partPath("interview", part.id)}
                  open={() => navigate("interview", part.id)}>
                  <part.icon aria-hidden="true" />{part.name}
                </PageLink>
              ))}
            </div>
          </section>
          <section className="home-question">
            <h2><LightBulbIcon aria-hidden="true" />오늘의 면접 질문</h2>
            <p>{today.question}</p>
            <details><summary>답변 확인하기</summary><p>{today.answer}</p></details>
            {link(today, "관련 글 읽기", "home-article")}
          </section>
        </>
      )}
    </main>
  );
}
