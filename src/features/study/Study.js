import Pagination, {paginate, pageForIndex} from "./Pagination";
import {requestMemo, toNote, useMemoList} from "../memos/memos";
import {tabs, tabById, viewPath, partPath, routeAt} from "../../app/routes";
import useStudyHistory, {home} from "./useStudyHistory";
import {CopyLink, PageLink} from "./PageLink";
import Account from "../auth/Account";
import Glossary from "./Glossary";
import Navigation from "./Navigation";
import Home from "./Home";
import LearningHome, {dayNumber} from "./LearningHome";
import React, {lazy, Suspense, useEffect, useState} from "react";

import {
  MagnifyingGlassIcon,
  PlusIcon,
  BookmarkIcon,
  Bars3Icon,
  Squares2X2Icon,
  PencilSquareIcon,
  ClockIcon,
  CheckIcon,
  XMarkIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import {
  filters,
  parts,
  customPart,
  matrix,
  lessons,
  sheet,
  previews,
} from "./library";
import {CoursePicker, LessonBody} from "./Learning";
import {Editor} from "./Editor";
import {Dialog} from "../../components/Dialog";
import Reader, {readingSize} from "./Reader";
import ThemeToggle, {initializeGuide, useTheme} from "../../components/ThemeToggle";
import guide from "./data/guide.json";

const Career = lazy(() => import("../career/Career"));
const intervals = {모름: 1, 애매함: 3, 이해함: 7};

function inCourse(item, course, rating) {
  switch (course) {
    case "all": return true;
    case "labs": return item.examples?.length;
    case "mock": return item.title.includes("모의 면접") && item.stage;
    case "weak": return rating && rating.label !== "이해함";
    case "due": return rating?.due <= Date.now();
    default: return item.stage?.name === course;
  }
}

const empty = {items: [], folders: [], saved: [], done: []};
export default function Study(props) {
  if (["home", "interview"].includes(routeAt(window.location.pathname)?.id) && new URLSearchParams(window.location.search).has("guide"))
    return (
      <iframe
        title="기술면접 백과 원문"
        className="guide"
        srcDoc={guide}
        onLoad={(event) => initializeGuide(event, readingSize())}
      />
    );
  return <Dashboard {...props} />;
}
function Dashboard({auth, openLogin}) {
  const theme = useTheme();
  const key = auth.user && "jungs.study.member." + auth.user;
  const [data, setData] = useState(() => {
    if (!key) return empty;
    try {
      return JSON.parse(localStorage.getItem(key)) || empty;
    } catch {
      return empty;
    }
  });
  const visibleTabs = tabs.filter((t) => auth.user ? (!t.adminOnly || auth.isAdmin) : t.public);
  const [modal, show] = useState(null);
  const [drawer, toggle] = useState(false);
  const {view, change, list, isCurrent} = useStudyHistory(show, toggle, auth.isAdmin);
  const {tab, filter, course, query, grid, page, id} =
    visibleTabs.some((t) => t.id === view.tab) ? view : home;
  const landing = tab === "home",
    account = tab === "account",
    learning = tab === "learning",
    notes = tab === "notes",
    interview = tab === "interview";
  const canEdit = (kind) => (auth.user && kind === "notes") || (kind === "blog" && auth.isAdmin);
  const showMemos =
    notes ||
    Boolean(
      id != null &&
        Object.values(data.memoLinks || {}).some(
          (link) => link.sourceId === id
        )
    );
  const memos = useMemoList(auth.authFetch, showMemos);
  const folders = [...parts, ...data.folders.map(customPart)];
  const noteFolders = [...folders, matrix];
  for (const {category} of memos.rows) {
    if (category && !noteFolders.some((p) => p.name === category))
      noteFolders.push(
        customPart({id: "category:" + category, name: category})
      );
  }
  const categories = notes ? noteFolders : [...folders, matrix];
  const partOf = (x) =>
    noteFolders.find((p) => p.id === x.part) ||
    customPart({id: "", name: "미분류"});
  const remote = memos.rows.map((row) =>
    toNote(row, noteFolders, data.memoLinks)
  );
  const personal = data.items.filter((x) => x.kind === (interview ? "blog" : tab));
  const ratings = data.ratings || {};
  const library = learning || landing ? [...lessons, sheet, ...data.items.filter(x => x.kind === "blog")] : [];
  const recent = (data.recent || []).map(id => library.find(x => x.id === id)).filter(Boolean);
  const groups = learning && [
    {id: "all", name: "최근 본 글", items: recent},
    {id: "saved", name: "북마크", items: library.filter(x => data.saved.includes(x.id))},
    {id: "due", name: "오늘의 복습", items: lessons.filter(x => inCourse(x, "due", ratings[x.id]))},
    {id: "weak", name: "취약 질문", items: lessons.filter(x => inCourse(x, "weak", ratings[x.id]))},
  ];
  const group = learning && groups.find(x => x.id === filter);
  const all = landing && query.trim() ? lessons : learning ? group.items : interview
    ? [...personal, ...lessons, sheet]
    : notes
    ? remote.concat(personal)
    : [];
  const current = id == null ? null : all.find((item) => item.id === id);
  const reading = !notes && current?.id;
  useEffect(() => {
    if (!key || !reading) return;
    const today = dayNumber();
    const ids = data.activity?.[today] || [];
    if (ids.includes(reading) && data.recent?.[0] === reading) return;
    const activity = Object.fromEntries(Object.entries(data.activity || {}).filter(([day]) => day > today - 84));
    activity[today] = ids.includes(reading) ? ids : [...ids, reading];
    const recent = [reading, ...(data.recent || []).filter(id => id !== reading)].slice(0, 20);
    const next = {...data, activity, recent};
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setData(next);
    } catch {
      // Reading remains available when browser storage is full.
    }
  }, [reading, key, data]);
  const matches = (x, f) =>
    f === "all" || (f === "saved" ? data.saved.includes(x.id) : x.part === f);
  const searchTerm = query.trim().toLowerCase().replace(/oauth(?=2)/g, "oauth ");
  const results = all.filter(
    (x) =>
      (learning || matches(x, filter)) &&
      inCourse(x, course, ratings[x.id]) &&
      [
        x.title,
        x.text,
        x.sourceTitle,
        x.searchText,
        partOf(x).name,
        ...(x.tags || []),
        ...(previews[x.id] || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(searchTerm)
  );
  const reviewPart = !notes && parts.find(part => part.id === filter);
  if (reviewPart) {
    // Keep personal posts in their existing order ahead of the guided lessons.
    results.sort((a, b) => (a.review?.index ?? -1) - (b.review?.index ?? -1));
  }
  const pagination = paginate(results, page);
  function levelLabel(item) {
    if (!item.stage) return null;
    const label = reviewPart
      ? (item.review.index + 1) + " / " + reviewPart.order.length + " · " + item.review.level
      : item.stage.name + " · " + item.stage.years;
    return <small className="level">{label}</small>;
  }
  const pool = results.filter(item => item.stage);
  const position = pool.indexOf(current);
  const previous = pool[position - 1];
  const nextLesson = position >= 0 ? pool[position + 1] : null;
  const nextPart = reviewPart && !query && position === pool.length - 1
    ? parts[parts.indexOf(reviewPart) + 1] : null;
  function randomQuestion() {
    const options = pool.filter(item => item !== current);
    const item = options[Math.floor(Math.random() * options.length)];
    if (item) change({id: item.id, quiz: true, page: pageForIndex(results.indexOf(item))});
  }
  function rate(label) {
    const due = new Date();
    due.setDate(due.getDate() + intervals[label]);
    due.setHours(0, 0, 0, 0);
    update({ratings: {...ratings, [current.id]: {label, due: due.getTime()}}});
  }
  const title = [...filters, ...categories].find((p) => p.id === filter)?.name;
  function promptLogin(target = tab) {
    show({returnTab: target});
  }
  function update(patch) {
    if (!key) {
      promptLogin();
      return false;
    }
    const next = {...data, ...patch};
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      window.alert("저장 공간이나 브라우저 설정을 확인해 주세요.");
      return false;
    }
    setData(next);
    return true;
  }
  function flip(field, id) {
    const ids = data[field];
    update({
      [field]: ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    });
  }
  function navigate(tab, filter = "all", id = null) {
    if (!auth.user && !tabById(tab).public) return promptLogin(tab);
    change({...home, grid, tab, filter, id});
  }
  async function read(item, target = tab) {
    if (learning) return navigate("interview", "all", item.id);
    if (item.memoId != null) {
      show("pending");
      try {
        const row = await requestMemo(auth.authFetch, "GET", item.memoId);
        if (!isCurrent()) return;
        toNote(row, noteFolders, data.memoLinks);
        memos.refreshRow(row);
      } catch (err) {
        if (isCurrent()) {
          window.alert(err.message);
          memos.reload();
        }
        return;
      } finally {
        if (isCurrent()) show(null);
      }
    }
    if (target === tab) {
      const index = results.indexOf(item);
      change({id: item.id, quiz: false, page: index < 0 ? page : pageForIndex(index)});
    } else navigate(target, "all", item.id);
  }
  async function save(item) {
    if (!canEdit(item.kind)) return;
    if (item.kind === "notes") {
      const category = noteFolders.find((p) => p.id === item.part)?.name;
      const fields = {title: item.title, category, body: item.text};
      const method = item.memoId == null ? "POST" : "PUT";
      let row = await requestMemo(auth.authFetch, method, item.memoId, fields);
      if (method === "PUT" && row == null) row = {...fields, id: item.memoId};
      const legacy = item.id && item.memoId == null;
      const note = toNote(row, noteFolders, data.memoLinks);
      if (legacy || (item.sourceId && !note.sourceId)) {
        const links = {...data.memoLinks};
        if (item.sourceId) {
          links[note.id] = {
            sourceId: item.sourceId,
            sourceTitle: item.sourceTitle,
          };
          Object.assign(note, links[note.id]);
        }
        update({
          memoLinks: links,
          items: data.items.filter((x) => x.id !== item.id),
          saved: data.saved.map((id) => (id === item.id ? note.id : id)),
        });
      }
      memos.changed(item.memoId, row);
      if (!isCurrent()) return;
      show(null);
      if (current?.kind === "notes") change({id: note.id}, {push: false});
      return;
    }
    if (!update({items: [item, ...data.items.filter((x) => x.id !== item.id)]}))
      return;
    show(null);
    if (!current) navigate("interview", item.part);
  }
  async function remove() {
    if (!canEdit(current.kind)) return;
    if (!window.confirm("삭제하시겠어요?")) return;
    const server = current.memoId != null;
    if (server) {
      show("pending");
      try {
        await requestMemo(auth.authFetch, "DELETE", current.memoId);
        memos.changed(current.memoId);
      } catch (err) {
        if (isCurrent()) window.alert(err.message);
        return;
      } finally {
        if (isCurrent()) show(null);
      }
    }
    const links = {...data.memoLinks};
    delete links[current.id];
    const updated = update({
      memoLinks: links,
      items: data.items.filter((x) => x.id !== current.id),
      saved: data.saved.filter((id) => id !== current.id),
    });
    if ((updated || server) && isCurrent()) list();
  }
  function write(source) {
    if (!auth.user) return promptLogin();
    show({
      kind: notes || source ? "notes" : "blog",
      part:
        source?.part ||
        (notes ? categories : folders).find((p) => p.id === filter)?.id ||
        (notes ? "" : parts[0].id),
      ...(source && {
        sourceTitle: source.title,
        sourceId: source.id,
        title: source.title,
      }),
    });
  }
  function bookmark(x) {
    const saved = data.saved.includes(x.id);
    return (
      <button
        className={saved ? "bookmark active" : "bookmark"}
        aria-label="북마크"
        aria-pressed={saved}
        onClick={() => flip("saved", x.id)}
      >
        <BookmarkIcon fill={saved ? "currentColor" : "none"} />
      </button>
    );
  }
  function category(p) {
    const path = partPath(tab, p.id);
    const Category = path ? PageLink : "button";
    function select() {
      if (!auth.user && p.id === "saved") return promptLogin();
      change({...home, grid, tab, filter: p.id}, {preserveScroll: true});
    }
    return (
      <Category
        key={p.id}
        className={"tone" + p.color + (filter === p.id ? " on" : "")}
        aria-current={filter === p.id ? "true" : undefined}
        {...(path ? {path, open: select} : {onClick: select})}
      >
        <p.icon />
        {p.id === "all" && notes ? "전체 메모" : p.name}
        <small>{all.filter((x) => matches(x, p.id)).length}</small>
      </Category>
    );
  }
  function card(x) {
    const p = partOf(x);
    const [heading, summary] = (!interview && previews[x.id]) || [
      x.title,
      x.text.replace(/^1단계.*?\) /, ""),
    ];
    const Story = interview && x.pageId ? PageLink : "button";
    const props = interview && x.pageId ? {path: viewPath({tab, id: x.id}), open: () => read(x)} : {onClick: () => read(x)};
    return (
      <div key={x.id} className={"entry tone" + p.color}>
        <Story className="story" {...props}>
          {!interview && !notes && (
            <span className={"thumb tone" + p.color}>
              <p.icon />
            </span>
          )}
          <span className="summary">
            <span className={"label tone" + p.color}>{p.name}</span>
            {levelLabel(x)}
            {data.done.includes(x.id) && (
              <small className="done">✓ 학습 완료</small>
            )}
            {x.stage && ratings[x.id] && <small className="level">{ratings[x.id].label}</small>}
            <strong>
              {heading}
            </strong>
            <span className="desc">
              {interview ? x.highlights?.[0] || x.tags?.join("  ·  ") || summary : summary}
            </span>
            {!interview && (
              <small className="meta">
                {x.date ? (
                  new Date(x.date).toLocaleDateString("ko-KR")
                ) : (
                  <>
                    <ClockIcon />
                    {Math.ceil(x.text.length / 400)}분 읽기
                  </>
                )}
                {x.tags?.slice(0, 2).map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </small>
            )}
          </span>
        </Story>
        {bookmark(x)}
      </div>
    );
  }
  const original =
    current &&
    [...data.items, ...lessons, sheet].find(
      (x) => x.id === current.sourceId
    );
  const linked =
    current &&
    remote.concat(data.items).filter((x) => x.sourceId === current.id);
  return (
    <>
      <header>
        <div className="shell">
          <button
            className="mobile"
            hidden={landing || learning || account}
            aria-label="파트 목록"
            onClick={() => toggle(true)}
          >
            <Bars3Icon />
          </button>
          <PageLink className="brand" path="/" open={() => navigate("home")}>
            <img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />
            Jungs Tech
          </PageLink>
          <Navigation {...{tab, auth, navigate}} />
          {!landing && !account && (
            <label className="search">
              <MagnifyingGlassIcon />
              <input
                type="search"
                aria-label="검색"
                placeholder={tab === "glossary" ? "용어 검색 · 예) JWT" : "검색어를 입력하세요"}
                value={query}
                onChange={(e) => {
                  change(
                    {query: e.target.value, page: 1, id: null},
                    {push: id != null || !query || page > 1}
                  );
                }}
              />
            </label>
          )}
          <ThemeToggle {...theme} />
          {auth.user ? (
            <PageLink className="login" path={tabById("account").path} open={() => navigate("account")}
              aria-current={account ? "page" : undefined} aria-label="내 정보" title="내 정보">
              <UserIcon aria-hidden="true" />
              <span>{auth.name || auth.userId || "내 정보"}</span>
            </PageLink>
          ) : (
            <button className="login" onClick={() => openLogin(tab)}>로그인</button>
          )}
        </div>
      </header>
      <div className="shell layout">
        {drawer && (
          <button
            aria-label="메뉴 닫기"
            className="veil"
            onClick={() => toggle(false)}
          />
        )}
        {landing ? (
          <Home {...{query, change, navigate}} articles={results} recent={recent[0]} />
        ) : account ? (
          <Account auth={auth} navigate={navigate} />
        ) : tab === "glossary" ? (
          <Glossary {...{id, list, query, filter, page, change, navigate, drawer, toggle}} />
        ) : tab === "jobs" || tab === "resume" ? (
          <Suspense fallback={<p role="status">불러오는 중…</p>}>
            <Career
              key={tab}
              stage={filter === "all" ? "전체" : filter}
              onStage={(stage) => change(
                {filter: stage === "전체" ? "all" : stage},
                {preserveScroll: true}
              )}
              authFetch={auth.authFetch}
              {...{tab, data, update, drawer, toggle, query, navigate}}
            />
          </Suspense>
        ) : (
          <>
            {!learning && <aside className={drawer ? "open" : ""}>
              <div className="mobile">
                <button
                  className="mobile"
                  aria-label="닫기"
                  onClick={() => toggle(false)}
                >
                  <XMarkIcon />
                </button>
              </div>
              <div className="line">라이브러리</div>
              {filters.map(category)}
              <hr />

              <div className="line">
                공부 파트
                {(notes || auth.isAdmin) && (
                  <button
                    aria-label="파트 추가"
                    title="파트 추가"
                    onClick={() => show("part")}
                  >
                    <PlusIcon />
                  </button>
                )}
              </div>
              {categories.map(category)}
            </aside>}
            <main>
              {showMemos &&
                (memos.loading ? (
                  <p role="status">메모를 불러오는 중…</p>
                ) : (
                  memos.error && (
                    <p role="alert">
                      {memos.error}{" "}
                      <button onClick={memos.reload}>다시 시도</button>
                    </p>
                  )
                ))}
              {current ? (
                <Reader key={current.id} list={list} bookmark={bookmark(current)} {...theme}>
                  <span className={"label tone" + partOf(current).color}>
                    {partOf(current).name}
                  </span>
                  {levelLabel(current)}
                  <h1>{current.title}</h1>
                  <div className="actions">
                    {current.kind !== "notes" && (
                      <button
                        className="primary"
                        onClick={() => write(current)}
                      >
                        <PencilSquareIcon />
                        메모 작성
                      </button>
                    )}
                    {!current.kind && current.id !== "matrix" && (
                      <button
                        aria-pressed={data.done.includes(current.id)}
                        onClick={() => flip("done", current.id)}
                      >
                        <CheckIcon />
                        {data.done.includes(current.id)
                          ? "학습 완료 취소"
                          : "학습 완료"}
                      </button>
                    )}
                    {current.pageId && (
                      <CopyLink title={current.title} path={viewPath({tab: "interview", id: current.id})} />
                    )}
                    {canEdit(current.kind) && (
                      <>
                        <button onClick={() => show(current)}>수정</button>
                        <button onClick={remove}>삭제</button>
                      </>
                    )}
                  </div>
                  {original && (
                    <button
                      className="link"
                      onClick={() => {
                        navigate("interview", "all", original.id);
                      }}
                    >
                      관련 글 · {original.title}
                    </button>
                  )}
                  {linked.map((x) => (
                    <button
                      key={x.id}
                      className="link"
                      onClick={() => {
                        read(x, "notes");
                      }}
                    >
                      메모 · {x.title}
                    </button>
                  ))}
                  {current.stage && current.review.index === 0 && !view.quiz && (
                    <p className="study-before">{partOf(current).before}</p>
                  )}
                  {current.kind ? (
                    <p className="plain">{current.text}</p>
                  ) : (
                    <LessonBody lesson={current} quiz={view.quiz} />
                  )}
                  {current.stage && (
                    <section className="study-review" aria-label="이해도와 복습">
                      <strong>답을 보지 않고 설명할 수 있나요?</strong>
                      <p>30초로 핵심을 말한 뒤, 1분 안에 예시와 선택 이유를 덧붙여 보세요.</p>
                      {current.review.index === partOf(current).order.length - 1 && (
                        <p>파트 마무리 질문 · {partOf(current).question}</p>
                      )}
                      <div role="group" aria-label="이해도">
                        {Object.entries(intervals).map(([label, days]) => (
                          <button key={label} aria-pressed={ratings[id]?.label === label}
                            onClick={() => rate(label)}>{label} · {days}일 뒤</button>
                        ))}
                      </div>
                      {ratings[id] && <p role="status">다음 복습일 {new Date(ratings[id].due).toLocaleDateString("ko-KR")}</p>}
                      {view.quiz && pool.some(item => item !== current) && (
                        <button className="link" onClick={randomQuestion}>다른 랜덤 질문</button>
                      )}
                    </section>
                  )}
                  {previous && <button className="prev-lesson" onClick={() => read(previous)}>
                    ← 이전 글 · {previous.title}
                  </button>}
                  {nextLesson && (
                    <button className="next-lesson" onClick={() => read(nextLesson)}>
                      다음 글 · {nextLesson.title} →
                    </button>
                  )}
                  {nextPart && current.stage && (
                    <button className="next-lesson" onClick={() => {
                      const posts = personal.filter(item => item.part === nextPart.id);
                      change({filter: nextPart.id, id: nextPart.order[0].id, quiz: false,
                        page: pageForIndex(posts.length)});
                    }}>다음 파트 · {nextPart.name} →</button>
                  )}
                </Reader>
              ) : (
                <>
                  {learning ? (
                    <LearningHome {...{data, groups, filter}} select={filter => change({filter, page: 1})} />
                  ) : <div className="hero">
                    <div>
                      <span>{notes ? "MY NOTES" : "INTERVIEW GUIDE"}</span>
                      <h1>{notes ? "내 메모" : "백엔드 기술면접 백과"}</h1>
                      <p>{notes ? "공부하며 떠오른 생각을 가볍게 적어보세요."
                        : `총 ${lessons.length}개 주제 중 ${data.done.length}개 학습 완료`}</p>
                    </div>
                    <img src={process.env.PUBLIC_URL + "/pipeline.svg"} alt="" />
                  </div>}
                  {!learning && !notes && filter === "all" && (
                    <CoursePicker course={course} done={data.done} pool={pool} random={randomQuestion} read={read}
                      select={value => !auth.user && ["weak", "due"].includes(value) ? promptLogin() : change({course: value, page: 1}, {preserveScroll: true})} />
                  )}
                  {reviewPart && !query && (
                    <section className="course-picker" aria-label="카테고리 복습">
                      <div className="line">
                        <strong>핵심 복습 → 실무 적용 → 심화</strong>
                        <small>
                          {reviewPart.order.filter(item => data.done.includes(item.id)).length}
                          {" / "}{reviewPart.order.length} 완료
                        </small>
                      </div>
                      <p>{reviewPart.before}</p>
                      <p>파트를 마치면 답해 보세요. {reviewPart.question}</p>
                    </section>
                  )}
                  <div className="line heading">
                    <h2>
                      {query
                        ? "검색 결과"
                        : learning ? group.name
                        : filter === "all" && notes
                        ? "전체 메모"
                        : title}{" "}
                      <em>{results.length}</em>
                    </h2>
                    <button
                      aria-label="목록 보기"
                      aria-pressed={!grid}
                      onClick={() => change({grid: false}, {push: false})}
                    >
                      <Bars3Icon />
                    </button>
                    <button
                      aria-label="격자 보기"
                      aria-pressed={grid}
                      onClick={() => change({grid: true}, {push: false})}
                    >
                      <Squares2X2Icon />
                    </button>
                    {interview && (
                      <a
                        className={auth.isAdmin ? "link" : "primary"}
                        href="?guide=1"
                        target="_blank"
                        rel="noreferrer"
                      >
                        v5 원문
                      </a>
                    )}
                    {(notes || (interview && auth.isAdmin)) && (
                      <button className="primary" onClick={() => write()}>
                        <PencilSquareIcon />
                        {notes ? "메모 작성" : "글쓰기"}
                      </button>
                    )}
                  </div>
                  <div className={grid ? "grid" : "list"}>
                    {pagination.items.map(card)}
                  </div>
                  {!results.length &&
                    !(notes && (memos.error || memos.loading)) && (
                      <p className="empty">
                        {query
                          ? "검색 결과가 없습니다."
                          : learning ? ({all: "기술면접 백과에서 글을 읽어 보세요.", saved: "북마크한 학습 글이 없습니다.", due: "오늘 복습할 글이 없습니다.", weak: "이해도를 모름이나 애매함으로 표시한 글이 여기에 모여요."})[filter]
                          : course === "due" ? "오늘 복습할 글이 없습니다."
                          : course === "weak" ? "다시 볼 글이 없습니다."
                          : filter === "saved"
                          ? "북마크한 항목이 없습니다."
                          : notes
                          ? "첫 메모를 작성해 보세요."
                          : auth.isAdmin
                          ? "이 파트에 첫 글을 작성해 보세요."
                          : "아직 등록된 글이 없습니다."}
                      </p>
                    )}
                  <Pagination pagination={pagination} change={change} />
                </>
              )}
            </main>
          </>
        )}
      </div>
      {modal?.returnTab && (
        <Dialog title="나만의 학습 공간을 만들어보세요" close={() => show(null)}>
          <p>로그인하면 글을 저장하고, 면접 질문을 복습하고, 나만의 메모를 작성할 수 있어요.</p>
          <div className="actions">
            <button className="primary" onClick={() => openLogin(modal.returnTab)}>로그인하기</button>
            <button onClick={() => openLogin(modal.returnTab, true)}>회원가입</button>
          </div>
        </Dialog>
      )}
      {modal === "pending" && <Dialog title="메모 처리 중…" />}
      {modal === "part" && (
        <Dialog title="공부 파트 추가" close={() => show(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = e.target.elements.folder.value.trim();
              if (!name || categories.some((p) => p.name === name))
                return window.alert("새 파트 이름을 입력해 주세요.");
              const id = crypto.randomUUID();
              if (update({folders: [...data.folders, {id, name}]})) {
                navigate(tab, id);
                show(null);
              }
            }}
          >
            <input
              name="folder"
              aria-label="파트 이름"
              placeholder="파트 이름"
              required
              maxLength={30}
            />
            <button className="primary">추가</button>
          </form>
        </Dialog>
      )}
      {canEdit(modal?.kind) && (
        <Editor
          item={modal}
          parts={modal.kind === "notes" ? noteFolders : folders}
          save={save}
          close={() => show(null)}
        />
      )}
    </>
  );
}
