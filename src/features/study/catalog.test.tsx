import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "../../app/App";
import {routeAt} from "../../app/routes";

test("public summaries build routes, opening a lesson fetches only its body and revisiting reuses it", async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "crypto", {configurable: true, value: require("crypto")});
  window.scrollTo = jest.fn();
  const row = {page_id: 274, category_id: 20, title: "테스트 강의", summary: "목록 요약", tags: ["DOM"], isPublished: true};
  const list = [
    {...row, page_id: 285, title: "문서 객체 모델", tags: ["Document Object Model", "DOM"]},
    {...row, page_id: 135, category_id: 19, title: "복습"},
    row,
  ];
  const detail = {...row, content: {sourcePageId: 10140, sections: ["본문 기초", "실무", "심화"]}};
  const read = jest.fn(async (path: string) => ({
    ok: true, json: async () => ({error_code: 0, result_data: path === "/api/study-page?page=0&size=10" ? list : detail}),
  }));
  const original = global.fetch;
  global.fetch = read as unknown as typeof fetch;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  window.history.replaceState(null, "", "/frontend");
  const click = async (selector: string) => {
    await act(async () => { host.querySelector<HTMLElement>(selector)!.click(); });
  };
  try {
    await act(async () => { root.render(<App />); });
    expect(host.querySelector(".story")?.textContent).toContain("목록 요약");
    expect(host.querySelector(".study-error")).toBeNull();
    expect(routeAt("/interview/10140")?.path).toBe("/frontend/274");
    expect(routeAt("/glossary/20126")?.path).toBe("/glossary/frontend/285");
    expect(read).toHaveBeenCalledTimes(1);
    await click(".story");
    expect(host.querySelector(".reader")?.textContent).toContain("본문 기초");
    await click('nav a[href="/interview"]');
    await click('aside a[href="/frontend"]');
    await click(".story");
    expect(host.querySelector(".reader")?.textContent).toContain("본문 기초");
    expect(read.mock.calls.map(([path]) => path)).toEqual(["/api/study-page?page=0&size=10", "/api/study-page/274"]);
  } finally {
    act(() => root.unmount());
    host.remove();
    global.fetch = original;
  }
});
