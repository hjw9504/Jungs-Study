import Pagination, {paginate, pageForIndex} from "./Pagination";
import {formatServerDate} from "../../app/serverDate";
import {requestMemo, toNote, useMemoList} from "../memos/memos";
import {
  tabs,
  tabById,
  viewPath,
  partPath,
  routeAt,
  serverIdentity,
  memoIdOf,
} from "../../app/routes";
import {useReadingReturn} from "./readingReturn";
import useStudyHistory, {home} from "./useStudyHistory";
import type {CodeSession} from "../code/types";
import {CopyLink, ItemLink, PageLink} from "./PageLink";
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
} from "./library";
import {CoursePicker, LessonBody} from "./Learning";
import {
  useStudyPages,
  useVisiblePages,
  mergeLesson,
  categoryIds,
} from "./studyPages";
import {PageStatus, ServerBody} from "./ServerPage";
import {Editor} from "./Editor";
import ServerEditor from "./ServerEditor";
import {Dialog} from "../../components/Dialog";
import Reader from "./Reader";
import ThemeToggle, {useTheme} from "../../components/ThemeToggle";
import {Guide} from "./Guide";
import CatalogLoader from "./CatalogLoader";
import type {Auth} from "../auth/auth";
import type {StudyData, StudyItem, Rating, Navigate} from "./types";
import type {ServerItem} from "./studyPages";

type StudyModal =
  | {mode: "login"; returnTab: string}
  | {mode: "part" | "pending"}
  | {mode: "server"; item: ServerItem}
  | {mode: "editor"; item: StudyItem};

const CodeNotes = lazy(() => import("../code/CodeNotes"));
const Career = lazy(() => import("../career/Career"));

interface StudyProps {
  auth: Auth;
  openLogin: (tab: string, register?: boolean) => void;
}

const intervals: Record<string, number> = {모름: 1, 애매함: 3, 이해함: 7};

function inCourse(item: StudyItem, course: string, rating?: Rating) {
  switch (course) {
    case "all":
      return true;
    case "labs":
      return item.hasLabs;
    case "mock":
      return item.title.includes("모의 면접") && item.stage;
    case "weak":
      return rating && rating.label !== "이해함";
    case "due":
      return !!rating && rating.due <= Date.now();
    default:
      return item.stage?.name === course;
  }
}

const empty: StudyData = {items: [], folders: [], saved: [], done: []};
export default function Study(props: StudyProps) {
  const routeId = routeAt(window.location.pathname)?.id;
  if (
    (routeId === "home" || routeId === "interview") &&
    new URLSearchParams(window.location.search).has("guide")
  ) {
    return <Guide auth={props.auth} />;
  }
  return <Dashboard {...props} />;
}
function Dashboard({auth, openLogin}: StudyProps) {
  const codeSession = React.useRef<CodeSession | null>(null);
  const theme = useTheme();
  const key = auth.user && "jungs.study.member." + auth.user;
  const [data, setData] = useState<StudyData>(() => {
    if (!key) return empty;
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") || empty;
    } catch {
      return empty;
    }
  });
  const visibleTabs = tabs.filter((t) =>
    auth.user ? !t.adminOnly || auth.isAdmin : t.public
  );
  const [modal, show] = useState<StudyModal | null>(null);
  const [drawer, toggle] = useState(false);
  const {view, change, list, isCurrent} = useStudyHistory(
    show,
    toggle,
    auth.isAdmin
  );
  const {tab, filter, course, query, grid, page, id} = visibleTabs.some(
    (t) => t.id === view.tab
  )
    ? view
    : home;
  const landing = tab === "home",
    account = tab === "account",
    learning = tab === "learning",
    notes = tab === "notes",
    interview = tab === "interview";
  const canEdit = (kind?: string) =>
    (auth.user && kind === "notes") || (kind === "blog" && auth.isAdmin);
  const showMemos =
    notes ||
    Boolean(
      id != null &&
        Object.values<{sourceId: string}>(data.memoLinks || {}).some(
          (link) => link.sourceId === id
        )
    );
  const folders = [...parts, ...data.folders.map(customPart)];
  const noteFolders = [...folders, matrix];
  const memoId = notes ? memoIdOf(id) : null;
  const memos = useMemoList(auth.authFetch, showMemos, memoId);
  const memoRows = memoId ? (memos.detail ? [memos.detail] : []) : memos.rows;
  for (const {category} of memoRows) {
    if (category && !noteFolders.some((p) => p.name === category))
      noteFolders.push(
        customPart({id: "category:" + category, name: category})
      );
  }
  const categories = notes ? noteFolders : [...folders, matrix];
  const currentPart = (partId: string) =>
    parts.find((part) => part.id === partId);
  const partOf = (x: Pick<StudyItem, "part">) =>
    noteFolders.find((p) => p.id === x.part) ||
    customPart({id: "", name: "미분류"});
  const remote = memoRows.map((row) =>
    toNote(row, noteFolders, data.memoLinks)
  );
  const pages = useStudyPages(auth, {tab, filter, id, query, course, page});
  useReadingReturn(!!auth.user, pages.detail?.pageId, pages.missing);
  const updatePage = pages.update;
  const personal = data.items.filter(
    (x) => x.kind === (interview ? "blog" : tab)
  );
  const replacements = pages.knownPages();
  const catalog = (sheet ? [...lessons, sheet] : lessons).filter(item => pages.available(item.pageId, item.part)).map((item) => {
    const replacement = replacements.get(item.id);
    if (!replacement) return item;
    replacements.delete(item.id);
    return mergeLesson(item, replacement);
  });
  const serverArticles = [...replacements.values()];
  const ratings: Record<string, Rating> = data.ratings || {};
  const library: StudyItem[] = [
    ...serverArticles,
    ...catalog,
    ...data.items.filter((x) => x.kind === "blog"),
  ];
  // Remember links, not private server bodies, across sessions.
  for (const ref of new Set([...(data.recent || []), ...data.saved])) {
    const server = serverIdentity(ref);
    if (server && !replacements.has(ref)) {
      library.push({
        ...server,
        id: ref,
        title: "서버 학습 글 #" + server.pageId,
        text: "",
      });
    }
  }
  const recent = (data.recent || [])
    .map((id) => library.find((x) => x.id === id))
    .filter((item): item is StudyItem => item !== undefined);
  const groups = learning ? [
    {id: "all", name: "최근 본 글", items: recent},
    {
      id: "saved",
      name: "북마크",
      items: library.filter((x) => data.saved.includes(x.id)),
    },
    {
      id: "due",
      name: "오늘의 복습",
      items: catalog.filter((x) => x.stage && inCourse(x, "due", ratings[x.id])),
    },
    {
      id: "weak",
      name: "취약 질문",
      items: catalog.filter((x) => x.stage && inCourse(x, "weak", ratings[x.id])),
    },
  ] : [];
  const group = groups.find((x) => x.id === filter) ?? groups[0];
  const all: StudyItem[] =
    landing && query.trim()
      ? [...serverArticles, ...catalog]
      : learning
      ? group.items
      : interview
      ? [...personal, ...serverArticles, ...catalog]
      : notes
      ? remote.concat(personal)
      : [];
  const current =
    id == null || pages.missing || (serverIdentity(id) && !pages.detail)
      ? null
      : all.find((item) => item.id === id);
  const reading = !notes && current?.id;
  useEffect(() => {
    if (!key || !reading) return;
    const today = dayNumber();
    const ids = data.activity?.[today] || [];
    if (ids.includes(reading) && data.recent?.[0] === reading) return;
    const activity = Object.fromEntries(
      Object.entries(data.activity || {}).filter(
        ([day]) => Number(day) > today - 84
      )
    );
    activity[today] = ids.includes(reading) ? ids : [...ids, reading];
    const recent = [
      reading,
      ...(data.recent || []).filter((id) => id !== reading),
    ].slice(0, 20);
    const next = {...data, activity, recent};
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setData(next);
    } catch {
      // Reading remains available when browser storage is full.
    }
  }, [reading, key, data]);
  const matches = (x: StudyItem, f: string) =>
    f === "all" || (f === "saved" ? data.saved.includes(x.id) : x.part === f);
  const searchTerm = notes
    ? query.trim().toLowerCase()
    : query
        .trim()
        .toLowerCase()
        .replace(/oauth(?=2)/g, "oauth ");
  const results = all.filter(
    (x) =>
      (learning || matches(x, filter)) &&
      inCourse(x, course, ratings[x.id]) &&
      [
        x.title,
        x.text,
        x.sourceTitle,
        x.searchText,
        x.summary,
        partOf(x).name,
        ...(x.tags || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(searchTerm)
  );
  const reviewPart = !notes && parts.find((part) => part.id === filter);
  if (reviewPart) {
    // Keep personal posts in their existing order ahead of the guided lessons.
    results.sort((a, b) => (a.review?.index ?? -1) - (b.review?.index ?? -1));
  }
  const pagination = paginate(results, page);
  useVisiblePages(
    pages.loadVisible,
    (interview || learning) && id == null
      ? pagination.items.map(item => item.pageId)
      : []
  );
  function levelLabel(item: StudyItem) {
    if (!item.stage) return null;
    const label = reviewPart && item.review
      ? item.review.index +
        1 +
        " / " +
        reviewPart.order.length +
        " · " +
        item.review.level
      : item.stage.name + " · " + item.stage.years;
    return <small className="level">{label}</small>;
  }
  const pool = results.filter((item) => item.stage);
  const position = current ? pool.indexOf(current) : -1;
  const previous = pool[position - 1];
  const nextLesson = position >= 0 ? pool[position + 1] : null;
  const nextPart =
    reviewPart && !query && position === pool.length - 1
      ? parts[parts.indexOf(reviewPart) + 1]
      : null;
  function randomQuestion() {
    const options = pool.filter((item) => item !== current);
    const item = options[Math.floor(Math.random() * options.length)];
    if (item)
      change({
        id: item.id,
        quiz: true,
        page: pageForIndex(results.indexOf(item)),
      });
  }
  function rate(label: string) {
    if (!current) return;
    const due = new Date();
    due.setDate(due.getDate() + intervals[label]);
    due.setHours(0, 0, 0, 0);
    update({ratings: {...ratings, [current.id]: {label, due: due.getTime()}}});
  }
  const title = [...filters, ...categories].find((p) => p.id === filter)?.name;
  function returnToPart() {
    const part = routeAt(window.location.pathname)?.filter ?? filter;
    change({id: null, filter: part, page: 1, query: "", course: "all"}, {push: false});
  }
  function promptLogin(target = tab) {
    show({mode: "login", returnTab: target});
  }
  function update(patch: Partial<StudyData>) {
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
  function flip(field: "saved" | "done", id: string) {
    const ids = data[field];
    update({
      [field]: ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    });
  }
  const navigate: Navigate = (tab, filter = "all", id = null) => {
    if (!auth.user && !tabById(tab).public) return promptLogin(tab);
    change({...home, grid, tab, filter, id});
  };
  function read(item: StudyItem, target = tab) {
    if (learning) return navigate("interview", "all", item.id);
    if (target === tab) {
      const index = results.indexOf(item);
      change({
        id: item.id,
        quiz: false,
        page: index < 0 ? page : pageForIndex(index),
      });
    } else navigate(target, "all", item.id);
  }
  async function save(item: StudyItem) {
    if (!canEdit(item.kind)) return;
    if (item.kind === "notes") {
      if (!auth.authFetch) throw Error("로그인 상태를 확인해 주세요.");
      const category = noteFolders.find((p) => p.id === item.part)?.name;
      const fields = {title: item.title, category, body: item.text};
      const method = item.memoId == null ? "POST" : "PUT";
      let row = await requestMemo(auth.authFetch, method, item.memoId ?? null, fields);
      if (method === "PUT" && row == null) row = {...fields, id: item.memoId};
      const legacy = item.id && item.memoId == null;
      const note = toNote(row, noteFolders, data.memoLinks);
      if (legacy || (item.sourceId && !note.sourceId)) {
        const links = {...data.memoLinks};
        if (item.sourceId) {
          links[note.id] = {
            sourceId: item.sourceId,
            sourceTitle: item.sourceTitle ?? "",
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
      else if (notes && page !== 1) change({page: 1}, {push: false});
      return;
    }
    if (item.destination === "server") {
      const created = await pages.create(item);
      if (isCurrent()) {
        show(null);
        navigate("interview", created.part, created.id);
      }
      return;
    }
    if (!update({items: [item, ...data.items.filter((x) => x.id !== item.id)]}))
      return;
    show(null);
    if (!current) navigate("interview", item.part);
  }
  async function remove() {
    if (!current || !canEdit(current.kind)) return;
    if (!window.confirm("삭제하시겠어요?")) return;
    const {memoId} = current;
    const server = memoId != null;
    if (server) {
      if (!auth.authFetch) return promptLogin();
      show({mode: "pending"});
      try {
        await requestMemo(auth.authFetch, "DELETE", memoId);
        memos.changed(memoId);
      } catch (err) {
        if (isCurrent()) window.alert(err instanceof Error ? err.message : String(err));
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
  function write(source?: StudyItem) {
    if (!auth.user) return promptLogin();
    const item: StudyItem = {
      id: "", title: source?.title ?? "", text: "",
      kind: notes || source ? "notes" : "blog",
      part:
        source?.part ||
        (notes ? categories : folders).find((p) => p.id === filter)?.id ||
        (notes ? "" : parts[0].id),
      ...(source && {
        sourceTitle: source.title,
        sourceId: source.id,
      }),
    };
    show({mode: "editor", item});
  }
  function bookmark(x: StudyItem) {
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
  function category(p: {
    id: string;
    name: string;
    icon: typeof BookmarkIcon;
    color?: number;
  }) {
    const path = partPath(tab, p.id);
    function select() {
      if (!auth.user && p.id === "saved") return promptLogin();
      change({...home, grid, tab, filter: p.id}, {preserveScroll: true});
    }
    return (
      <ItemLink
        key={p.id}
        className={"tone" + p.color + (filter === p.id ? " on" : "")}
        aria-current={filter === p.id ? "true" : undefined}
        path={path}
        open={select}
      >
        <p.icon />
        {p.id === "all" && notes ? "전체 메모" : p.name}
        {!memoId && <small>{all.filter((x) => matches(x, p.id)).length}</small>}
      </ItemLink>
    );
  }
  function card(x: StudyItem) {
    if (!x.title && x.pageId) return null;
    const p = partOf(x);
    const [heading, summary] = [
      x.title,
      x.text.replace(/^1단계.*?\) /, ""),
    ];
    const hasPath = (interview && x.pageId) || (notes && x.memoId);
    const path = hasPath ? viewPath({tab, id: x.id}) : undefined;
    return (
      <div key={x.id} className={"entry tone" + p.color}>
        <ItemLink className="story" path={path} open={() => read(x)}>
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
            {x.stage && ratings[x.id] && (
              <small className="level">{ratings[x.id].label}</small>
            )}
            {x.server && !x.published && <small>비공개</small>}
            <strong>{heading}</strong>
            <span className="desc">
              {x.server
                ? x.summary || x.tags?.join("  ·  ")
                : interview
                ? x.highlights?.[0] || x.tags?.join("  ·  ") || summary
                : summary}
            </span>
            {!interview && (
              <small className="meta">
                {x.date ? (
                  x.server || x.memoId != null ? (
                    formatServerDate(x.date)
                  ) : (
                    new Date(x.date).toLocaleDateString("ko-KR")
                  )
                ) : (
                  x.text && <>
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
        </ItemLink>
        {bookmark(x)}
      </div>
    );
  }
  const original =
    current &&
    [...data.items, ...library].find((x) => x.id === current.sourceId);
  const linked = current
    ? remote.concat(data.items).filter((x) => x.sourceId === current.id)
    : [];
  const lessonPart = current && currentPart(current.part);
  const serverItem = pages.detail;
  const [, refreshCatalog] = React.useReducer(n => n + 1, 0);
  if (!sheet && (landing || interview || learning || tab === "glossary")) {
    return <CatalogLoader onReady={refreshCatalog} />;
  }
  return (
    <>
      <header>
        <div className="shell">
          <button
            className="mobile"
            hidden={landing || learning || account || tab === "code"}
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
          {!landing && !account && tab !== "code" && (
            <label className="search">
              <MagnifyingGlassIcon />
              <input
                type="search"
                aria-label="검색"
                placeholder={
                  tab === "glossary"
                    ? "용어 검색 · 예) JWT"
                    : "검색어를 입력하세요"
                }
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
            <PageLink
              className="login"
              path={tabById("account").path}
              open={() => navigate("account")}
              aria-current={account ? "page" : undefined}
              aria-label="내 정보"
              title="내 정보"
            >
              <UserIcon aria-hidden="true" />
              <span>{auth.name || auth.userId || "내 정보"}</span>
            </PageLink>
          ) : (
            <button className="login" onClick={() => openLogin(tab)}>
              로그인
            </button>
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
          <Home
            {...{query, change, navigate, pages}}
            posts={catalog.filter((item) => item.stage)}
            articles={results}
            recent={recent[0]}
          />
        ) : tab === "code" && auth.user ? (
          <Suspense fallback={<p role="status">코드 노트를 불러오는 중…</p>}>
            <CodeNotes session={codeSession} memberId={auth.user} />
          </Suspense>
        ) : account ? (
          <Account auth={auth} navigate={navigate} />
        ) : tab === "glossary" ? (
          <Glossary
            edit={(item) => item && show({mode: "server", item})}
            {...{
              id,
              list: pages.missing ? returnToPart : list,
              query,
              filter,
              page,
              change,
              navigate,
              drawer,
              toggle,
              pages,
            }}
          />
        ) : auth.authFetch && (tab === "jobs" || tab === "resume") ? (
          <Suspense fallback={<p role="status">불러오는 중…</p>}>
            <Career
              key={tab}
              stage={filter === "all" ? "전체" : filter}
              onStage={(stage) =>
                change(
                  {filter: stage === "전체" ? "all" : stage},
                  {preserveScroll: true}
                )
              }
              authFetch={auth.authFetch}
              {...{tab, data, update, drawer, toggle, query, navigate}}
            />
          </Suspense>
        ) : (
          <>
            {!learning && (
              <aside className={drawer ? "open" : ""}>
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
                      onClick={() => show({mode: "part"})}
                    >
                      <PlusIcon />
                    </button>
                  )}
                </div>
                {categories.map(category)}
              </aside>
            )}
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
              {(interview || learning) && (
                <PageStatus pages={pages} />
              )}
              {(interview || memoId) && id != null && !current ? (
                <button className="link" onClick={pages.missing ? returnToPart : list}>
                  {pages.missing ? "파트 목록으로" : "목록으로"}
                </button>
              ) : current ? (
                <Reader
                  key={current.id}
                  list={list}
                  bookmark={bookmark(current)}
                  {...theme}
                >
                  <span className={"label tone" + partOf(current).color}>
                    {partOf(current).name}
                  </span>
                  {levelLabel(current)}
                  <h1>{current.title}</h1>
                  {current.server && !current.published && (
                    <small>비공개 · 관리자만 볼 수 있습니다.</small>
                  )}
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
                      <CopyLink
                        title={current.title}
                        path={viewPath({tab: "interview", id: current.id})}
                      />
                    )}
                    {updatePage && current.server && serverItem && (
                      <button onClick={() => show({mode: "server", item: serverItem})}>수정</button>
                    )}
                    {canEdit(current.kind) && (
                      <>
                        <button onClick={() => show({mode: "editor", item: current})}>수정</button>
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
                      관련 글{original.title && " · " + original.title}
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
                  {current.stage &&
                    current.review?.index === 0 &&
                    !view.quiz && (
                      <p className="study-before">
                        {lessonPart?.before}
                      </p>
                    )}
                  {!current.kind && !pages.detail ? null : current.server && !current.outline ? (
                    <ServerBody content={current.content} />
                  ) : current.kind ? (
                    <p className="plain">{current.text}</p>
                  ) : (
                    <LessonBody lesson={current} quiz={view.quiz} />
                  )}
                  {current.stage && (
                    <section
                      className="study-review"
                      aria-label="이해도와 복습"
                    >
                      <strong>답을 보지 않고 설명할 수 있나요?</strong>
                      <p>
                        30초로 핵심을 말한 뒤, 1분 안에 예시와 선택 이유를
                        덧붙여 보세요.
                      </p>
                      {lessonPart && current.review?.index === lessonPart.order.length - 1 && (
                        <p>
                          파트 마무리 질문 ·{" "}
                          {lessonPart.question}
                        </p>
                      )}
                      <div role="group" aria-label="이해도">
                        {Object.entries(intervals).map(([label, days]) => (
                          <button
                            key={label}
                            aria-pressed={ratings[current.id]?.label === label}
                            onClick={() => rate(label)}
                          >
                            {label} · {days}일 뒤
                          </button>
                        ))}
                      </div>
                      {ratings[current.id] && (
                        <p role="status">
                          다음 복습일{" "}
                          {new Date(ratings[current.id].due).toLocaleDateString(
                            "ko-KR"
                          )}
                        </p>
                      )}
                      {view.quiz && pool.some((item) => item !== current) && (
                        <button className="link" onClick={randomQuestion}>
                          다른 랜덤 질문
                        </button>
                      )}
                    </section>
                  )}
                  {previous && (
                    <button
                      className="prev-lesson"
                      onClick={() => read(previous)}
                    >
                      ← 이전 글{previous.title && " · " + previous.title}
                    </button>
                  )}
                  {nextLesson && (
                    <button
                      className="next-lesson"
                      onClick={() => read(nextLesson)}
                    >
                      다음 글{nextLesson.title && " · " + nextLesson.title} →
                    </button>
                  )}
                  {nextPart && current.stage && (
                    <button
                      className="next-lesson"
                      onClick={() => {
                        const posts = personal.filter(
                          (item) => item.part === nextPart.id
                        );
                        change({
                          filter: nextPart.id,
                          id: nextPart.order[0].id,
                          quiz: false,
                          page: pageForIndex(posts.length),
                        });
                      }}
                    >
                      다음 파트 · {nextPart.name} →
                    </button>
                  )}
                </Reader>
              ) : (
                <>
                  {learning ? (
                    <LearningHome
                      {...{data, groups, filter}}
                      select={(filter) => change({filter, page: 1})}
                    />
                  ) : (
                    <div className="hero">
                      <div>
                        <span>{notes ? "MY NOTES" : "INTERVIEW GUIDE"}</span>
                        <h1>{notes ? "내 메모" : "백엔드 기술면접 백과"}</h1>
                        <p>
                          {notes
                            ? "공부하며 떠오른 생각을 가볍게 적어보세요."
                            : `총 ${lessons.length}개 주제 중 ${
                                lessons.filter((item) =>
                                  data.done.includes(item.id)
                                ).length
                              }개 학습 완료`}
                        </p>
                        {auth.user && interview && filter === "all" && (
                          <small>
                            현재 페이지의 글을 서버에서 불러옵니다. 파트를
                            선택하면 해당 파트 전체를 검색할 수 있습니다.
                          </small>
                        )}
                      </div>
                      <img
                        src={process.env.PUBLIC_URL + "/pipeline.svg"}
                        alt=""
                      />
                    </div>
                  )}
                  {!learning && !notes && filter === "all" && (
                    <CoursePicker
                      course={course}
                      done={data.done}
                      pool={pool}
                      random={randomQuestion}
                      read={read}
                      select={(value) =>
                        !auth.user && ["weak", "due"].includes(value)
                          ? promptLogin()
                          : change(
                              {course: value, page: 1},
                              {preserveScroll: true}
                            )
                      }
                    />
                  )}
                  {reviewPart && !query && (
                    <section
                      className="course-picker"
                      aria-label="카테고리 복습"
                    >
                      <div className="line">
                        <strong>핵심 복습 → 실무 적용 → 심화</strong>
                        <small>
                          {
                            reviewPart.order.filter((item) =>
                              data.done.includes(item.id)
                            ).length
                          }
                          {" / "}
                          {reviewPart.order.length} 완료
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
                        : learning
                        ? group.name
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
                  {!results.length && !pages.loading && !pages.error &&
                    !(notes && (memos.error || memos.loading)) && (
                      <p className="empty">
                        {query
                          ? "검색 결과가 없습니다."
                          : learning
                          ? {
                              all: "기술면접 백과에서 글을 읽어 보세요.",
                              saved: "북마크한 학습 글이 없습니다.",
                              due: "오늘 복습할 글이 없습니다.",
                              weak: "이해도를 모름이나 애매함으로 표시한 글이 여기에 모여요.",
                            }[filter]
                          : course === "due"
                          ? "오늘 복습할 글이 없습니다."
                          : course === "weak"
                          ? "다시 볼 글이 없습니다."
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
      {modal?.mode === "login" && (
        <Dialog
          title="나만의 학습 공간을 만들어보세요"
          close={() => show(null)}
        >
          <p>
            로그인하면 글을 저장하고, 면접 질문을 복습하고, 나만의 메모를 작성할
            수 있어요.
          </p>
          <div className="actions">
            <button
              className="primary"
              onClick={() => openLogin(modal.returnTab)}
            >
              로그인하기
            </button>
            <button onClick={() => openLogin(modal.returnTab, true)}>
              회원가입
            </button>
          </div>
        </Dialog>
      )}
      {modal?.mode === "pending" && <Dialog title="메모 처리 중…" />}
      {modal?.mode === "part" && (
        <Dialog title="공부 파트 추가" close={() => show(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("folder") ?? ""
              ).trim();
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
      {modal?.mode === "server" && updatePage && (
        <ServerEditor
          item={modal.item}
          close={() => show(null)}
          save={async (fields) => {
            await updatePage(modal.item, fields);
            if (isCurrent()) show(null);
          }}
        />
      )}
      {modal?.mode === "editor" && canEdit(modal.item.kind) && (
        <Editor
          item={modal.item}
          categoryIds={categoryIds}
          parts={modal.item.kind === "notes" ? noteFolders : folders}
          save={save}
          close={() => show(null)}
        />
      )}
    </>
  );
}
