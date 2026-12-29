import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "./App";
import {startSocial} from "../features/auth/auth";

const row = {page_id: 274, category_id: 20, title: "DOM", isPublished: true,
  content: {sourcePageId: 10140, sections: ["노드", "이벤트", "폼"]}};
const term = {page_id: 285, category_id: 20, title: "문서 객체 모델", isPublished: true,
  content: {sourcePageId: 20126, definition: "문서 트리"}};
const original = global.fetch;
const respond = async (path: string) => {
  const replies: Record<string, unknown> = {
    "/api/token/verify": true,
    "/api/oauth/token/verify/google": {idp_type: "google", idp_user_id: "123"},
    "/api/oauth/check/idp/register": true,
    "/api/user/idp/login": {access_token: "example", member_id: 22},
    "/api/study-page/274": row,
    "/api/study-page/285": term,
  };
  if (!(path in replies)) throw Error("Unexpected request " + path);
  return {ok: true, json: async () => ({error_code: 0, result_data: replies[path]})};
};
const read = jest.fn(respond);
const host = document.createElement("div");
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "crypto", {configurable: true, value: require("crypto")});
  window.scrollTo = jest.fn();
  sessionStorage.clear();
  localStorage.clear();
  document.body.append(host);
  root = createRoot(host);
  read.mockImplementation(respond);
  global.fetch = read as unknown as typeof fetch;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  global.fetch = original;
  for (const c of document.cookie.split(";")) document.cookie = c.split("=")[0].trim() + "=; Max-Age=0; Path=/";
});

test("OAuth landing on the root resolves the original lesson before any list loads", async () => {
  window.history.replaceState(null, "", "/frontend/274");
  startSocial("google", "https://jungs-auth.dev");
  window.history.replaceState(null, "", "/#state=test&idp_type=google");
  await act(async () => { root.render(<App />); });
  expect(window.location.pathname).toBe("/frontend/274");
  expect(host.querySelector(".study-error")).toBeNull();
  expect(host.querySelector(".lesson-outline")?.textContent).toContain("노드");
  expect(read.mock.calls.filter(([url]) => url.includes("study-page"))).toEqual([
    ["/api/study-page/274", expect.objectContaining({method: "GET"})],
  ]);
});

test("a glossary alias opens with only a detail request", async () => {
  window.history.replaceState(null, "", "/glossary/20126");
  await act(async () => { root.render(<App />); });
  expect(window.location.pathname).toBe("/glossary/frontend/285");
  expect(host.querySelector(".glossary article")?.textContent).toContain("문서 트리");
  expect(read.mock.calls.map(([path]) => path)).toEqual(["/api/study-page/285"]);
});

test("a deleted lesson offers a way back to its part", async () => {
  window.history.replaceState(null, "", "/frontend/274");
  read.mockResolvedValueOnce({ok: false, json: async () => ({error_code: 101, result_data: null})});
  await act(async () => { root.render(<App />); });
  expect(host.querySelector(".study-error")?.textContent).toContain("찾을 수 없습니다");
  expect(host.querySelector(".reader")).toBeNull();
  const back = Array.from(host.querySelectorAll("button")).find(button => button.textContent === "파트 목록으로");
  await act(async () => { back!.click(); });
  expect(window.location.pathname).toBe("/frontend");
});

test.each([
  ["expired", "/frontend/274", -1],
  ["wrong path", "/auth/71", 60000],
])("ignores a reading position with %s", async (_, path, offset) => {
  window.history.replaceState(null, "", "/frontend/274");
  document.cookie = "accessToken=example; Path=/";
  document.cookie = "memberId=22; Path=/";
  sessionStorage.setItem("jungs.study.readingReturn", JSON.stringify({
    path, pageId: 274, scrollY: 450, expires: Date.now() + Number(offset),
  }));
  await act(async () => { root.render(<App />); });
  expect(host.querySelector(".reader h1")?.textContent).toBe("DOM");
  expect(window.scrollTo).not.toHaveBeenCalledWith(0, 450);
  expect(sessionStorage.getItem("jungs.study.readingReturn")).toBeNull();
});

test("refresh on the login screen restores a glossary detail from history", async () => {
  window.history.replaceState({returnTab: "glossary", returnPart: "sec-frontend", returnPageId: 285}, "", "/login");
  document.cookie = "accessToken=example; Path=/";
  document.cookie = "memberId=22; Path=/";
  sessionStorage.setItem("jungs.study.readingReturn", JSON.stringify({
    path: "/glossary/frontend/285", pageId: 285, scrollY: 315, expires: Date.now() + 60000,
  }));
  await act(async () => { root.render(<App />); });
  expect(window.location.pathname).toBe("/glossary/frontend/285");
  expect(host.querySelector(".glossary article")?.textContent).toContain("문서 트리");
  expect(window.scrollTo).toHaveBeenCalledWith(0, 315);
  expect(read.mock.calls.map(([path]) => path)).toEqual(["/api/token/verify", "/api/study-page/285"]);
});
