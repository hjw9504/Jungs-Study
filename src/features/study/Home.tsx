import {useEffect, useRef, useState} from "react";
import {
  ArrowRightIcon,
  MagnifyingGlassIcon,
  LightBulbIcon,
} from "@heroicons/react/24/outline";
import {viewPath} from "../../app/routes";
import {parts} from "./library";
import {searchTerms} from "./Glossary";
import {dayNumber} from "./LearningHome";
import {PageStatus} from "./ServerPage";
import {PageLink} from "./PageLink";
import "../../styles/home.css";

import type {ChangeView, Navigate, StudyItem} from "./types";
import {useVisiblePages, type useStudyPages} from "./studyPages";
import React from "react";

export default function Home({
  query,
  change,
  navigate,
  articles,
  recent,
  pages,
  posts,
}: {
  query: string;
  change: ChangeView;
  navigate: Navigate;
  articles: StudyItem[];
  recent?: StudyItem;
  pages: ReturnType<typeof useStudyPages>;
  posts: StudyItem[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [topic, setTopic] = useState("");
  const [limit, setLimit] = useState(5);
  const featured = [22, 80]
    .map((id) => posts.find((post) => post.pageId === id))
    .filter((post): post is StudyItem => post !== undefined);
  const picks = [52, 83, 43, 90, 114];
  const feed = topic
    ? posts.filter((post) => post.part === "sec-" + topic)
    : [
        ...picks
          .map((id) => posts.find((post) => post.pageId === id))
          .filter((post): post is StudyItem => post !== undefined),
        ...posts.filter(
          (post) =>
            (post.pageId == null || !picks.includes(post.pageId)) &&
            !featured.includes(post)
        ),
      ];
  const today = posts[dayNumber() % posts.length];
  const questionSection = useRef<HTMLElement>(null);
  const questionId = today?.server && !today.question && !today.walkthrough ? today.pageId : undefined;
  const {loadQuestion} = pages;
  // A summary has no answer. Fetch just this lesson when the question comes into view.
  useEffect(() => {
    const section = questionSection.current;
    if (!section || !questionId || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        void loadQuestion(questionId);
      }
    });
    observer.observe(section);
    return () => observer.disconnect();
  }, [questionId, loadQuestion, query]);
  const visible = [...featured, ...feed.slice(0, limit), ...(today ? [today] : [])];
  useVisiblePages(
    pages.loadVisible,
    query.trim() ? [] : [...visible.map((post) => post.pageId), recent?.pageId]
  );
  const searching = Boolean(query.trim());
  const terms = searching
    ? searchTerms(query, pages.knownTerms()).map(({entry}) => entry)
    : [];

  type SearchItem = StudyItem | (typeof terms)[number];
  function link(item: SearchItem, label: React.ReactNode, className: string) {
    const term = "lessonId" in item;
    const tab = term ? "glossary" : "interview";
    const id = term ? item.pageId : item.id;
    const filter = term ? item.lesson.part : item.part;
    const open = () => navigate(tab, filter, id);
    if (!item.pageId)
      return (
        <button className={className} onClick={open}>
          {label}
        </button>
      );
    return (
      <PageLink
        key={id}
        className={className}
        path={viewPath({tab, id})}
        open={open}
      >
        {label}
        <ArrowRightIcon aria-hidden="true" />
      </PageLink>
    );
  }

  function matches(title: string, tab: string, items: SearchItem[]) {
    if (!items.length) return null;
    return (
      <section className="home-results">
        <div className="line">
          <h2>
            {title} <em>{items.length}</em>
          </h2>
          {items.length > 4 && (
            <button onClick={() => change({tab})}>전체 보기 →</button>
          )}
        </div>
        {items
          .slice(0, 4)
          .map((item) =>
            link(item, "title" in item ? item.title : item.name, "home-result")
          )}
      </section>
    );
  }

  return (
    <main className="home-page">
      <section className="home-intro">
        <div>
          <strong className="home-kicker">
            JUNGS TECH　/　ENGINEERING BLOG
          </strong>
          <h1>백엔드 개발 이야기</h1>
          <p>
            브라우저 화면부터 분산 시스템까지, 동작 원리를 사례로 풀어봅니다.
          </p>
          <label className="home-search">
            <MagnifyingGlassIcon aria-hidden="true" />
            <input
              type="search"
              aria-label="통합 검색"
              placeholder="기술 글과 개발 용어 검색"
              value={query}
              onChange={(event) =>
                change({query: event.target.value}, {push: !query})
              }
            />
          </label>
        </div>
        <img src={process.env.PUBLIC_URL + "/pipeline.svg"} alt="" />
      </section>
      <PageStatus pages={pages} />
      {searching ? (
        <>
          {matches("기술면접 백과", "interview", articles)}
          {matches("개발 용어", "glossary", terms)}
          {!articles.length && !terms.length && !pages.loading && !pages.error && (
            <p className="empty" role="status">
              검색 결과가 없습니다. 다른 키워드로 검색해 보세요.
            </p>
          )}
        </>
      ) : (
        <>
          {recent &&
            link(
              recent,
              <>
                <strong>이어서 공부하기</strong>
                <span>{recent.title || "최근 본 글"}</span>
              </>,
              "home-resume"
            )}
          {featured.length > 0 && <section className="blog-featured">
            <h2>추천 글</h2>
            <div>
              {featured.map((item) => !item.title ? (
                <div key={item.id} className="home-article" aria-busy={!pages.error}>
                  <strong>{pages.error ? "추천 글을 불러오지 못했습니다." : "추천 글을 불러오는 중…"}</strong>
                </div>
              ) : link(
                  item,
                  <span>
                    <small>
                      {item.pageId === 22
                        ? "JAVA　/　JVM"
                        : "REDIS　/　DISTRIBUTED SYSTEMS"}
                    </small>
                    <strong>{item.title}</strong>
                    <span>
                      {item.summary ||
                        item.walkthrough?.scene ||
                        item.question ||
                        item.tags?.join(" · ")}
                    </span>
                  </span>,
                  "home-article"
                )
              )}
            </div>
          </section>}
          <section className="blog-feed">
            <div className="line">
              <h2>기술 글</h2>
              <PageLink path="/interview" open={() => navigate("interview")}>
                전체 글 보기 →
              </PageLink>
            </div>
            <div className="blog-tags">
              {[
                ["", "전체"],
                ["frontend", "프론트엔드"],
                ["jvm", "Java"],
                ["spring", "Spring"],
                ["db", "DB"],
                ["cache", "캐시"],
                ["msg", "메시지 큐"],
                ["k8s", "인프라"],
                ["ai", "AI"],
              ].map(([slug, label]) => (
                <button
                  key={slug}
                  aria-pressed={topic === slug}
                  onClick={() => {
                    setTopic(slug);
                    setLimit(5);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {feed.slice(0, limit).map((item) => {
              const part = parts.find((p) => p.id === item.part);
              if (!part || (!item.title && pages.error)) return null;
              return link(
                item,
                <>
                  <span className={"post-icon tone" + part.color}>
                    <part.icon aria-hidden="true" />
                  </span>
                  <span className="post-text">
                    <small>
                      {part.name}
                      {item.text &&
                        "　·　약 " +
                          Math.ceil(item.text.length / 500) +
                          "분 읽기"}
                    </small>
                    <strong>{item.title || "불러오는 중…"}</strong>
                    <span>
                      {item.summary ||
                        item.walkthrough?.scene ||
                        item.question ||
                        item.tags?.join(" · ")}
                    </span>
                  </span>
                </>,
                "blog-post"
              );
            })}
            {feed.length > limit && (
              <button className="blog-more" onClick={() => setLimit(limit + 5)}>
                글 더 보기 ↓
              </button>
            )}
          </section>
          <section className="home-topics">
            <div className="line">
              <h2>분야별 학습</h2>
              <button
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "접기" : "전체 " + parts.length + "개 보기"}
              </button>
            </div>
            <div className="home-grid">
              {parts.slice(0, expanded ? parts.length : 8).map((part) => (
                <PageLink
                  key={part.id}
                  className={"tone" + part.color}
                  path={viewPath({tab: "interview", filter: part.id})}
                  open={() => navigate("interview", part.id)}
                >
                  <part.icon aria-hidden="true" />
                  {part.name}
                </PageLink>
              ))}
            </div>
          </section>
          {today && <section ref={questionSection} className="home-question">
            <h2>
              <LightBulbIcon aria-hidden="true" />
              오늘의 면접 질문
            </h2>
            <p>
              {today.question || today.walkthrough?.question || today.title || "오늘의 질문"}
            </p>
            {(today.answer || today.walkthrough) && (
              <details>
                <summary>답변 확인하기</summary>
                <p>{today.answer || today.walkthrough?.answer}</p>
              </details>
            )}
            {link(today, "관련 글 읽기", "home-article")}
          </section>}
        </>
      )}
    </main>
  );
}
