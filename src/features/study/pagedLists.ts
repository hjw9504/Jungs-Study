import {pageSize} from "./Pagination";
import type {ServerItem} from "./studyPages";

export function listPath(category?: number, page = 0, size = pageSize) {
  return "?" + (category ? "categoryId=" + category + "&" : "") + "page=" + page + "&size=" + size;
}

export function readPage(value: unknown, page: number, size: number) {
  const data = value as {page: number; size: number; content: unknown[];
    total_elements?: number; totalElements?: number; total_pages?: number; totalPages?: number};
  const total = data?.total_elements ?? data?.totalElements ?? -1;
  const count = data?.total_pages ?? data?.totalPages;
  if (data?.page !== page || data.size !== size || !Array.isArray(data.content) ||
      !Number.isSafeInteger(total) || total < 0 || count !== Math.ceil(total / size) ||
      data.content.length !== Math.max(0, Math.min(size, total - page * size))) {
    throw Error("학습 목록의 페이지 정보를 확인할 수 없습니다.");
  }
  return {rows: data.content, last: page + 1 >= count};
}

type Batch = {items: ServerItem[]; last: boolean; until: number};
export function createPagedLists(
  first: Batch | undefined,
  fetchPage: (path: string, page: number, size: number, category?: number) => Promise<Batch>,
) {
  const batches = new Map<string, Batch>();
  const pending = new Map<string, Promise<Batch>>();
  const completedUntil = new Map<number | undefined, number>();
  if (first) batches.set(listPath(), first);
  if (first?.last) completedUntil.set(undefined, first.until);

  function load(category: number | undefined, page: number, size: number) {
    const path = listPath(category, page, size);
    const cached = batches.get(path);
    if (cached && cached.until > Date.now()) return Promise.resolve(cached);
    const current = pending.get(path);
    if (current) return current;
    const task = fetchPage(path, page, size, category).then(batch => {
      if (pending.get(path) === task) batches.set(path, batch);
      return batch;
    }).finally(() => {
      if (pending.get(path) === task) pending.delete(path);
    });
    pending.set(path, task);
    return task;
  }

  function snapshot() {
    const rows = new Map<number, ServerItem>();
    const complete = new Set<number | undefined>();
    const now = Date.now();
    for (const [category, until] of completedUntil) {
      if (until > now) complete.add(category);
    }
    for (const batch of batches.values()) {
      if (batch.until <= now) continue;
      for (const row of batch.items) rows.set(row.pageId, row);
    }
    return {rows, complete};
  }

  // API order mixes terms and lessons. Stop as soon as the requested course IDs are available.
  async function ensure(category: number | undefined, ids?: number[], active = () => true) {
    const {rows, complete} = snapshot();
    if (complete.has(undefined) || complete.has(category)) return;
    const missing = ids && new Set(ids.filter(id => !rows.has(id)));
    const size = missing ? pageSize : 100;
    let until = Infinity;
    for (let page = 0; active() && missing?.size !== 0; page++) {
      const batch = await load(category, page, size);
      if (!active() || batches.get(listPath(category, page, size)) !== batch) return;
      until = Math.min(until, batch.until);
      for (const row of batch.items) missing?.delete(row.pageId);
      if (batch.last) {
        completedUntil.set(category, until);
        break;
      }
    }
  }
  return {ensure, snapshot, clear() { batches.clear(); pending.clear(); completedUntil.clear(); }};
}
