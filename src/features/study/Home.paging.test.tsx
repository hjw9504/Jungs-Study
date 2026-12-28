import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "../../app/App";
import {lessons} from "./library";
import {categoryIds} from "./studyPages";

test("home displays ready recommendations while another request is pending, then retries only the failure", async () => {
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
    if (category === 10 && fail) {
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
    const section = host.querySelector(".blog-featured")!;
    expect(section.querySelector("a")?.textContent).toContain("요약 22");
    expect(section.querySelectorAll("a")).toHaveLength(1);
    await act(async () => { finish(); });
    expect(section.textContent).toContain("불러오지 못했습니다");
    const count = categories.length;
    await act(async () => { host.querySelector<HTMLElement>(".study-error button")!.click(); });
    await act(async () => { jest.advanceTimersByTime(10); });
    expect(categories.slice(count)).toEqual([10]);
    expect(section.querySelectorAll("a")).toHaveLength(2);
    expect(section.textContent).toContain("요약 80");
    expect(host.querySelector(".study-error")).toBeNull();
  } finally {
    act(() => root.unmount());
    host.remove();
    jest.useRealTimers();
    global.fetch = original;
  }
});
