import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "../../app/App";
import {lessons} from "./library";
import {categoryIds} from "./studyPages";

// Keep today's question in the introductory category, independent of the date.
jest.mock("./LearningHome", () => ({...jest.requireActual("./LearningHome"), dayNumber: () => 0}));

test("home loads the feed without featured requests and retries only the failed category", async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "crypto", {configurable: true, value: require("crypto")});
  window.scrollTo = jest.fn();
  window.history.replaceState(null, "", "/");
  const original = global.fetch;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  let finish!: () => void;
  const delayed = new Promise<void>(resolve => { finish = resolve; });
  let fail = true;
  const categories: number[] = [];
  global.fetch = jest.fn(async (path: string) => {
    const params = new URL(path, location.origin).searchParams;
    const category = Number(params.get("categoryId"));
    const page = Number(params.get("page"));
    const size = Number(params.get("size"));
    categories.push(category);
    if (category === 11 && fail) {
      fail = false;
      await delayed;
      throw Error("offline");
    }
    const content = category ? lessons.filter(item => categoryIds.get(item.part) === category)
      .map(item => ({page_id: item.pageId, category_id: category, isPublished: true,
        title: "강의 " + item.pageId, summary: "요약 " + item.pageId})) :
      Array.from({length: size}, (_, index) => ({
        page_id: 270 + index, category_id: 20, isPublished: true, title: "글 " + index,
      }));
    const total = category ? content.length : 288;
    return {ok: true, json: async () => ({error_code: 0, result_data: {
      content: content.slice(page * size, (page + 1) * size), size, page, total_elements: total, total_pages: Math.ceil(total / size),
    }})};
  }) as unknown as typeof fetch;
  jest.useFakeTimers();
  try {
    await act(async () => { root.render(<App />); });
    await act(async () => { jest.advanceTimersByTime(10); });
    expect(host.querySelector(".blog-featured")).toBeNull();
    expect(categories).not.toContain(4);
    expect(categories).not.toContain(10);
    const section = host.querySelector(".blog-feed")!;
    expect(section.textContent).toContain("요약 52");
    await act(async () => { finish(); });
    expect(host.querySelector(".study-error")).toBeTruthy();
    const count = categories.length;
    await act(async () => { host.querySelector<HTMLElement>(".study-error button")!.click(); });
    await act(async () => { jest.advanceTimersByTime(10); });
    expect(categories.slice(count)).toEqual([11]);
    expect(section.querySelectorAll(".blog-post")).toHaveLength(5);
    expect(section.textContent).toContain("요약 83");
    expect(host.querySelector(".study-error")).toBeNull();
  } finally {
    act(() => root.unmount());
    host.remove();
    jest.useRealTimers();
    global.fetch = original;
  }
});
