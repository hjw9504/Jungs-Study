import {useCallback, useEffect, useMemo, useReducer, useState} from "react";
import type {Auth} from "../auth/auth";
import {apiFetch} from "../auth/apiFetch";
import type {Lab, StudyView, StudyItem} from "./types";
import {registerStudyRoutes, routeAt, serverIdentity} from "../../app/routes";
import {createPagedLists, listPath, readPage} from "./pagedLists";
import {pageSize} from "./Pagination";
import {parts, lessons, setLessons, sheet} from "./library";
import {terms} from "./data/glossary";
import {pageLinks} from "./data/pageLinks";

// Stable API identifiers, independent of the order of the sidebar.
export const categoryIds = new Map([
  ["sec-start", 1], ["sec-algo", 2], ["sec-cs", 3], ["sec-jvm", 4],
  ["sec-net", 5], ["sec-db", 6], ["sec-spring", 7], ["sec-test", 8],
  ["sec-auth", 9], ["sec-cache", 10], ["sec-msg", 11], ["sec-k8s", 12],
  ["sec-obs", 13], ["sec-ops", 14], ["sec-msa", 15], ["sec-arch", 16],
  ["sec-ai", 17], ["sec-practice", 18], ["matrix", 19], ["sec-frontend", 20],
]);
const partIds = new Map([...categoryIds].map(([part, number]) => [number, part]));
const byPage = new Map<number, typeof sheet>();
const byId = new Map<string, typeof sheet>();
const glossaryIds = new Map<number, string>();
const sources = new Map<number, number>();
const publicCategories = new Map<string, ServerItem[]>();
let publicUntil = 0;
const base = "/api/study-page";
const invalid = "학습 페이지 응답을 확인할 수 없습니다.";
const ttl = 5 * 60 * 1000;

type PageFetch = (url: string, options: RequestInit) => Promise<Pick<Response, "ok" | "json"> & {status?: number}>;

async function request(authFetch: PageFetch | undefined, suffix: string, input?: object, method = "POST") {
  if (input && !authFetch) throw Error("로그인 상태를 확인해 주세요.");
  const options = input
    ? {method, headers: {"Content-Type": "application/json"}, body: JSON.stringify(input)}
    : {method: "GET"};
  const send: PageFetch = authFetch ?? ((path, init) => apiFetch(path, {...init, credentials: "omit"}));
  const response = await send(base + suffix, {...options, cache: "no-store"}).catch(() => {
    throw Error("학습 서버에 연결할 수 없습니다.");
  });
  const json = await response.json().catch((): null => null);
  const code = json?.error_code ?? json?.errorCode;
  if (response.status === 404 || code === 101) {
    if (!input && suffix.startsWith("/")) return null;
    throw Error(method === "PUT" ? "수정할 학습 페이지를 찾을 수 없습니다." : "학습 페이지 API를 찾을 수 없습니다.");
  }
  if (response.status === 401 || response.status === 403 || code === 150) throw Error("학습 페이지 접근 권한을 확인해 주세요.");
  if (response.ok && json == null) throw Error(invalid);
  if (!response.ok || code !== 0) throw Error("학습 페이지 요청에 실패했습니다.");
  const result = json.result_data ?? json.resultData;
  if (result == null) throw Error(invalid);
  return result;
}

interface PageResponse {
  page_id?: number; pageId?: number;
  category_id?: number; categoryId?: number;
  isPublished?: boolean; is_published?: boolean;
  title: string; content?: PageContent;
  tags?: unknown; summary?: unknown; created_at?: string; createdAt?: string;
}

export interface PageContent {
  [key: string]: unknown;
  sourcePageId?: number; html?: string; text?: string; definition?: string;
  pageType?: string; question?: string; answer?: string; sample?: string;
  sections?: string[]; highlights?: string[]; blocks?: (string | {code?: string; text?: string})[];
}

export type ServerItem = NonNullable<ReturnType<typeof normalize>>;
export type PageEdit = {title: string; content: unknown; summary?: unknown; tags?: unknown};

function normalize(row: PageResponse, admin: boolean, list = false) {
  const pageId = row?.page_id ?? row?.pageId;
  const categoryId = row?.category_id ?? row?.categoryId;
  const part = categoryId != null ? partIds.get(categoryId) : undefined;
  const published = row?.isPublished ?? row?.is_published;
  if (pageId == null || !Number.isSafeInteger(pageId) || pageId < 1 || !part || typeof row.title !== "string" ||
      typeof published !== "boolean" || (!list && row.content == null)) throw Error(invalid);
  if (!published && !admin) return null;
  const original = byPage.get(pageId);
  const expectedPart = original?.part ?? glossaryIds.get(pageId);
  if (expectedPart && expectedPart !== part) throw Error("페이지의 공부 파트가 일치하지 않습니다.");
  const hasContent = row.content != null;
  const content = row.content ?? {};
  const source = sources.get(pageId);
  if (source && content.sourcePageId != null && content.sourcePageId !== source) throw Error(invalid);
  const text = !hasContent ? "" : typeof content === "string" ? content :
    [content.text, content.definition, content.example, content.question, content.answer, content.sample,
      ...(Array.isArray(content.sections) ? content.sections : [])].filter(x => typeof x === "string").join(" ")
      || JSON.stringify(content);
  return {
    id: original?.id ?? "server:" + part + ":" + pageId,
    pageId, part, title: row.title, published, server: true, hasContent, content, text,
    originalTags: row.tags ?? null, originalSummary: row.summary ?? null,
    summary: typeof row.summary === "string" ? row.summary : "",
    tags: Array.isArray(row.tags) ? row.tags.filter(tag => typeof tag === "string") : [],
    date: row.created_at ?? row.createdAt,
  };
}

// Build bookmarks, deep links and search from published pages only, before routing.
export function indexCatalog(rows: PageResponse[]) {
  const topics = new Map<string, typeof sheet>();
  const glossary: typeof terms = [];
  const seen = new Set<number>();
  for (const row of rows) {
    if (!(row?.isPublished ?? row?.is_published)) continue;
    const page = row.page_id ?? row.pageId;
    const link = page != null ? pageLinks.get(page) : undefined;
    const c: PageContent | undefined = row.content ?? (link && {...link});
    if (!c || !["INTERVIEW", "MATRIX", "GLOSSARY"].includes(c.pageType ?? "")) continue;
    const item = normalize(row, false, true);
    if (!item || seen.has(item.pageId)) throw Error(invalid);
    seen.add(item.pageId);
    const {pageId, part, title, tags} = item;
    const sourcePageId = c.sourcePageId ?? pageId;
    if (!Number.isSafeInteger(sourcePageId) || sourcePageId <= 0) throw Error(invalid);
    if (c.pageType === "GLOSSARY") {
      if (typeof c.lessonId !== "string") throw Error(invalid);
      glossary.push({pageId, sourcePageId, lessonId: c.lessonId, name: title,
        english: String(c.english ?? tags[0] ?? ""), short: String(c.short ?? tags[1] ?? ""), aliases: String(c.aliases ?? "")});
    } else {
      if (typeof c.id !== "string" || topics.has(c.id)) throw Error(invalid);
      const examples = Array.isArray(c.examples) ? c.examples.filter(isLab) : [];
      topics.set(c.id, {id: c.id, pageId, sourcePageId, part, title, tags, text: "",
        summary: item.summary, hasLabs: item.hasContent ? examples.length > 0 : !!link?.hasLabs, searchText: examples.map(lab => lab.code).join(" ")});
    }
  }
  setLessons(topics);
  for (const item of [...lessons, sheet]) {
    byId.set(item.id, item);
    byPage.set(item.pageId, item);
    sources.set(item.pageId, item.sourcePageId);
  }
  terms.splice(0, terms.length);
  for (const term of glossary) {
    const lesson = byId.get(term.lessonId);
    if (!lesson) continue;
    glossaryIds.set(term.pageId, lesson.part);
    sources.set(term.pageId, term.sourcePageId);
    terms.push(term);
  }
  registerStudyRoutes();
}

let pendingCatalog: Promise<void> | undefined;
export function loadCatalog() {
  if (!pendingCatalog) pendingCatalog = fetchCatalog().finally(() => { pendingCatalog = undefined; });
  return pendingCatalog;
}

function batch(data: unknown, page: number, size: number, admin: boolean, category?: number) {
  const {rows, last} = readPage(data, page, size);
  const items = (rows as PageResponse[]).flatMap(row => {
    const part = row?.category_id ?? row?.categoryId;
    if (category && part !== category) throw Error(invalid);
    if (part === 21) return []; // standalone guide
    const item = normalize(row, admin, true);
    return item ? [item] : [];
  });
  return {items, last, until: Date.now() + ttl};
}

let firstPage: ReturnType<typeof batch> | undefined;

// Only route IDs and the reading order are known before the server returns each summary.
function courseRoutes() {
  const categories = new Map<string, number | undefined>([["matrix", 19]]);
  for (const part of parts) {
    for (const {id} of part.order) categories.set(id, categoryIds.get(part.id));
  }
  return [...pageLinks].map(([pageId, link]) => ({
    pageId, categoryId: categories.get(link.id ?? link.lessonId ?? ""), title: "", isPublished: true,
  }));
}

// A deep link can be the first screen, including after an OAuth redirect.
// Register canonical IDs before the router or history captures a temporary server ID.
let pagedCatalog = false;
export function prepareStudyDetail(path: string) {
  if (sheet || !/\/[1-9]\d*\/?$/.test(path) || !routeAt(path)?.public) return;
  indexCatalog(courseRoutes());
  pagedCatalog = true;
}

async function fetchCatalog() {
  const rows = await request(undefined, listPath());
  if (!Array.isArray(rows)) {
    readPage(rows, 0, pageSize);
    indexCatalog(courseRoutes());
    firstPage = batch(rows, 0, pageSize, false);
    pagedCatalog = true;
    publicCategories.clear();
    return;
  }
  pagedCatalog = false;
  firstPage = undefined;
  indexCatalog(rows);
  const categories = new Map<string, ServerItem[]>();
  for (const row of rows) {
    const category = row?.category_id ?? row?.categoryId;
    if (!category || !partIds.has(category)) continue;
    const item = normalize(row, false, true);
    if (!item) continue;
    const key = "?categoryId=" + category;
    const group = categories.get(key) ?? [];
    group.push(item);
    categories.set(key, group);
  }
  publicCategories.clear();
  categories.forEach((items, key) => publicCategories.set(key, items));
  publicUntil = Date.now() + ttl;
}

function trimCache<T>(entries: Map<string, T>) {
  if (entries.size <= 48) return;
  const oldest = entries.keys().next();
  if (!oldest.done) entries.delete(oldest.value);
}

// One cache per dashboard and role. No private response goes to localStorage.
export function createStudyPages(authFetch: PageFetch | undefined, admin: boolean, ready = !!sheet) {
  const lists = ready && pagedCatalog ? createPagedLists(!admin ? firstPage : undefined,
    async (path, page, size, category) => batch(await request(authFetch, path), page, size, admin, category)) : null;
  const cache = new Map<string, {value: ServerItem | ServerItem[] | null; until: number}>();
  if (ready && !admin && Date.now() < publicUntil) {
    publicCategories.forEach((rows, key) => cache.set(key, {value: rows, until: publicUntil}));
  }
  const pending = new Map<string, Promise<void>>();
  const errors = new Map<string, string>();
  function put(key: string, value: ServerItem | ServerItem[] | null) {
    cache.delete(key);
    cache.set(key, {value, until: Date.now() + ttl});
    trimCache(cache);
  }
  function get(key: `/${number}`): ServerItem | null | undefined;
  function get(key: `?categoryId=${number}`): ServerItem[] | undefined;
  function get(key: string): ServerItem | ServerItem[] | null | undefined;
  function get(key: string) {
    const entry = cache.get(key);
    return entry && entry.until > Date.now() ? entry.value : undefined;
  }
  function loadDetail(key: string, categoryKey: string, pageId: number) {
    const category = pending.get(categoryKey);
    if (!category) return load(key);
    return category.then(() => {
      const rows = get(categoryKey);
      if (!Array.isArray(rows) || !rows.some(row => row.pageId === pageId && row.hasContent)) return load(key);
    });
  }
  function load(key: string) {
    const existing = pending.get(key);
    if (existing) return existing;
    errors.delete(key);
    const task = request(authFetch, key).then(result => {
      if (pending.get(key) !== task) return;
      if (key.startsWith("?")) {
        if (!Array.isArray(result)) throw Error(invalid);
        const rows = result.map(row => normalize(row, admin, true)).filter((row): row is ServerItem => row !== null);
        if (rows.some(row => key !== "?categoryId=" + categoryIds.get(row.part))) throw Error(invalid);
        put(key, rows);
      } else {
        const row = result === null ? null : normalize(result, admin);
        if (row && key !== "/" + row.pageId) throw Error(invalid);
        put(key, row);
      }
    }).catch(error => {
      if (pending.get(key) === task) {
        errors.set(key, error.message);
        trimCache(errors);
      }
    }).finally(() => {
      if (pending.get(key) === task) pending.delete(key);
    });
    pending.set(key, task);
    return task;
  }
  async function create(item: Pick<StudyItem, "part" | "text" | "title" | "published">) {
    const category = categoryIds.get(item.part);
    if (!admin || !category) throw Error("관리자와 공부 파트를 확인해 주세요.");
    const row = normalize(await request(authFetch, "", {
      category_id: category, title: item.title, content: {blocks: [{text: item.text}]},
      summary: item.text.trim().slice(0, 160), tags: [], is_published: !!item.published,
    }), admin);
    if (!row || row.part !== item.part || glossaryIds.has(row.pageId)) throw Error(invalid);
    return cacheSaved(row);
  }
  async function update(item: {server: boolean; pageId: number; part: string}, {title, content, summary, tags}: PageEdit) {
    if (!admin) throw Error("관리자만 글을 수정할 수 있습니다.");
    if (!item.server || !Number.isSafeInteger(item.pageId) || item.pageId < 1 ||
        !title?.trim() || title.trim().length > 255 || content == null) throw Error(invalid);
    const result = await request(authFetch, "/" + item.pageId, {
      title: title.trim(), content, summary, tags,
    }, "PUT");
    const row = normalize(result, admin);
    if (!row || row.pageId !== item.pageId || row.part !== item.part) throw Error(invalid);
    return cacheSaved(row);
  }
  function cacheSaved(row: ServerItem) {
    const key = "?categoryId=" + categoryIds.get(row.part);
    const detailKey = "/" + row.pageId;
    publicUntil = 0;
    if (firstPage) firstPage.until = 0;
    lists?.clear();
    // Reads started before the write must not overwrite the saved version.
    pending.delete(key);
    pending.delete(detailKey);
    errors.delete(key);
    errors.delete(detailKey);
    const previous = get(key);
    if (Array.isArray(previous)) {
      const index = previous.findIndex(item => item.pageId === row.pageId);
      const rows = previous.slice();
      if (index < 0) rows.unshift(row);
      else rows[index] = row;
      put(key, rows);
    }
    put(detailKey, row);
    return row;
  }
  // Keep private responses scoped to the current dashboard.
  function knownPages(glossary?: false): Map<string, ServerItem>;
  function knownPages(glossary: true): Map<number, ServerItem>;
  function knownPages(glossary = false) {
    const items = new Map<string | number, ServerItem>();
    if (lists) {
      for (const row of lists.snapshot().rows.values()) {
        if (glossaryIds.has(row.pageId) === glossary) items.set(glossary ? row.pageId : row.id, row);
      }
    }
    for (const key of cache.keys()) {
      const value = get(key);
      if (!value) continue;
      for (const row of Array.isArray(value) ? value : [value]) {
        if (glossaryIds.has(row.pageId) !== glossary) continue;
        const id = glossary ? row.pageId : row.id;
        if (row.hasContent || !items.get(id)?.hasContent) items.set(id, row);
      }
    }
    return items;
  }
  return {lists, get, load, loadDetail, errors, create, update, knownPages};
}

export function useStudyPages(auth: Pick<Auth, "authFetch" | "isAdmin">, {tab, filter, id, query, course, page}: Pick<StudyView, "tab" | "filter" | "id" | "query" | "course" | "page">) {
  const {authFetch, isAdmin} = auth;
  const ready = !!sheet;
  const store = useMemo(() => createStudyPages(authFetch, isAdmin, ready), [authFetch, isAdmin, ready]);
  const [, redraw] = useReducer(x => x + 1, 0);
  const saved = tab === "interview" ? serverIdentity(id) : null;
  const item = tab === "interview" && typeof id === "string" ? byId.get(id) : null;
  const pageId = item?.pageId ?? (saved ? saved.pageId : tab === "glossary" && typeof id === "number" ? id : null);
  const part = item?.part ?? saved?.part ?? (tab === "glossary" && typeof id === "number" ? glossaryIds.get(id) : filter);
  const category = part ? categoryIds.get(part) : undefined;
  const categoryKey = category && "?categoryId=" + category;
  const rows = categoryKey ? store.get(categoryKey) : undefined;
  const cached = Array.isArray(rows) ? rows.find(row => row.pageId === pageId && row.hasContent) : undefined;
  const key = pageId ? "/" + pageId :
    !store.lists && (tab === "interview" || tab === "glossary") && id == null && category ? categoryKey : null;
  // A cached null is an explicit 404, not a cache miss.
  const entry = key ? store.get(key) : undefined;
  const value = entry === undefined ? cached : entry;
  const needed = ready && !!key && value === undefined;
  useEffect(() => {
    if (!needed || !key) return;
    let active = true;
    const task = pageId && categoryKey ? store.loadDetail(key, categoryKey, pageId) : store.load(key);
    task.then(() => { if (active) redraw(); });
    return () => { active = false; };
  }, [store, key, needed, categoryKey, pageId]);
  const [retryCount, retryLists] = useReducer(x => x + 1, 0);
  const [status, setStatus] = useState<{loading: boolean; error?: string}>({loading: false});
  const snapshot = store.lists?.snapshot();
  const searchCached = snapshot?.complete.has(undefined) || snapshot?.complete.has(category);
  const searching = id == null && (query.trim() !== "" || course === "mock") &&
    ["home", "interview", "glossary", "learning"].includes(tab);

  useEffect(() => {
    const lists = store.lists;
    if (!lists) return;
    if (!searching || searchCached) {
      setStatus({loading: false});
      return;
    }
    let active = true;
    setStatus({loading: true});
    const timer = setTimeout(() => {
      lists.ensure(category, undefined, () => active).then(
        () => { if (active) setStatus({loading: false}); },
        error => { if (active) setStatus({loading: false, error: error.message}); }
      );
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [store, searching, searchCached, category, tab, query, course, page, filter, retryCount]);
  const loadVisible = useCallback(async (ids: number[], active: () => boolean) => {
    const lists = store.lists;
    if (lists) {
      const groups = new Map<number, number[]>();
      for (const id of ids) {
        const part = byPage.get(id)?.part ?? glossaryIds.get(id);
        const category = part && categoryIds.get(part);
        if (category) groups.set(category, [...(groups.get(category) ?? []), id]);
      }
      setStatus({loading: true});
      // Show each category as it arrives, even if another category fails.
      const results = await Promise.allSettled([...groups].map(async ([category, ids]) => {
        await lists.ensure(category, ids, active);
        if (groups.size > 1 && active()) redraw();
      }));
      const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (active()) setStatus({loading: false, error: failed?.reason.message});
      return;
    }
    const keys = new Set<string>();
    for (const id of ids) {
      const part = byPage.get(id)?.part ?? glossaryIds.get(id);
      if (!part) continue;
      const key = "?categoryId=" + categoryIds.get(part);
      if (store.get(key) === undefined) keys.add(key);
    }
    if (!keys.size) return;
    await Promise.all([...keys].map(store.load));
    redraw();
  }, [store]);
  const loadQuestion = useCallback(async (pageId: number) => {
    const key = "/" + pageId;
    if (store.get(key) === undefined) await store.load(key);
    redraw();
  }, [store]);
  const detail = pageId && value && !Array.isArray(value) ? value : null;
  const mismatch = detail && (detail.pageId !== pageId || (category && detail.part !== part));
  const error = mismatch ? "페이지의 공부 파트가 일치하지 않습니다." :
    needed ? store.errors.get(key) : pageId && value === null ? "학습 글을 찾을 수 없습니다." : null;
  return {
    available: (pageId: number, part: string) => {
      if (!snapshot || snapshot.rows.has(pageId)) return true;
      return !snapshot.complete.has(undefined) && !snapshot.complete.has(categoryIds.get(part));
    },
    loadVisible: useMemo(() => !key && !(store.lists && searching)
      ? {
          load: loadVisible, lists: store.lists, retryCount,
          clearStatus: () => setStatus(current => current.loading || current.error ? {loading: false} : current),
        }
      : null, [key, store, searching, loadVisible, retryCount]),
    loadQuestion,
    knownPages: store.knownPages,
    knownTerms: () => store.knownPages(true),
    missing: !!pageId && value === null,
    detail: mismatch ? null : detail,
    loading: key ? needed && !error : status.loading, error: key ? error : status.error,
    retry() { if (!key) return retryLists(); store.load(key).then(redraw); redraw(); },
    create: store.create,
    update: isAdmin ? store.update : null,
  };
}

// Load only the categories represented on the visible page.
export function useVisiblePages(loadVisible: ReturnType<typeof useStudyPages>["loadVisible"], pages: (number | undefined)[]) {
  const ids = [...new Set(pages.filter(Boolean))].sort().join(",");
  // IDs can stay unchanged when the summaries expire between renders.
  const rows = loadVisible?.lists?.snapshot().rows;
  const missing = !!rows && pages.some(id => id && !rows.has(id));
  useEffect(() => {
    if (!loadVisible || !ids) return;
    if (loadVisible.lists && !missing) {
      loadVisible.clearStatus();
      return;
    }
    let active = true;
    const timer = setTimeout(() => loadVisible.load(ids.split(",").map(Number), () => active), loadVisible.lists ? 0 : 200);
    return () => { active = false; clearTimeout(timer); };
  }, [loadVisible, ids, missing]);
}

export async function loadGuide(authFetch: PageFetch | undefined) {
  const row = await request(authFetch, "/297");
  const html = row?.content?.html;
  if (!(row?.isPublished ?? row?.is_published) || row.content.pageType !== "GUIDE" ||
      typeof html !== "string") throw Error(invalid);
  // This historical document runs its own scripts. Only run the reviewed V5 bytes.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  if (hash !== "d382d89a290a44a51e99090d90aaafd25d017268591e26e849ae156a3794c00d") throw Error(invalid);
  return html;
}

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === "string");
const reference = (value: unknown): value is string[] =>
  strings(value) && value.length === 2 && /^https:\/\//i.test(value[1]);

function isLab(value: unknown): value is Lab {
  if (!value || typeof value !== "object") return false;
  const lab = value as Partial<Lab>;
  return [lab.name, lab.lang, lab.code, lab.check].every(x => typeof x === "string") &&
    [lab.request, lab.browser].every(x => x == null || typeof x === "string") &&
    Array.isArray(lab.flow) && lab.flow.every(row => strings(row) && row.length === 3) &&
    strings(lab.labels) && lab.labels.length === lab.flow.length &&
    Array.isArray(lab.refs) && lab.refs.every(reference);
}

export function mergeLesson(local: StudyItem, row: ServerItem): StudyItem {
  const c = row.content;
  const merged = {...local, ...row};
  if (c.sourcePageId !== local.sourcePageId) return merged;
  const sections = strings(c.sections) && c.sections.length === 3 ? c.sections : undefined;
  const html = !sections && typeof c.html === "string" ? c.html : undefined;
  if (!sections && !html) return merged;
  const examples = Array.isArray(c.examples) ? c.examples.filter(isLab) : [];
  const question = typeof c.question === "string" ? c.question : undefined;
  const answer = typeof c.answer === "string" ? c.answer : undefined;
  // Older pages store the exercise after the answer, or as the entire Q&A.
  const exercise = answer?.match(/\n\n예시로 이해하기\n([^\n]+)\n([^\n]+)\n\n([^\n]+)\n([^\n]+)$/);
  const standalone = html && question && !exercise ? answer?.match(/^([^\n]+)\n\n([^\n]+)\n([^\n]+)$/) : null;
  const walkthrough = exercise
    ? {scene: exercise[1], why: exercise[2], question: exercise[3], answer: exercise[4]}
    : standalone && question ? {scene: question, why: standalone[1], question: standalone[2], answer: standalone[3]} : undefined;
  return {
    ...merged, outline: true, html, sections, examples, walkthrough,
    question: standalone ? undefined : question,
    answer: standalone ? undefined : exercise ? answer?.slice(0, exercise.index) : answer,
    highlights: strings(c.highlights) && c.highlights.length === 3 ? c.highlights : undefined,
    sample: typeof c.sample === "string" ? c.sample : undefined,
    ref: reference(c.ref) ? c.ref : undefined,
    searchText: [local.searchText, ...examples.flatMap(lab => [lab.name, lab.code, lab.check, ...lab.flow.flat()])].join(" "),
  };
}
