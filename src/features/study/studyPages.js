import {useCallback, useEffect, useMemo, useReducer} from "react";
import {serverIdentity} from "../../app/routes";
import {lessons, sheet} from "./library";
import {terms} from "./data/glossary";

// Stable API identifiers, independent of the order of the sidebar.
export const categoryIds = new Map([
  ["sec-start", 1], ["sec-algo", 2], ["sec-cs", 3], ["sec-jvm", 4],
  ["sec-net", 5], ["sec-db", 6], ["sec-spring", 7], ["sec-test", 8],
  ["sec-auth", 9], ["sec-cache", 10], ["sec-msg", 11], ["sec-k8s", 12],
  ["sec-obs", 13], ["sec-ops", 14], ["sec-msa", 15], ["sec-arch", 16],
  ["sec-ai", 17], ["sec-practice", 18], ["matrix", 19],
]);
const partIds = new Map([...categoryIds].map(([part, number]) => [number, part]));
const bundled = [...lessons, sheet];
const byPage = new Map(bundled.map(item => [item.pageId, item]));
const byId = new Map(bundled.map(item => [item.id, item]));
const glossaryIds = new Map(terms.map(term => [term.pageId, byId.get(term.lessonId).part]));
const sources = new Map([...bundled, ...terms].map(item => [item.pageId, item.sourcePageId]));
const base = "/api/study-page";
const invalid = "학습 페이지 응답을 확인할 수 없습니다.";
const ttl = 5 * 60 * 1000;

async function request(authFetch, suffix, input, method = "POST") {
  const options = input
    ? {method, headers: {"Content-Type": "application/json"}, body: JSON.stringify(input)}
    : {method: "GET"};
  const response = await authFetch(base + suffix, {...options, cache: "no-store"}).catch(() => {
    throw Error("학습 서버에 연결할 수 없습니다.");
  });
  const json = await response.json().catch(() => null);
  const code = json?.error_code ?? json?.errorCode;
  if (response.status === 404 || code === 101) {
    if (!input && suffix.startsWith("/")) return null;
    throw Error(method === "PUT" ? "수정할 학습 페이지를 찾을 수 없습니다." : "학습 페이지 API를 찾을 수 없습니다.");
  }
  if ([401, 403].includes(response.status) || code === 150) throw Error("학습 페이지 접근 권한을 확인해 주세요.");
  if (!response.ok || code !== 0) throw Error("학습 페이지 요청에 실패했습니다.");
  const result = json.result_data ?? json.resultData;
  if (result == null) throw Error(invalid);
  return result;
}

function normalize(row, admin) {
  const pageId = row?.page_id ?? row?.pageId;
  const part = partIds.get(row?.category_id ?? row?.categoryId);
  const published = row?.isPublished ?? row?.is_published;
  if (!Number.isSafeInteger(pageId) || pageId < 1 || !part || typeof row.title !== "string" ||
      typeof published !== "boolean" || row.content == null) throw Error(invalid);
  if (!published && !admin) return null;
  const original = byPage.get(pageId);
  const expectedPart = original?.part ?? glossaryIds.get(pageId);
  if (expectedPart && expectedPart !== part) throw Error("페이지의 공부 파트가 일치하지 않습니다.");
  const content = row.content;
  const source = sources.get(pageId);
  if (source && content.sourcePageId != null && content.sourcePageId !== source) throw Error(invalid);
  const text = typeof content === "string" ? content :
    [content.text, content.definition, content.example, content.question, content.answer, content.sample,
      ...(Array.isArray(content.sections) ? content.sections : [])].filter(x => typeof x === "string").join(" ")
      || JSON.stringify(content);
  return {
    id: original?.id ?? "server:" + part + ":" + pageId,
    pageId, part, title: row.title, published, server: true, content, text,
    originalTags: row.tags ?? null, originalSummary: row.summary ?? null,
    summary: typeof row.summary === "string" ? row.summary : "",
    tags: Array.isArray(row.tags) ? row.tags.filter(tag => typeof tag === "string") : [],
    date: row.created_at ?? row.createdAt,
  };
}

// One cache per authenticated dashboard and role. No private response goes to localStorage.
export function createStudyPages(authFetch, admin) {
  const cache = new Map();
  const pending = new Map();
  const errors = new Map();
  function put(key, value) {
    cache.delete(key);
    cache.set(key, {value, until: Date.now() + ttl});
    if (cache.size > 48) cache.delete(cache.keys().next().value);
  }
  function get(key) {
    const entry = cache.get(key);
    return entry && entry.until > Date.now() ? entry.value : undefined;
  }
  function loadDetail(key, categoryKey, pageId) {
    const category = pending.get(categoryKey);
    if (!category) return load(key);
    return category.then(() => {
      if (!get(categoryKey)?.some(row => row.pageId === pageId)) return load(key);
    });
  }
  function load(key) {
    if (pending.has(key)) return pending.get(key);
    errors.delete(key);
    const task = request(authFetch, key).then(result => {
      if (pending.get(key) !== task) return;
      if (key.startsWith("?")) {
        if (!Array.isArray(result)) throw Error(invalid);
        const rows = result.map(row => normalize(row, admin)).filter(Boolean);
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
        if (errors.size > 48) errors.delete(errors.keys().next().value);
      }
    }).finally(() => {
      if (pending.get(key) === task) pending.delete(key);
    });
    pending.set(key, task);
    return task;
  }
  async function create(item) {
    const category = categoryIds.get(item.part);
    if (!admin || !category) throw Error("관리자와 공부 파트를 확인해 주세요.");
    const row = normalize(await request(authFetch, "", {
      category_id: category, title: item.title, content: {blocks: [{text: item.text}]},
      summary: item.text.trim().slice(0, 160), tags: [], is_published: !!item.published,
    }), admin);
    if (row.part !== item.part || glossaryIds.has(row.pageId)) throw Error(invalid);
    return cacheSaved(row);
  }
  async function update(item, {title, content, summary, tags}) {
    if (!admin) throw Error("관리자만 글을 수정할 수 있습니다.");
    if (!item.server || !Number.isSafeInteger(item.pageId) || item.pageId < 1 ||
        !title?.trim() || title.trim().length > 255 || content == null) throw Error(invalid);
    const result = await request(authFetch, "/" + item.pageId, {
      title: title.trim(), content, summary, tags,
    }, "PUT");
    const row = normalize(result, admin);
    if (row.pageId !== item.pageId || row.part !== item.part) throw Error(invalid);
    return cacheSaved(row);
  }
  function cacheSaved(row) {
    const key = "?categoryId=" + categoryIds.get(row.part);
    const detailKey = "/" + row.pageId;
    // Reads started before the write must not overwrite the saved version.
    pending.delete(key);
    pending.delete(detailKey);
    errors.delete(key);
    errors.delete(detailKey);
    const previous = get(key);
    if (previous) {
      const index = previous.findIndex(item => item.pageId === row.pageId);
      const rows = previous.slice();
      if (index < 0) rows.unshift(row);
      else rows[index] = row;
      put(key, rows);
    }
    put(detailKey, row);
    return row;
  }
  // Expose only fresh entries to the local index; never issue a global list request.
  function knownPages(glossary = false) {
    const items = new Map();
    for (const key of cache.keys()) {
      const value = get(key);
      if (!value) continue;
      for (const row of Array.isArray(value) ? value : [value]) {
        if (glossaryIds.has(row.pageId) === glossary) items.set(glossary ? row.pageId : row.id, row);
      }
    }
    return items;
  }
  return {get, load, loadDetail, errors, create, update, knownPages};
}

export function useStudyPages(auth, {tab, filter, id}) {
  const {authFetch, isAdmin} = auth;
  const store = useMemo(() => createStudyPages(authFetch, isAdmin), [authFetch, isAdmin]);
  const [, redraw] = useReducer(x => x + 1, 0);
  const saved = tab === "interview" ? serverIdentity(id) : null;
  const item = tab === "interview" ? byId.get(id) : null;
  const pageId = item?.pageId ?? (saved ? saved.pageId : tab === "glossary" ? id : null);
  const part = item?.part ?? saved?.part ?? (tab === "glossary" && id != null ? glossaryIds.get(id) : filter);
  const category = categoryIds.get(part);
  const categoryKey = category && "?categoryId=" + category;
  const rows = categoryKey ? store.get(categoryKey) : undefined;
  const cached = rows?.find(row => row.pageId === pageId);
  const key = !authFetch ? null : pageId ? "/" + pageId :
    (tab === "interview" || tab === "glossary") && id == null && category ? categoryKey : null;
  const value = key ? cached ?? store.get(key) : undefined;
  const needed = !!key && value === undefined;
  useEffect(() => {
    if (!needed) return;
    let active = true;
    const task = pageId ? store.loadDetail(key, categoryKey, pageId) : store.load(key);
    task.then(() => { if (active) redraw(); });
    return () => { active = false; };
  }, [store, key, needed, categoryKey, pageId]);
  const loadVisible = useCallback(async categories => {
    const keys = categories.map(category => "?categoryId=" + category)
      .filter(key => store.get(key) === undefined);
    if (!keys.length) return;
    await Promise.all(keys.map(store.load));
    redraw();
  }, [store]);
  const detail = pageId && value && !Array.isArray(value) ? value : null;
  const mismatch = detail && ((category && detail.part !== part) || (tab === "interview" && detail.id !== id));
  const error = mismatch ? "페이지의 공부 파트가 일치하지 않습니다." :
    needed ? store.errors.get(key) : saved && value === null ? "학습 글을 찾을 수 없습니다." : null;
  return {
    loadVisible: authFetch && !key ? loadVisible : null,
    knownPages: store.knownPages,
    knownTerms: () => store.knownPages(true),
    detail: mismatch ? null : detail,
    loading: needed && !error, error,
    retry() { store.load(key).then(redraw); redraw(); },
    create: store.create,
    update: isAdmin ? store.update : null,
  };
}

// Mixed lists use the existing category endpoint only for the visible page.
export function useVisibleParts(loadVisible, parts) {
  const categories = [...new Set(parts.map(part => categoryIds.get(part)).filter(Boolean))].sort().join(",");
  useEffect(() => {
    if (!loadVisible || !categories) return;
    const timer = setTimeout(() => loadVisible(categories.split(",")), 200);
    return () => clearTimeout(timer);
  }, [loadVisible, categories]);
}

// Rich HTML and reference links must come from the trusted bundle. Updated
// plain sections and prompts from the API are rendered as text by LessonBody.
export function mergeLesson(local, row) {
  const content = row.content;
  const merged = {...local, ...row};
  const strings = value => Array.isArray(value) && value.length === 3 &&
    value.every(item => typeof item === "string");
  if (content.sourcePageId !== local.sourcePageId || (local.id === "matrix" && content.sections) ||
      !(strings(content.sections) || (local.html && local.html === content.html && (content.text == null || content.text === local.text)))) {
    return {...merged, highlights: null};
  }
  // The API stores the example in the answer for compatibility with older readers.
  // Separate it only when it still matches the published example.
  const example = local.walkthrough;
  const suffix = example && [example.why, "", example.question, example.answer].join("\n");
  const extra = example && "\n\n예시로 이해하기\n" + example.scene + "\n" + suffix;
  const appended = example && typeof content.answer === "string" && content.answer.endsWith(extra);
  const standalone = example && content.question === example.scene && content.answer === suffix;
  return {
    ...merged, outline: true,
    walkthrough: appended || standalone ? example : undefined,
    html: strings(content.sections) ? undefined : local.html,
    sections: strings(content.sections) ? content.sections : undefined,
    highlights: strings(content.highlights) ? content.highlights : local.highlights,
    question: standalone ? local.question : typeof content.question === "string" ? content.question : local.question,
    answer: appended ? content.answer.slice(0, -extra.length) :
      standalone || typeof content.answer !== "string" ? local.answer : content.answer,
    sample: typeof content.sample === "string" ? content.sample : local.sample,
  };
}
