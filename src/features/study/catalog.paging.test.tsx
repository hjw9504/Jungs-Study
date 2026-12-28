import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "../../app/App";
import {readPage} from "./pagedLists";

test("mixed pages keep course order, retry failed requests and reuse earlier pages", async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "crypto", {configurable: true, value: require("crypto")});
  window.scrollTo = jest.fn();
  const rows = [285, ...Array.from({length: 15}, (_, index) => 270 + index)].map(page_id => ({
    page_id, category_id: 20, title: "항목 " + page_id, isPublished: true,
  }));
  let fail = true;
  const read = jest.fn(async (path: string) => {
    const params = new URL(path, location.origin).searchParams;
    const page = Number(params.get("page"));
    const size = Number(params.get("size"));
    if (page === 1 && fail) {
      fail = false;
      throw Error("offline");
    }
    return {ok: true, json: async () => ({error_code: 0, result_data: {
      page, size, total_elements: rows.length, total_pages: Math.ceil(rows.length / size),
      content: rows.slice(page * size, (page + 1) * size),
    }})};
  });
  const original = global.fetch;
  global.fetch = read as unknown as typeof fetch;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  window.history.replaceState(null, "", "/frontend");
  jest.useFakeTimers();
  async function advance(selector?: string) {
    if (selector) await act(async () => { host.querySelector<HTMLElement>(selector)!.click(); });
    await act(async () => { jest.advanceTimersByTime(300); });
  }
  try {
    await act(async () => { root.render(<App />); });
    await advance();
    expect(host.querySelector(".study-error")).toBeTruthy();
    await advance(".study-error button");
    expect(host.querySelectorAll(".story")).toHaveLength(8);
    expect(host.querySelector(".story")?.textContent).toContain("항목 270");
    await advance('[aria-label="다음 페이지"]');
    expect(host.querySelectorAll(".story")).toHaveLength(7);
    expect(host.querySelector(".story")?.textContent).toContain("항목 278");
    await advance('[aria-label="이전 페이지"]');
    expect(read.mock.calls.map(([path]) => path)).toEqual([
      "/api/study-page?page=0&size=8", "/api/study-page?categoryId=20&page=0&size=8",
      "/api/study-page?categoryId=20&page=1&size=8", "/api/study-page?categoryId=20&page=1&size=8",
    ]);
  } finally {
    act(() => root.unmount());
    jest.useRealTimers();
    host.remove();
    global.fetch = original;
  }
});

test("validates paging metadata including an empty final page", () => {
  const data = {page: 0, size: 8, totalPages: 0, totalElements: 0, content: []};
  expect(readPage(data, 0, 8)).toEqual({rows: [], last: true});
  expect(() => readPage(data, 1, 8)).toThrow();
  expect(() => readPage({...data, totalElements: 4}, 0, 8)).toThrow();
});

const file = process.env.STUDY_SUMMARY_FILE;
(file ? test : test.skip)("paged search covers all published summaries and skips the guide", async () => {
  const rows = JSON.parse(require("fs").readFileSync(file, "utf8"));
  const original = global.fetch;
  const read = jest.fn(async (path: string) => {
    const params = new URL(path, location.origin).searchParams;
    const page = Number(params.get("page"));
    const size = Number(params.get("size"));
    return {ok: true, json: async () => ({error_code: 0, result_data: {
      page, size, totalElements: rows.length, totalPages: Math.ceil(rows.length / size),
      content: rows.slice(page * size, (page + 1) * size),
    }})};
  });
  global.fetch = read as unknown as typeof fetch;
  try {
    const {loadCatalog, createStudyPages} = require("./studyPages") as typeof import("./studyPages");
    await loadCatalog();
    const pages = createStudyPages(undefined, false);
    await Promise.all([pages.lists!.ensure(undefined), pages.lists!.ensure(undefined)]);
    expect(pages.knownPages().size).toBe(150);
    expect(pages.knownPages(true).size).toBe(137);
    expect(pages.knownPages().get("19.5")?.title).toContain("DOM");
    await pages.lists!.ensure(20, [274]);
    expect(read).toHaveBeenCalledTimes(1 + Math.ceil(rows.length / 100));
  } finally {
    global.fetch = original;
  }
});
