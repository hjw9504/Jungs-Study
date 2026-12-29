import Pagination, {paginate} from "./Pagination";
import { ArrowRightIcon, BookOpenIcon, XMarkIcon } from "@heroicons/react/24/outline";
import {viewPath, partPath} from "../../app/routes";
import type {ChangeView, Navigate} from "./types";
import type {useStudyPages} from "./studyPages";
import {useVisiblePages} from "./studyPages";
import {PageStatus, ServerBody} from "./ServerPage";
import {CopyLink, PageLink} from "./PageLink";
import { terms } from "./data/glossary";
import { lessons, parts } from "./library";
import "../../styles/glossary.css";

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s./_-]/g, "");
}

function termEntries() {
  const byId = new Map(lessons.map(lesson => [lesson.id, lesson]));
  return terms.flatMap(term => {
    const lesson = byId.get(term.lessonId);
    return lesson ? [{
      ...term, lesson,
      names: [term.name, term.english, term.short].map(normalize),
      aliases: normalize(term.aliases), description: "",
    }] : [];
  }).sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

function rank(term: ReturnType<typeof termEntries>[number], search: string) {
  if (!search || term.names.includes(search)) return 0;
  if (term.names.some(name => name.startsWith(search))) return 1;
  if (term.names.some(name => name.includes(search)) || term.aliases.includes(search)) return 2;
  return term.description.includes(search) ? 3 : -1;
}

type Pages = ReturnType<typeof useStudyPages>;
type Entry = ReturnType<typeof termEntries>[number] & {server?: Pages["detail"]};

function serverTerm(local: Entry, row?: Pages["detail"]): Entry {
  if (!row) return local;
  const {english, short, aliases} = row.content;
  const entry = {
    ...local, name: row.title, server: row,
    english: typeof english === "string" ? english : local.english || row.tags[0] || "",
    short: typeof short === "string" ? short : local.short || row.tags[1] || "",
    aliases: typeof aliases === "string" ? normalize(aliases) : local.aliases,
    description: normalize([row.summary, ...row.tags, row.text].join(" ")),
  };
  entry.names = [entry.name, entry.english, entry.short].map(normalize);
  return entry;
}

export function searchTerms(query: string, remote: Map<number, ReturnType<typeof useStudyPages>["detail"]>) {
  const search = normalize(query);
  return termEntries().map(local => {
    const entry = serverTerm(local, remote?.get(local.pageId));
    return {entry, rank: rank(entry, search)};
  })
    .filter(match => match.rank >= 0)
    .sort((a, b) => a.rank - b.rank);
}

export default function Glossary({edit, id, list, query, filter, page, change, navigate, drawer, toggle, pages}: {
  edit: (row: Pages["detail"]) => void; id: string | number | null; list: () => void;
  query: string; filter: string; page: number; change: ChangeView; navigate: Navigate;
  drawer: boolean; toggle: (open: boolean) => void; pages: Pages;
}) {
  const local = termEntries().find(entry => entry.pageId === id);
  const detail = local && serverTerm(local, pages.detail);
  const lessonsById = pages.knownPages();
  const matches = searchTerms(query, pages.knownTerms()).filter(({entry}) => pages.available(entry.pageId, entry.lesson.part));
  const results = matches.filter(({entry}) => filter === "all" || entry.lesson.part === filter);
  const pagination = paginate(results, page);
  useVisiblePages(pages.loadVisible, detail ? [] : pagination.items.map(({entry}) => entry.pageId));
  const categories = [{id: "all", name: "전체 용어", icon: BookOpenIcon, color: undefined as number | undefined}, ...parts];
  const selected = categories.find(item => item.id === filter) ?? categories[0];
  function renderBody(entry: Entry) {
    const row = detail ? pages.detail : entry.server;
    if (row) return <>
      {!row.published && <small>비공개 · 관리자만 볼 수 있습니다.</small>}
      {detail ? <ServerBody content={row.content} /> :
        <p>{row.summary || (typeof row.content.definition === "string" ? row.content.definition : "상세 보기")}</p>}
    </>;
    return null;
  }
  return (
    <>
      <aside aria-label="용어 분류" className={drawer ? "open" : ""}>
        <div className="line">용어 분류
          <button className="mobile" aria-label="닫기" onClick={() => toggle(false)}><XMarkIcon /></button>
        </div>
        {categories.map(({id, name, icon: Icon, color}) => {
          const path = partPath("glossary", id) || "/glossary";
          return (
            <PageLink key={id} path={path}
              className={id === filter ? "on" : color == null ? "" : "tone" + color}
              aria-current={id === filter ? "true" : undefined}
              open={() => change({filter: id, page: 1, id: null}, {preserveScroll: true})}>
              <Icon />{name}
              <small>{id === "all" ? matches.length : matches.filter(({entry}) => entry.lesson.part === id).length}</small>
            </PageLink>
          );
        })}
      </aside>
      <main className="glossary">
        <PageStatus pages={pages} />
        {detail ? (
          <div className="line term-tools">
            <button className="link" onClick={list}>← {pages.missing ? "파트 목록으로" : "목록으로"}</button>
            {pages.update && pages.detail && (
              <button onClick={() => edit(pages.detail)}>수정</button>
            )}
            {!pages.missing && <CopyLink title={detail.name} path={viewPath({tab: "glossary", id})} />}
          </div>
        ) : (
          <>
            <h1>개발자 필수 용어</h1>
            <p>상단에서 한글, 영문, 약어로 검색하세요. 용어마다 실무 예시와 관련 글을 함께 볼 수 있습니다.</p>
            <div className="line glossary-heading">
              <h2 aria-live="polite">{selected.name} <em>{results.length}</em></h2>
              {(query || filter !== "all") && (
                <button onClick={() => change({filter: "all", query: "", page: 1})}>전체 보기</button>
              )}
            </div>
          </>
        )}
        {!pages.missing && (detail ? [{entry: detail}] : pagination.items).filter(({entry}) => entry.name).map(({entry}) => (
          <article key={entry.pageId}>
            {detail ? (
              <h1>{entry.name}{entry.short && " (" + entry.short + ")"}</h1>
            ) : (
              <h3>
                <PageLink path={viewPath({tab: "glossary", id: entry.pageId})}
                  open={() => change({id: entry.pageId})}>
                  {entry.short && <span>{entry.short}</span>}{entry.name}
                </PageLink>
              </h3>
            )}
            <p lang="en">{entry.english}</p>
            {renderBody(entry)}
            <button onClick={() => navigate("interview", "all", entry.lessonId)}>
              {lessonsById.get(entry.lessonId)?.title || entry.lesson.title || "관련 글 보기"}<ArrowRightIcon />
            </button>
          </article>
        ))}
        {!detail && !results.length && !pages.loading && !pages.error && <p className="empty">일치하는 용어가 없습니다. 다른 검색어나 분류를 선택하세요.</p>}
        {!detail && <Pagination pagination={pagination} change={change} />}
      </main>
    </>
  );
}
