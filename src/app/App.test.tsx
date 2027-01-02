import { createRoot } from "react-dom/client";
import { act, Simulate } from "react-dom/test-utils";
import App from "./App";
import {categoryIds, indexCatalog} from "../features/study/studyPages";
import { apiFetch } from "../features/auth/apiFetch";
import { startSocial } from "../features/auth/auth";
import { lessons, parts, sheet } from "../features/study/library";
// Synthetic API data exercises navigation without keeping a copy of the public catalog.
const testTitles: Record<string, string> = {
  "1.1": "프로세스", "15.4": "Incident", "14.3": "CQRS", "10.1": "JWT",
  "10.5": "OAuth 2.0 PKCE", "10.6": "Passkey", "18.26": "모놀리식",
  "11.1": "CAP", "18.27": "LLM 입문", "17.10": "카나리", "17.6": "도구 호출",
  "17.5": "RAG 품질 진단 Recall@k", "16.13": "6년차 모의 면접 A", "16.14": "6년차 모의 면접 B",
};
let nextPage = 0;
const testLessons = [...parts.filter(p => p.slug !== "frontend"), ...parts.filter(p => p.slug === "frontend")]
  .flatMap(part => part.order.map(({id}) => {
    const page_id = ++nextPage > 134 ? nextPage + 135 : nextPage;
    const sourcePageId = ({1: 10103, 8: 10012, 14: 10001} as Record<number, number>)[page_id] ?? 30000 + page_id;
    const title = testTitles[id] ?? (/^18\.(28|29|30|31|32)$/.test(id) ? "모의 면접 " + id : "연습 " + id + "번");
    const examples = part.slug === "auth" ? [{name: "예제", flow: [], labels: [], lang: "JS", check: "확인",
      code: id === "10.6" ? "verifyAuthenticationResponse" : "test", refs: []}] : [];
    return {page_id, category_id: categoryIds.get(part.id), isPublished: true, title,
      content: {id, sourcePageId, pageType: "INTERVIEW", examples}};
  }));
const testTerms = parts.map((part, i) => {
  const [page_id, title, english, short, lessonId, aliases] = ({
    jvm: [136, "자바 가상 머신", "Java Virtual Machine", "JVM", "4.1", ""],
    auth: [191, "토큰", "JSON Web Token", "JWT", "10.1", "제이더블유티"],
    ai: [255, "모델", "Model Context Protocol", "MCP", "17.6", ""],
    frontend: [285, "문서 객체 모델", "Document Object Model", "DOM", "19.5", ""],
  } as Record<string, [number, string, string, string, string, string]>)[part.slug]
    ?? [400 + i, "용어 " + i, "Term " + i, "", part.order[0].id, ""];
  return {page_id, category_id: categoryIds.get(part.id), title, isPublished: true,
    content: {sourcePageId: page_id === 285 ? 20126 : page_id + 19865, pageType: "GLOSSARY", english, short, lessonId, aliases}};
});
indexCatalog([...testLessons, ...testTerms,
  {page_id: 135, category_id: 19, title: "복습", isPublished: true, content: {id: "matrix", pageType: "MATRIX"}}]);

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
type MockRow = {id: number; [key: string]: unknown};
let root: ReturnType<typeof createRoot>;
let fetch: jest.Mock;
const query = <T extends HTMLElement = HTMLElement,>(s: string) => document.querySelector<T>(s);
function el<T extends HTMLElement = HTMLElement>(selector: string): T {
  const node = query<T>(selector);
  if (!node) throw Error("Missing element " + selector);
  return node;
}
const click = (s: string) =>
  act(() => {
    el(s).click();
  });
const input = (s: string, value: string) =>
  act(() => {
    const n = el<HTMLInputElement>(s);
    n.value = value;
    Simulate.change(n);
  });
const mount = async () => {
  root = createRoot(el("#root"));
  await act(async () => {
    root.render(<App />);
  });
};
async function mountLogin() {
  window.history.replaceState(null, "", "/login");
  await mount();
}
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollY = 0;
  window.scrollTo = jest.fn();
  Object.assign(window.HTMLElement.prototype, {showModal(this: HTMLDialogElement) {
    this.open = true;
  }});
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: require("crypto"),
  });
  localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  fetch = jest.fn(async (path: string) => {
    if (path.startsWith("/api/study-page?")) return response([]);
    if (path.startsWith("/api/study-page/")) {
      const page_id = Number(path.split("/").pop());
      const term = testTerms.find(item => item.page_id === page_id);
      if (term) return response(term);
      const lesson = lessons.find(item => item.pageId === page_id);
      if (lesson) return response({page_id, category_id: categoryIds.get(lesson.part), isPublished: true,
        title: lesson.title, tags: lesson.tags, content: {sourcePageId: lesson.sourcePageId,
          sections: ["기초", "실무", "심화"], question: "질문", answer: "답변 " + lesson.id,
          sample: "코드 " + lesson.id, examples: lesson.id === "10.6" ? ["등록", "로그인"].map(name => ({
            name, labels: ["요청", "응답", "공개키 저장"], flow: [["브라우저","인증기","요청"],["인증기","브라우저","응답"],["서버","서버","공개키 저장"]],
            lang: "JS", code: "verifyRegistrationResponse", check: "검사", refs: [["참고", "https://example.com"]]
          })) : []}});
      return {ok: false, status: 404, json: async (): Promise<{error_code: number}> => ({error_code: 101})};
    }
    return response("success");
  });
  global.fetch = fetch;
});
const response = (result_data?: unknown) => ({ ok: true, json: async (): Promise<{error_code: number; result_data: unknown}> => ({ error_code: 0, result_data }) });
async function signedIn(role = "") {
  document.cookie = "role=" + role + "; Path=/";
  document.cookie = "accessToken=example; Path=/";
  document.cookie = "memberId=22; Path=/";
  await mount();
}
afterEach(() => {
  act(() => root.unmount());
  for (const cookie of document.cookie.split("; "))
    document.cookie = cookie.split("=")[0] + "=; Max-Age=0; Path=/";
  jest.useRealTimers();
  Reflect.deleteProperty(global, "fetch");
});
test("ordered curriculum, study completion and bookmark", async () => {
  await signedIn();
  expect(lessons).toHaveLength(149);
  expect(new Set(lessons.map(x => x.id)).size).toBe(149);
  expect(parts).toHaveLength(19);
  expect(new Set(lessons.map((x) => x.part))).toEqual(
    new Set(parts.map((x) => x.id))
  );
  expect(sheet.pageId).toBe(135);
  click("nav a[href*=interview]");
  expect(el(".hero").textContent).toContain("총 149개 주제");
  click(".bookmark");
  await clickAsync(".story");
  expect(el(".stage-basic")).toBeTruthy();
  click(".actions button[aria-pressed]");
  await traverse(() => el("article .line button").click());
  expect(el(".hero").textContent).toContain("1개 학습 완료");
  expect(el(".bookmark").getAttribute("aria-pressed")).toBe("true");
});
async function clickAsync(selector: string) {
  await act(async () => { el(selector).click(); });
}

test("personal article and linked note survive remount", async () => {
  let rows: MockRow[] = [];
  fetch.mockImplementation(async (path, options) => {
    if (path !== "/api/memo") return response(true);
    if (options.method === "POST") {
      rows = [{ ...JSON.parse(options.body), id: 92 }];
      return response(rows[0]);
    }
    return response(rows);
  });
  window.history.replaceState(null, "", "/interview");
  await signedIn("ADMIN");
  click(".heading .primary");
  input('dialog label select', "local");
  input("dialog input", "테스트 글");
  input("textarea", "기록 본문");
  click("dialog .primary");
  click(".story");
  click(".actions .primary");
  input("textarea", "연결 메모");
  await clickAsync("dialog .primary");
  expect(el(".reader .link").textContent).toContain("테스트 글");
  act(() => root.unmount());
  await mount();
  expect(el(".story").textContent).toContain("테스트 글");
  await clickAsync("nav a[href*=memo]");
  expect(el(".story").textContent).toContain("연결 메모");
});
test("login request and logout", async () => {
  fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      error_code: 0,
      result_data: { access_token: "example", member_id: 22, name: "테스트" },
    }),
  }));
  global.fetch = fetch;
  await mountLogin();
  expect(query("nav")).toBeNull();
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => {
    Simulate.submit(el("form"));
  });
  expect(fetch.mock.calls[0][0]).toBe("/api/user/login");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    user_id: "study",
    user_pw: "test",
  });
  expect(el(".login").textContent).toBe("테스트");
  click(".login");
  click(".account-page .logout");
  expect(el("form")).toBeTruthy();
  expect(query(".story")).toBeNull();
});

test("custom study part, search and grid", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn("ADMIN");
  click('[aria-label="파트 추가"]');
  input("dialog input", "리액트");
  click("dialog .primary");
  expect(el(".heading h2").textContent).toContain("리액트");
  click(".heading .primary");
  input("dialog input", "상태 관리");
  input("textarea", "useReducer");
  click("dialog .primary");
  input("header input", "useReducer");
  click('[aria-label="격자 보기"]');
  expect(el(".grid .label").textContent).toBe("리액트");
});
function mockCareerServer(initial: MockRow[] = [], profiles: MockRow[] = []) {
  let rows = initial
  fetch.mockImplementation(async (path, options) => {
    if (path.startsWith('/api/my-profile')) {
      const {method, body} = options
      const id = Number(path.split('/')[3])
      if (method === 'GET') return response(id ? profiles.find(x => x.id === id) : profiles)
      if (method === 'DELETE') {
        profiles = profiles.filter(x => x.id !== id)
        return {ok: true, status: 204, json: async () => { throw new SyntaxError() }}
      }
      const saved = {id: id || 73, ...JSON.parse(body)}
      profiles = [saved, ...profiles.filter(x => x.id !== saved.id)]
      return response(saved)
    }
    if (!path.startsWith('/api/my-career')) return response(true)
    const {method, body} = options
    if (method === 'GET') return response(path === '/api/my-career' ? rows : rows[0])
    if (method === 'DELETE') {
      rows = []
      return response()
    }
    rows = [{ id: 41, ...JSON.parse(body) }]
    return response(rows[0])
  })
  return () => rows
}

test('job and linked resume persist across sessions',async ()=>{
  const api = mockCareerServer()
  await signedIn('ADMIN')
  await clickAsync('nav a[href*=career]')
  expect(el<HTMLImageElement>('.hero img').src).toMatch(/\/job-search\.svg$/)
  click('.heading .primary')
  input('dialog input','Jungs 백엔드')
  input('input[type=url]','https://example.com/careers')
  input('input[type=date]','2027-01-01')
  await clickAsync('dialog .primary')
  expect(api()[0]).toEqual({
    id: 41, title: 'Jungs 백엔드', status: '관심', link: 'https://example.com/careers',
    memo: '', end_date: '2027-01-01',
  })
  expect(localStorage.getItem('jungs.study.member.22') || '').not.toContain('Jungs 백엔드')
  expect(el<HTMLAnchorElement>('.record a').href).toBe('https://example.com/careers')
  expect(el('.record').textContent).toContain('2027-01-01')
  await clickAsync('nav a[href*=profile]')
  expect(el<HTMLImageElement>('.hero img').src).toMatch(/\/resume-editor\.svg$/)
  click('.heading .primary')
  input('dialog input','백엔드 지원서')
  const job='dialog label:nth-child(3) select'
  input(job,el<HTMLSelectElement>(job).options[1].value)
  input('textarea','프로젝트 성과')
  await clickAsync('dialog .primary')
  const create = fetch.mock.calls.find(([path, options]) => path === '/api/my-profile' && options.method === 'POST')
  expect(create[1].headers.Authorization).toBe('Bearer example')
  expect(JSON.parse(create[1].body)).toEqual({
    title: '백엔드 지원서', status: 'ACTIVE', type: 'RESUME', body: '프로젝트 성과',
  })
  const saved = localStorage.getItem('jungs.study.member.22')
  expect(saved).not.toContain('프로젝트 성과')
  expect(JSON.parse(saved ?? "null").profileJobs).toEqual({'73':'41'})
  act(()=>root.unmount())
  await mount()
  await clickAsync('nav a[href*=profile]')
  expect(el('.record').textContent).toContain('Jungs 백엔드')
  expect(el('.record').textContent).toContain('프로젝트 성과')
})

test("login offers social providers and registration", async () => {
  await mountLogin();
  expect(query("iframe")).toBeNull();
  expect(query("nav")).toBeNull();
  const buttons = Array.from(document.querySelectorAll(".providers button"));
  expect(buttons[0].textContent).toBe("");
  expect(buttons.map(button => button.getAttribute("aria-label")))
    .toEqual(["카카오로 로그인", "GitHub로 로그인", "구글로 로그인"]);
  expect(buttons.map(button => button.querySelector('img[alt=""]')?.getAttribute("src")))
    .toEqual(["/images/providers/kakao.svg", "/images/providers/github.svg", "/images/providers/google.png"]
      .map(path => process.env.PUBLIC_URL + path));
  expect(() => startSocial("naver")).toThrow("지원하지 않는 로그인 방식");
  expect(el('.auth-switch a').textContent).toBe("회원가입");
  expect(fetch).not.toHaveBeenCalled();
});

test("a missing guide never opens a frame", async () => {
  window.history.replaceState(null, "", "/?guide=1");
  await signedIn();
  expect(query("iframe")).toBeNull();
  expect(el("[role=alert]").textContent).toContain("원문");
});

test("cookies alone cannot open the dashboard", async () => {
  fetch.mockResolvedValueOnce({ ok: false, status: 401 });
  await signedIn();
  expect(fetch.mock.calls[0][0]).toBe("/api/token/verify");
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer example");
  expect(query(".story")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test("expired session hides the dashboard", async () => {
  jest.useFakeTimers();
  await signedIn();
  expect(el(".home-page")).toBeTruthy();
  act(() => jest.advanceTimersByTime(3600001));
  expect(query(".home-page")).toBeNull();
  expect(window.location.pathname).toBe("/login");
  expect(el("form")).toBeTruthy();
});

test.each(["kakao", "github", "google"].flatMap(provider =>
  ["USER", "ADMIN"].map(role => ({provider, role}))
))("linked $provider login as $role", async ({provider, role}) => {
  const app = "https://jungs-auth.dev/";
  expect(startSocial(provider, "http://64.176.241.143")).toBe(app + "#social=" + provider);
  const url = startSocial(provider, "https://jungs-auth.dev");
  const redirectUri = new URL(url, app).searchParams.get("redirectUri");
  expect(redirectUri).toBe(app);
  expect(new URL(url, app).searchParams.get("redirect")).toBe("/");
  const saved = JSON.parse(sessionStorage.getItem("idp_redirect") ?? "null");
  expect(saved).toMatchObject({ provider, redirect: "/" });
  expect(saved.expires).toBeGreaterThan(Date.now());
  expect(url).toContain("/oauth/" + provider + "?redirectUri=");
  expect(document.cookie).toContain("studyOAuth=" + provider);
  window.history.replaceState(null, "", "/#state=test&idp_type=" + provider + "&redirect=/");
  fetch.mockResolvedValueOnce(response({idp_type: provider, idp_user_id: "123"}))
    .mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response({ access_token: "example", member_id: 22, role }));
  await mount();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/oauth/token/verify/" + provider, "/api/oauth/check/idp/register", "/api/user/idp/login"
  ]);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({state: "test"});
  for (const [, request] of fetch.mock.calls.slice(1))
    expect(JSON.parse(request.body)).toEqual({state: "test", idpType: provider});
  expect(window.location.pathname).toBe("/");
  expect(sessionStorage.getItem("idp_redirect")).toBeNull();
  expect(window.location.hash + window.location.search).toBe("");
  expect(el(".home-page")).toBeTruthy();
});

async function beginSocialSignup(provider: string) {
  startSocial(provider, "https://jungs-auth.dev");
  window.history.replaceState(null, "", "/?idp_type=" + provider + "&state=signup-state");
  fetch.mockResolvedValueOnce(response({idp_type: provider, idp_user_id: "123"}))
    .mockResolvedValueOnce(response(false));
  await mount();
}

function fillSocialProfile() {
  click(".agree-all input");
  click(".agreements .primary");
  input("[name=name]", " 홍길동 ");
  input("[name=email]", "test@example.com");
}

test.each(["kakao", "github", "google"])("new %s account joins after consent and logs in", async provider => {
  await beginSocialSignup(provider);
  expect(window.location.search + window.location.hash).toBe("");
  expect(el<HTMLButtonElement>(".agreements .primary").disabled).toBe(true);
  expect(el("#privacy").textContent).toContain("계정 식별 정보");
  expect(query(".story")).toBeNull();
  fillSocialProfile();
  expect(query("[name=user_pw]")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
  fetch.mockResolvedValueOnce(response(null))
    .mockResolvedValueOnce(response({access_token: "example", member_id: 22, role: "USER"}));
  await clickAsync(".signup .primary");
  expect(fetch.mock.calls.map(([path]) => path)).toEqual([
    "/api/oauth/token/verify/" + provider, "/api/oauth/check/idp/register", "/api/user/idp/register", "/api/user/idp/login",
  ]);
  const body = {state: "signup-state", idpType: provider};
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({state: body.state});
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(body);
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({...body, name: "홍길동", email: "test@example.com"});
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual(body);
  expect(el(".home-page")).toBeTruthy();
  expect(document.cookie).toContain("accessToken=example");
  expect(JSON.stringify(sessionStorage)).not.toContain("signup-state");
});

test("cancelling a pending social signup returns to login without registering", async () => {
  await beginSocialSignup("google");
  click(".auth-switch button");
  expect(el("[name=password]")).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(sessionStorage.getItem("jungs.study.oauth")).toBeNull();
});

test("failed social signup keeps the profile, failed automatic login prevents resubmission", async () => {
  await beginSocialSignup("github");
  fillSocialProfile();
  fetch.mockResolvedValueOnce({ok: true, json: async () => ({error_code: 1})});
  await clickAsync(".signup .primary");
  expect(el('[role="alert"]').textContent).toContain("회원가입에 실패");
  expect(el<HTMLInputElement>("[name=email]").value).toBe("test@example.com");
  expect(fetch).toHaveBeenCalledTimes(3);
  fetch.mockResolvedValueOnce(response("success")).mockResolvedValueOnce({ok: false, status: 401});
  await clickAsync(".signup .primary");
  expect(el('[role="alert"]').textContent).toContain("회원가입은 완료");
  expect(query(".signup")).toBeNull();
  expect(el(".providers")).toBeTruthy();
  expect(document.cookie).not.toContain("accessToken");
});

test("expired social signup cannot create an account", async () => {
  jest.useFakeTimers();
  await beginSocialSignup("kakao");
  fillSocialProfile();
  act(() => jest.advanceTimersByTime(600001));
  await clickAsync(".signup .primary");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(el('[role="alert"]').textContent).toContain("만료");
});

test.each([
  "/?idp_type=google&idp_token=legacy",
  "/?idp_type=google&state=a&idp_token=legacy",
  "/?idp_type=google&state=null",
  "/?idp_type=google&state=a&state=b",
  "/?idp_type=google&state=a#idp_type=google&state=b",
  "/?idp_type=google&state=a#social=google",
])("ambiguous callback is removed before sending credentials: %s", async url => {
  startSocial("google", "https://jungs-auth.dev");
  window.history.replaceState(null, "", url);
  await mount();
  expect(fetch).not.toHaveBeenCalled();
  expect(window.location.search + window.location.hash).toBe("");
  expect(sessionStorage.getItem("jungs.study.oauth")).toBeNull();
});

test("failed state verification stops before the account lookup", async () => {
  startSocial("google", "https://jungs-auth.dev");
  window.history.replaceState(null, "", "/#state=check&idp_type=google");
  fetch.mockResolvedValueOnce({ok: false, status: 403});
  await mount();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe("/api/oauth/token/verify/google");
  expect(window.location.hash).toBe("");
});

test.each(["https://example.org/api/memo", "//example.org/api", "/api/../login", "/api/%2e%2e/login"])(
  "rejects credential requests outside the local API: %s", async url => {
    await mountLogin();
    await expect(apiFetch(url, {})).rejects.toThrow("API");
    expect(fetch).not.toHaveBeenCalled();
  }
);

test("unsolicited callback cannot log in", async () => {
  window.history.replaceState(null, "", "/?idp_type=google&state=test");
  await mount();
  expect(fetch).not.toHaveBeenCalled();
  expect(el("form")).toBeTruthy();
});

test("theme toggle persists from login to dashboard and remount", async () => {
  await mountLogin();
  click('.signin .theme-toggle');
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("jungs.study.theme")).toBe("dark");
  act(() => root.unmount());
  await signedIn();
  expect(el("header .theme-toggle").getAttribute("aria-pressed")).toBe("true");
  click("header .theme-toggle");
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(el(".home-page")).toBeTruthy();
});

test("failed refresh closes the dashboard", async () => {
  jest.useFakeTimers();
  document.cookie = "refreshToken=test; Path=/";
  await signedIn();
  fetch.mockResolvedValueOnce({ ok: false, status: 403 });
  await act(async () => { jest.advanceTimersByTime(3300000); });
  expect(fetch.mock.calls[1][0]).toBe("/api/token/refresh");
  expect(query("nav")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test("logout in another tab closes the dashboard", async () => {
  await signedIn();
  document.cookie = "accessToken=; Max-Age=0; Path=/";
  act(() => { window.dispatchEvent(new Event("storage")); });
  expect(query(".home-page")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test("memo CRUD uses bearer auth, server IDs and category names", async () => {
  await signedIn();
  let rows: MockRow[] = [];
  fetch.mockClear();
  fetch.mockImplementation(async (path, { method, body }) => {
    if (method === "GET") return response(path === "/api/memo" ? rows : rows[0]);
    if (method === "DELETE") {
      rows = [];
      return response();
    }
    rows = [{ ...JSON.parse(body), id: 37, register_time: "2026-12-18 20:45:00" }];
    return response(rows[0]);
  });
  await clickAsync("nav a[href*=memo]");
  click(".heading .primary");
  input("dialog input", "오늘 할 일");
  input("dialog select", parts[0].id);
  input("textarea", "API 개발");
  await clickAsync("dialog .primary");
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
    title: "오늘 할 일", category: parts[0].name, body: "API 개발",
  });
  expect(localStorage.getItem("jungs.study.member.22") || "").not.toContain("API 개발");
  expect(el(".story").textContent).toContain("오늘 할 일");
  await clickAsync(".story");
  expect(window.location.pathname).toBe("/memo/37");
  expect(el(".plain").textContent).toBe("API 개발");
  click(".actions button");
  input("textarea", "완료");
  await clickAsync("dialog .primary");
  expect(el(".plain").textContent).toBe("완료");
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
  await traverse(() => el(".actions button:last-child").click());
  confirm.mockRestore();
  expect(query(".story")).toBeNull();
  expect(fetch.mock.calls.map(([path, opts]) => {
    expect(opts.headers.Authorization).toBe("Bearer example");
    return opts.method + " " + path;
  })).toEqual([
    "GET /api/memo", "POST /api/memo", "GET /api/memo/37",
    "PUT /api/memo/37", "DELETE /api/memo/37",
  ]);
});

test("memo errors preserve draft and list can be retried", async () => {
  await signedIn();
  fetch.mockResolvedValueOnce({ ok: false, status: 500 })
    .mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce({ ok: true, json: async () => ({ error_code: 1 }) });
  await clickAsync("nav a[href*=memo]");
  await clickAsync('[role="alert"] button');
  expect(el(".empty")).toBeTruthy();
  click(".heading .primary");
  input("dialog input", "제목");
  input("textarea", "내용");
  await clickAsync("dialog .primary");
  expect(el("dialog [role=alert]")).toBeTruthy();
  expect(el<HTMLInputElement>("textarea").value).toBe("내용");
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ title: "제목", body: "내용" });
});

test("legacy memo moves to server only after successful save", async () => {
  const key = "jungs.study.member.22";
  const original = { kind: "notes", id: "old", title: "기존", text: "내용", part: parts[0].id };
  localStorage.setItem(key, JSON.stringify({
    folders: [], done: [], saved: ["old"], items: [original],
  }));
  await signedIn();
  const row = { id: 5, title: "기존", body: "내용", category: parts[0].name };
  fetch.mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce({ ok: false, status: 500 })
    .mockResolvedValueOnce(response(row))
    .mockResolvedValueOnce(response(row))
    .mockResolvedValueOnce({ ok: false, status: 404 })
    .mockResolvedValueOnce(response([]));
  await clickAsync("nav a[href*=memo]");
  click(".story");
  click(".actions button");
  await clickAsync("dialog .primary");
  expect(JSON.parse(localStorage.getItem(key) ?? "null").items).toEqual([original]);
  await clickAsync("dialog .primary");
  expect(JSON.parse(localStorage.getItem(key) ?? "null")).toMatchObject({ items: [], saved: ["memo:5"] });
  await traverse(() => el("article .line button").click());
  await clickAsync(".story");
  expect(el('[role="alert"]').textContent).toContain("메모를 찾을 수 없습니다.");
  expect(query(".story")).toBeNull();
});

test('career detail, update and delete follow the Spring API', async () => {
  await signedIn('ADMIN')
  const rows = mockCareerServer([{id:41, title:'백엔드', status:'지원', end_date:'2027-01-02'}])
  fetch.mockClear()
  await clickAsync('nav a[href*=career]')
  expect(el('.record').textContent).toContain('지원')
  rows()[0].memo = '면접 일정 확인'
  await clickAsync('.record button')
  expect(el<HTMLInputElement>('textarea').value).toBe('면접 일정 확인')
  expect(el<HTMLInputElement>('textarea').maxLength).toBe(500)
  input('dialog select','면접')
  await clickAsync('dialog .primary')
  expect(rows()[0]).toEqual({id:41,title:'백엔드',status:'면접',link:'',memo:'면접 일정 확인',end_date:'2027-01-02'})
  const confirm = jest.spyOn(window,'confirm').mockReturnValue(true)
  await clickAsync('.record button:last-child')
  confirm.mockRestore()
  expect(query('.record')).toBeNull()
  expect(fetch.mock.calls.map(([path, options]) => {
    expect(options.headers.Authorization).toBe('Bearer example')
    return options.method+' '+path
  })).toEqual([
    'GET /api/my-career', 'GET /api/my-career/41', 'PUT /api/my-career/41',
    'GET /api/my-career', 'DELETE /api/my-career/41', 'GET /api/my-career',
  ])
})

test('legacy job preserves resume link across failed and successful uploads', async () => {
  const key = 'jungs.study.member.22'
  const job = {id:'local',title:'개발자',stage:'관심'}
  localStorage.setItem(key,JSON.stringify({items:[],folders:[],saved:[],done:[],
    jobs:[job],resume:[{id:'cv',title:'이력서',stage:'작성 중',job:'local'}]}))
  mockCareerServer()
  await signedIn('ADMIN')
  await clickAsync('nav a[href*=career]')
  click('.record button')
  input('textarea','지원 예정')
  fetch.mockResolvedValueOnce({ok:false,status:400,json:async()=>({error_code:201})})
  await clickAsync('dialog .primary')
  expect(el('dialog [role=alert]').textContent).toContain('로그인')
  expect(el<HTMLInputElement>('textarea').value).toBe('지원 예정')
  expect(JSON.parse(localStorage.getItem(key) ?? "null").jobs).toEqual([job])
  await clickAsync('dialog .primary')
  const saved = JSON.parse(localStorage.getItem(key) ?? "null")
  expect(saved.jobs).toEqual([])
  expect(saved.resume[0].job).toBe('41')
  await clickAsync('nav a[href*=profile]')
  expect(el('.record').textContent).toContain('연결 공고 · 개발자')
})

test("email verification never reuses the login password or a cancelled code", async () => {
  await mountLogin();
  for (let attempt = 0; attempt < 2; attempt++) {
    fetch.mockResolvedValueOnce(response({member_id: 22, role: "ADMIN", email_verify_token: "challenge"}));
    const password = el<HTMLInputElement>("[name=password]");
    expect(password.value).toBe("");
    input("[name=id]", "study");
    input("[name=password]", "sample-password");
    await act(async () => { Simulate.submit(el("form")); });
    const code = el<HTMLInputElement>("[name=code]");
    expect(code.value).toBe("");
    expect(code).not.toBe(password);
    expect(code.autocomplete).toBe("one-time-code");
    expect(query('form input[type="password"]')).toBeNull();
    input("[name=code]", "01234");
    click('form button[type="button"]');
  }
});

test.each(["ADMIN", "USER", "admin", undefined])("writing and career menus after login with role %s", async role => {
  const session = {access_token: "example", refresh_token: "renew", member_id: 22, role};
  fetch.mockResolvedValueOnce(response(role === "ADMIN" ? {member_id: 22, role, email_verify_token: "challenge"} : session));
  if (role === "ADMIN") {
    fetch.mockResolvedValueOnce(response(session));
  }
  await mountLogin();
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  if (role === "ADMIN") {
    expect(query("nav")).toBeNull();
    expect(document.cookie).not.toContain("accessToken=");
    expect(document.cookie).not.toContain("refreshToken=");
    expect(fetch).toHaveBeenCalledTimes(1);
    input("[name=code]", "01234");
    await act(async () => { Simulate.submit(el("form")); });
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      "/api/user/login", "/api/user/login/verify",
    ]);
    expect(fetch.mock.calls[1][1].headers.Authorization).toBeUndefined();
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      user_id: "study", email_verify_token: "challenge", auth_code: "01234",
    });
    expect(document.cookie).toContain("accessToken=example");
    expect(document.cookie).toContain("refreshToken=renew");
  }
  click('nav a[href="/interview"]');
  expect(el(".heading").textContent?.includes("글쓰기")).toBe(role === "ADMIN");
  for (const title of ["채용 공고", "이력서 준비"]) {
    expect(el("nav").textContent?.includes(title)).toBe(role === "ADMIN");
  }
  expect(el("nav").textContent).toContain("내 메모");
  expect(fetch).toHaveBeenCalledTimes(role === "ADMIN" ? 2 : 1);
});

test.each(["first@example.com", "second@example.org"])("admin code goes only to the returned email %s", async email => {
  await mountLogin();
  const admin = {member_id: "00000000-0000-4000-8000-000000000001", user_id: "adminUser", name: "Admin", email, role: "ADMIN"};
  fetch.mockResolvedValueOnce(response(admin))
    .mockResolvedValueOnce(response({email_verify_token: "mail-token"}))
    .mockResolvedValueOnce(response({...admin, access_token: "verified"}));
  input("[name=id]", "ADMINUSER");
  input("[name=password]", "password");
  await act(async () => { Simulate.submit(el("form")); });
  expect(fetch.mock.calls[1][1].headers.Authorization).toBeUndefined();
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({email});
  expect(document.cookie).not.toContain("accessToken=");
  input("[name=code]", "01234");
  await act(async () => { Simulate.submit(el("form")); });
  expect(fetch.mock.calls.map(([path]) => path)).toEqual([
    "/api/user/login", "/api/email/auth/code", "/api/user/login/verify",
  ]);
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({
    user_id: admin.user_id, email_verify_token: "mail-token", auth_code: "01234",
  });
  expect(document.cookie).toContain("accessToken=verified");
});

test("admin resend uses only this login email once and replaces the verification token", async () => {
  await mountLogin();
  const email = "current-admin@example.org";
  fetch.mockResolvedValueOnce(response({role: "ADMIN", user_id: "admin", email}))
    .mockResolvedValueOnce(response({email_verify_token: "initial"}))
    .mockResolvedValueOnce(response({email_verify_token: "replacement"}))
    .mockResolvedValueOnce(response({member_id: 22, role: "ADMIN", access_token: "verified"}));
  input("[name=id]", "admin");
  input("[name=password]", "password");
  await act(async () => { Simulate.submit(el("form")); });
  input("[name=code]", "12345");
  await clickAsync(".admin-resend");
  expect(query(".admin-resend")).toBeNull();
  expect(el<HTMLInputElement>("[name=code]").value).toBe("");
  input("[name=code]", "09876");
  await act(async () => { Simulate.submit(el("form")); });
  expect(fetch.mock.calls.map(([path]) => path)).toEqual([
    "/api/user/login", "/api/email/auth/code", "/api/email/auth/code", "/api/user/login/verify",
  ]);
  for (const [, options] of fetch.mock.calls.slice(1, 3))
    expect(JSON.parse(options.body)).toEqual({email});
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({
    user_id: "admin", email_verify_token: "replacement", auth_code: "09876",
  });
});

test("admin code accepts five digits, paste and retries without requesting a new email", async () => {
  await mountLogin();
  const admin = {
    member_id: "00000000-0000-4000-8000-000000000001",
    user_id: "adminUser", name: "Admin", role: "ADMIN",
  };
  fetch.mockResolvedValueOnce(response({...admin, email: "admin@example.com", email_verify_token: "challenge"}))
    .mockResolvedValueOnce({ok: false, status: 400, json: async () => ({error_code: 206})})
    .mockResolvedValueOnce(response({...admin, access_token: "verified"}));
  input("[name=id]", "ADMINUSER");
  input("[name=password]", "password");
  await act(async () => { Simulate.submit(el("form")); });
  input("[name=code]", "0a12");
  expect(el<HTMLInputElement>("[name=code]").value).toBe("012");
  expect(el<HTMLButtonElement>("form .primary").disabled).toBe(true);
  await act(async () => { Simulate.submit(el("form")); });
  expect(fetch).toHaveBeenCalledTimes(1);
  act(() => { Simulate.paste(el("[name=code]"), {clipboardData: {getData: () => "01 234"} as unknown as DataTransfer}); });
  expect(el(".admin-digits").textContent).toBe("01234");
  await act(async () => { Simulate.submit(el("form")); });
  expect(el('[role="alert"]').textContent).toContain("만료");
  expect(document.cookie).not.toContain("accessToken=");
  input("[name=code]", "54321");
  await act(async () => { Simulate.submit(el("form")); });
  expect(fetch.mock.calls.slice(1).map(([path]) => path)).toEqual(["/api/user/login/verify", "/api/user/login/verify"]);
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({
    user_id: admin.user_id, email_verify_token: "challenge", auth_code: "54321",
  });
  expect(document.cookie).toContain("accessToken=verified");
});

test.each([undefined, null, "  "])("missing admin challenge (%s) never triggers another email", async token => {
  await mountLogin();
  fetch.mockResolvedValueOnce(response({user_id: "otherAdmin", role: "ADMIN", email_verify_token: token}));
  input("[name=id]", "otherAdmin");
  input("[name=password]", "password");
  await act(async () => { Simulate.submit(el("form")); });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(el('[role="alert"]').textContent).toContain("인증 정보를 받지 못했습니다");
  expect(query("[name=code]")).toBeNull();
  expect(document.cookie).not.toContain("accessToken=");
});

test("refresh losing ADMIN closes the active career screen", async () => {
  jest.useFakeTimers();
  document.cookie = "refreshToken=test; Path=/";
  await signedIn("ADMIN");
  fetch.mockResolvedValueOnce(response([]));
  await clickAsync("nav a[href*=career]");
  expect(el(".hero h1").textContent).toBe("채용 공고");
  fetch.mockResolvedValueOnce(response({access_token: "renewed", role: "USER"}));
  await act(async () => { jest.advanceTimersByTime(3300000); });
  expect(el("nav").textContent).not.toContain("채용 공고");
  expect(el("nav").textContent).not.toContain("이력서 준비");
  expect(el(".home-page")).toBeTruthy();
  expect(fetch.mock.calls.filter(([path]) => path === "/api/my-career")).toHaveLength(1);
});

async function traverse(action = () => window.history.back()) {
  await act(async () => {
    const popped = new Promise(resolve => window.addEventListener("popstate", resolve, {once: true}));
    action();
    await popped;
  });
}

test("back and forward restore the tab, search, list layout and detail", async () => {
  await signedIn();
  click("nav a[href*=glossary]");
  click("nav a[href*=interview]");
  const title = el(".story strong").textContent;
  input("header input", lessons[0].title);
  click('[aria-label="격자 보기"]');
  click(".story");
  expect(el(".reader h1").textContent).toBe(lessons[0].title);
  await traverse();
  expect(el<HTMLInputElement>("header input").value).toBe(lessons[0].title);
  expect(el(".grid .story strong").textContent).toBe(title);
  await traverse();
  expect(el<HTMLInputElement>("header input").value).toBe("");
  await traverse();
  expect(el("nav .selected").textContent).toBe("개발 용어");
  await traverse(() => window.history.forward());
  await traverse(() => window.history.forward());
  await traverse(() => window.history.forward());
  expect(el(".reader h1").textContent).toBe(lessons[0].title);
});

test("sidebar filters keep the scroll position while opening a post starts at the top", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  window.scrollY = 320;
  click("aside .tone0:not(.on)");
  expect(window.scrollTo).not.toHaveBeenCalled();
  click(".story");
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
  window.scrollY = 0;
  await traverse();
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 320);
});

test("back restores category and skips duplicate selections", async () => {
  await signedIn();
  click("nav a[href*=interview]");
  click("aside .tone0:not(.on)");
  const category = el(".heading h2").textContent;
  click("aside a.on");
  click(".story");
  await traverse();
  expect(el(".heading h2").textContent).toBe(category);
  await traverse();
  expect(el(".heading h2").textContent).toContain("전체 글");
});

test("back restores career filters and previous tabs", async () => {
  mockCareerServer([{id:41, title:"개발자", status:"지원 완료"}]);
  await signedIn("ADMIN");
  await clickAsync("nav a[href*=career]");
  (window.scrollTo as jest.Mock).mockClear();
  window.scrollY = 180;
  click("aside button:nth-of-type(2)");
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(query(".record")).toBeNull();
  await clickAsync("nav a[href*=profile]");
  await traverse();
  expect(el(".heading h2").textContent).toContain("관심");
  await traverse();
  expect(el(".record").textContent).toContain("개발자");
});

test("one back clears a whole search from the first screen", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  input("header input", "테");
  input("header input", "테스트");
  await traverse();
  expect(el<HTMLInputElement>("header input").value).toBe("");
  expect(el(".story")).toBeTruthy();
});

test("leaving notes during a pending detail request keeps the previous page", async () => {
  await signedIn();
  const row = {id: 4, title: "일정", body: "업무"};
  fetch.mockResolvedValueOnce(response([row]));
  await clickAsync("nav a[href*=memo]");
  let finish: (value: unknown) => void;
  fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  click(".story");
  expect(window.location.pathname).toBe("/memo/4");
  await traverse();
  expect(window.location.pathname).toBe("/memo");
  expect(el(".story strong").textContent).toBe("일정");
  await traverse();
  await act(async () => { finish(response(row)); });
  expect(el("nav .selected").textContent).toBe("홈");
  expect(query("dialog")).toBeNull();
  expect(query(".reader")).toBeNull();
  await traverse(() => window.history.forward());
  expect(el("nav .selected").textContent).toBe("내 메모");
});

test("going back restores scroll and branching discards forward entries", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  window.scrollY = 384;
  click(".story");
  window.scrollY = 0;
  await traverse();
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 384);
  click("nav a[href*=glossary]");
  await traverse();
  await traverse(() => window.history.forward());
  expect(el("nav .selected").textContent).toBe("개발 용어");
});

test("non-admins can read existing posts and write notes without editing posts", async () => {
  localStorage.setItem("jungs.study.member.22", JSON.stringify({
    items: [{id: "post", kind: "blog", title: "기존 글", text: "본문", part: "sec-cs"}],
    folders: [], saved: [], done: [],
  }));
  window.history.replaceState(null, "", "/interview");
  await signedIn("USER");
  click(".story");
  expect(el(".reader h1").textContent).toBe("기존 글");
  expect(el(".actions").textContent).toBe("메모 작성");
  click(".actions .primary");
  expect(el("dialog").textContent).toContain("메모 작성");
});

test("refresh losing ADMIN closes the post editor", async () => {
  jest.useFakeTimers();
  document.cookie = "refreshToken=test; Path=/";
  window.history.replaceState(null, "", "/interview");
  await signedIn("ADMIN");
  click(".heading .primary");
  expect(el("dialog")).toBeTruthy();
  fetch.mockResolvedValueOnce(response({access_token: "renewed", role: "USER"}));
  await act(async () => { jest.advanceTimersByTime(3300000); });
  expect(query("dialog")).toBeNull();
  expect(el(".heading").textContent).not.toContain("글쓰기");
});

test("reader controls persist size and theme, and focus is temporary", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  await clickAsync(".story");
  click('[aria-label="읽기 설정"]');
  expect(el("output").textContent).toBe("18px");
  click('[aria-label="글자 크게"]');
  click('[aria-label="화면 색상"] button:nth-child(2)');
  expect(document.documentElement.dataset.theme).toBe("sepia");
  click(".reading-tools .line [aria-pressed]:not(.bookmark)");
  expect(el(".reader.focused")).toBeTruthy();
  await traverse();
  expect(query(".reader")).toBeNull();
  await clickAsync(".story");
  expect(query(".reader.focused")).toBeNull();
  expect(el("output").textContent).toBe("19px");
  expect(localStorage.getItem("jungs.study.theme")).toBe("sepia");
});

test("the search index preserves lesson identities without shipping article bodies", () => {
  expect(lessons.map(x => x.id).sort()).toEqual(testLessons.map(x => x.content.id).sort());
  for (const lesson of lessons) {
    expect(lesson.text).toBe("");
    expect(lesson.html ?? lesson.sections ?? lesson.answer ?? lesson.sample).toBeUndefined();
    if (lesson.part === "sec-auth") expect(lesson.hasLabs).toBe(true);
  }
  expect(lessons.filter(x => x.part === "sec-frontend")).toHaveLength(15);
});

test("course filter, sequence search and lesson navigation", async () => {
  await signedIn();
  click("nav a[href*=interview]");
  input('[aria-label="학습 과정"]', "기술 리딩");
  expect(el(".story .level").textContent).toContain("8년차");
  expect(el(".course-picker details").textContent).toContain("복구 훈련");
  await clickAsync(".story");
  await clickAsync(".next-lesson");
  expect(el(".reader h1").textContent).toContain("CQRS");
  await traverse();
  expect(el(".reader h1").textContent).toContain("Incident");
  await traverse();
  input('[aria-label="학습 과정"]', "labs");
  input("header input", "OAuth2.0");
  expect(el(".list").textContent).toContain("PKCE");
  input("header input", "verifyAuthenticationResponse");
  await clickAsync(".story");
  expect(el(".reader h1").textContent).toContain("Passkey");
  expect(document.querySelectorAll(".security-lab")).toHaveLength(2);
  expect(el(".sequence").textContent).toContain("인증기");
  expect(el(".security-lab").textContent).toContain("verifyRegistrationResponse");
  expect(el(".security-lab .diagram svg").textContent).toContain("공개키 저장");
});

test("category review covers every lesson once, with three progressive levels", () => {
  const ids = parts.flatMap(part => part.order.map(item => item.id));
  expect(ids.sort()).toEqual(lessons.map(item => item.id).sort());
  for (const part of parts) {
    expect([...new Set(part.order.map(item => item.level))]).toEqual(
      ["핵심 복습", "실무 적용", "심화"]
    );
    expect(part.question).toBeTruthy();
    for (const item of part.order) {
      expect(lessons.find(lesson => lesson.id === item.id)?.part).toBe(part.id);
    }
  }
});

test("interview follows category order through next, back and completion", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  click('aside a[href="/msa"]');
  expect(el('[aria-label="카테고리 복습"]').textContent).toContain("0 / 5 완료");
  expect(el(".story .level").textContent).toBe("1 / 5 · 핵심 복습");
  click(".story");
  expect(el(".reader h1").textContent).toContain("모놀리식");
  click(".actions button[aria-pressed]");
  click(".next-lesson");
  expect(el(".reader h1").textContent).toContain("CAP");
  expect(el(".reader .level").textContent).toBe("2 / 5 · 핵심 복습");
  await traverse();
  await traverse();
  expect(el('[aria-label="카테고리 복습"]').textContent).toContain("1 / 5 완료");
});

test("glossary entries cover every category and link to a lesson", () => {
  const {terms}: typeof import("../features/study/data/glossary") = require("../features/study/data/glossary");
  expect(new Set(terms.map(term => term.english)).size).toBe(terms.length);
  const categories = new Set();
  for (const term of terms) {
    expect(term.name).toBeTruthy();
    expect(term).not.toHaveProperty("definition");
    categories.add(lessons.find(item => item.id === term.lessonId)?.part);
  }
  expect(categories).toEqual(new Set(parts.map(part => part.id)));
});

test.each(["USER", "ADMIN"])("glossary lookup and return for %s", async role => {
  await signedIn(role);
  const glossary = Array.from(document.querySelectorAll<HTMLAnchorElement>("nav a"))
    .find(button => button.textContent === "개발 용어");
  if (!glossary) throw Error("Missing glossary link");
  act(() => glossary.click());
  expect(el(".glossary")).toBeTruthy();
  await clickAsync('aside a[href="/glossary/auth"]');
  for (const query of ["제이더블유티", "json web token", "jwt"]) {
    input("header input", query);
    expect(el(".glossary h3").textContent).toContain("JWT");
  }
  click(".glossary article button");
  expect(el(".reader h1").textContent).toContain("JWT");
  await traverse(() => el(".reader .line button").click());
  expect(el<HTMLInputElement>("header input").value).toBe("jwt");
  expect(el("aside .on").textContent).toContain("인증 · 보안");
  input("header input", "없는개발용어");
  expect(el(".glossary .empty")).toBeTruthy();
  click(".glossary-heading button");
  expect(el<HTMLInputElement>("header input").value).toBe("");
  expect(el("aside .on").textContent).toContain("전체 용어");
  expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/token/verify", "/api/study-page?categoryId=9", expect.stringMatching(/^\/api\/study-page\/\d+$/)]);
});

test("pagination replaces results and restores the page after reading, searching and back", async () => {
  await signedIn();
  click("nav a[href*=interview]");
  const stories = () => document.querySelectorAll<HTMLElement>(".story");
  const currentPage = () => el(".pagination [aria-current]").textContent;
  expect(stories()).toHaveLength(10);
  expect(el<HTMLButtonElement>('[aria-label="이전 페이지"]').disabled).toBe(true);
  click('[aria-label="2페이지"]');
  expect(stories()).toHaveLength(10);
  expect(el(".story strong").textContent).toBe(lessons[10].title);
  click('[aria-label="격자 보기"]');
  click(".story");
  await traverse(() => el(".reader .line button").click());
  expect(currentPage()).toBe("2");
  expect(el(".grid .story strong").textContent).toBe(lessons[10].title);
  click('[aria-label="마지막 페이지"]');
  expect(currentPage()).toBe("15");
  expect(stories()).toHaveLength(10);
  expect(el<HTMLButtonElement>('[aria-label="다음 페이지"]').disabled).toBe(true);
  input("header input", lessons[0].title);
  expect(query(".pagination")).toBeNull();
  expect(el(".story strong").textContent).toBe(lessons[0].title);
  await traverse();
  expect(currentPage()).toBe("15");
  await traverse();
  expect(currentPage()).toBe("2");
  input('[aria-label="학습 과정"]', "실무");
  expect(currentPage()).toBe("1");
});

test("glossary pages replace terms and restore the page from a linked lesson", async () => {
  await signedIn("USER");
  click("nav a[href*=glossary]");
  expect(document.querySelectorAll(".glossary article")).toHaveLength(10);
  const first = el(".glossary h3").textContent;
  click('[aria-label="다음 페이지"]');
  const second = el(".glossary h3").textContent;
  expect(second).not.toBe(first);
  expect(document.querySelectorAll(".glossary article")).toHaveLength(9);
  click(".glossary article button");
  await traverse(() => el(".reader .line button").click());
  expect(el(".glossary h3").textContent).toBe(second);
  click('[aria-label="이전 페이지"]');
  expect(el(".glossary h3").textContent).toBe(first);
});

test("removing the last bookmark on a page falls back to the preceding page", async () => {
  localStorage.setItem("jungs.study.member.22", JSON.stringify({
    items: [], folders: [], saved: lessons.slice(0, 11).map(item => item.id), done: [],
  }));
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  click("aside > button:nth-of-type(2)");
  click('[aria-label="다음 페이지"]');
  expect(document.querySelectorAll<HTMLElement>(".story")).toHaveLength(1);
  click(".bookmark");
  expect(document.querySelectorAll<HTMLElement>(".story")).toHaveLength(10);
  expect(query(".pagination")).toBeNull();
});

test("resume detail, update, filter and delete use authenticated profile endpoints", async () => {
  const row = {id: 1, title: "백엔드", type: "RESUME", status: "ACTIVE", body: "초안"};
  mockCareerServer([], [row, {...row, id: 2, title: "다른 자료", type: "OTHER"}]);
  await signedIn("ADMIN");
  await clickAsync("nav a[href*=profile]");
  expect(document.querySelectorAll(".record")).toHaveLength(1);
  row.body = "최신 버전";
  await clickAsync(".record button");
  expect(el(".resume-detail").textContent).toContain("최신 버전");
  click("dialog .primary");
  input("dialog input", "시니어 백엔드");
  input("dialog select", "비활성");
  input("textarea", "성과\n기술");
  await clickAsync("dialog .primary");
  expect(el(".record .label").textContent).toBe("비활성");
  click("aside > button:nth-of-type(2)");
  expect(query(".record")).toBeNull();
  click("aside > button:nth-of-type(3)");
  expect(el(".record h2").textContent).toBe("시니어 백엔드");
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
  await clickAsync(".record button:last-child");
  confirm.mockRestore();
  expect(query(".record")).toBeNull();
  const calls = fetch.mock.calls.filter(([path]) => path.startsWith("/api/my-profile"));
  expect(calls.map(([path, options]) => {
    expect(options.headers.Authorization).toBe("Bearer example");
    return options.method + " " + path;
  })).toEqual([
    "GET /api/my-profile", "GET /api/my-profile/1", "PUT /api/my-profile/1",
    "GET /api/my-profile", "DELETE /api/my-profile/1", "GET /api/my-profile",
  ]);
  expect(JSON.parse(calls[2][1].body)).toEqual({
    title: "시니어 백엔드", type: "RESUME", status: "INACTIVE", body: "성과\n기술",
  });
});

test("a failed resume upload retains the draft and original until a successful retry", async () => {
  const key = "jungs.study.member.22";
  const original = {id: "cv", title: "기존 글", stage: "작성 중", text: "원문", job: "41"};
  localStorage.setItem(key, JSON.stringify({
    items: [], folders: [], saved: [], done: [], resume: [original],
  }));
  mockCareerServer([{id: 41, title: "채용 공고", status: "관심"}]);
  await signedIn("ADMIN");
  await clickAsync("nav a[href*=profile]");
  click(".record button:nth-child(2)");
  input("textarea", "수정한 내용");
  fetch.mockResolvedValueOnce({ok: false, status: 401, json: async (): Promise<null> => null});
  await clickAsync("dialog .primary");
  expect(el("dialog [role=alert]").textContent).toContain("로그인");
  expect(el<HTMLInputElement>("textarea").value).toBe("수정한 내용");
  expect(JSON.parse(localStorage.getItem(key) ?? "null").resume).toEqual([original]);
  await clickAsync("dialog .primary");
  const stored = JSON.parse(localStorage.getItem(key) ?? "null");
  expect(stored.resume).toEqual([]);
  expect(stored.profileJobs).toEqual({"73": "41"});
  expect(el(".record").textContent).toContain("수정한 내용");
  await clickAsync(".record button:nth-child(2)");
  expect(el<HTMLInputElement>("textarea").value).toBe("수정한 내용");
  expect(fetch.mock.calls.at(-1)[0]).toBe("/api/my-profile/73");
});

test("AI Native Engineer cases support review, exercises, search and linked terms", async () => {
  await signedIn("USER");
  click("nav a[href*=interview]");
  click('aside a[href="/ai"]');
  expect(el(".course-picker").textContent).toContain("0 / 11 완료");
  expect(el(".story strong").textContent).toContain("LLM 입문");
  await act(async () => document.querySelectorAll<HTMLElement>(".story")[9].click());
  expect(el(".case-study").textContent).toContain("코드 17.9");
  expect(el<HTMLDetailsElement>(".self-check").open).toBe(false);
  click(".self-check summary");
  expect(el<HTMLDetailsElement>(".self-check").open).toBe(true);
  expect(el(".self-check p").textContent).toContain("답변 17.9");
  click(".next-lesson");
  expect(el(".reader h1").textContent).toContain("카나리");
  click("nav a[href*=glossary]");
  input("header input", "MCP");
  click(".glossary article button");
  expect(el(".reader h1").textContent).toContain("도구 호출");
  input("header input", "Recall@k");
  expect(el(".story strong").textContent).toContain("RAG 품질 진단");
});

test("design course builds up to two senior interview exercises", async () => {
  await signedIn();
  click("nav a[href*=interview]");
  input('[aria-label="학습 과정"]', "설계");
  const design = lessons.filter(item => item.stage?.name === "설계");
  expect(design.findIndex(item => item.id === "16.8")).toBeLessThan(design.findIndex(item => item.id === "16.13"));
  input("header input", "6년차 모의 면접");
  await clickAsync(".story");
  expect(el(".case-study").textContent).toContain("코드 16.13");
  await clickAsync(".next-lesson");
  expect(el(".case-study").textContent).toContain("코드 16.14");
  expect(el(".self-check p").textContent).toContain("답변 16.14");
});

test("only web URLs inside the resume body become shortcuts in list and detail", async () => {
  const body = "포트폴리오 (https://example.com/a(b)?x=1&y=2).\n블로그 www.example.org/posts\njavascript:alert(1) https://";
  localStorage.setItem("jungs.study.member.22", JSON.stringify({
    items: [], folders: [], saved: [], done: [], profileJobs: {1: "41"},
  }));
  mockCareerServer([{id: 41, title: "공고", link: "https://jobs.example.com"}], [
    {id: 1, title: "https://title.example.com", status: "ACTIVE", type: "RESUME", body},
    {id: 2, title: "일반 이력서", status: "ACTIVE", type: "RESUME", body: "내용만 있습니다."},
  ]);
  await signedIn("ADMIN");
  await clickAsync("nav a[href*=profile]");
  expect(document.querySelectorAll(".record a")).toHaveLength(2);
  await clickAsync(".record button");
  for (const selector of [".resume-excerpt", ".resume-detail .plain"]) {
    const content = el(selector);
    expect(content.textContent).toBe(body);
    const links = Array.from<HTMLAnchorElement>(content.querySelectorAll("a"));
    expect(links.map(link => link.href)).toEqual([
      "https://example.com/a(b)?x=1&y=2", "https://www.example.org/posts",
    ]);
    for (const link of links) {
      expect(link.target).toBe("_blank");
      expect(link.rel).toContain("noopener");
    }
  }
});

async function beginRegistration() {
  window.history.replaceState(null, "", "/#register");
  await mount();
  click(".agree-all input");
  click(".agreements .primary");
}

test("signup follows the login link, respects the theme and requires each agreement", async () => {
  await mountLogin();
  click(".theme-toggle");
  await act(async () => {
    const changed = new Promise(resolve => window.addEventListener("hashchange", resolve, {once:true}));
    el(".auth-switch a").click();
    await changed;
  });
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(el<HTMLButtonElement>(".agreements .primary").disabled).toBe(true);
  click('.agreements [aria-controls="privacy"]');
  expect(el("#privacy").hidden).toBe(false);
  expect(el("#privacy").textContent).toContain("개인정보의 수집");
  click(".agree-all input");
  click(".agreements .line input");
  expect(el<HTMLInputElement>(".agree-all input").checked).toBe(false);
  expect(el<HTMLButtonElement>(".agreements .primary").disabled).toBe(true);
  click(".agreements .line input");
  expect(el<HTMLInputElement>(".agree-all input").checked).toBe(true);
  click(".agreements .primary");
  expect(el("[name=user_id]")).toBeTruthy();
  click(".auth-switch button");
  expect(el("[name=id]")).toBeTruthy();
  expect(window.location.hash).toBe("");
  expect(fetch).not.toHaveBeenCalled();
});

test("registration checks the ID, verifies the latest email code and returns to login", async () => {
  await beginRegistration();
  input("#new-id", "dev+study");
  input("[name=user_pw]", "sample-password");
  input("[name=confirmation]", "different");
  expect(el('[role="alert"]').textContent).toContain("일치하지");
  input("[name=confirmation]", "sample-password");
  input("[name=name]", "홍길동");
  input("#new-email", "dev@example.com");
  await clickAsync(".signup .primary");
  expect(el('[role="alert"]').textContent).toContain("중복 확인");
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValueOnce(response(false));
  await clickAsync("#new-id + button");
  expect(el<HTMLButtonElement>("#new-id").disabled).toBe(true);
  await clickAsync(".signup .primary");
  expect(el('[role="alert"]').textContent).toContain("이메일 인증");
  fetch.mockResolvedValueOnce(response({email_verify_token:"first"}));
  await clickAsync("#new-email + button");
  input("#new-code", "111111");
  fetch.mockResolvedValueOnce(response({email_verify_token:"latest"}));
  await clickAsync("#new-email + button");
  expect(el<HTMLInputElement>("#new-code").value).toBe("");
  input("#new-code", "222222");
  fetch.mockResolvedValueOnce({ok:true, json:async () => ({error_code:12})});
  await clickAsync("#new-code + button");
  expect(el('[role="alert"]').textContent).toContain("인증 코드");
  input("#new-code", "333333");
  fetch.mockResolvedValueOnce(response(true));
  await clickAsync("#new-code + button");
  expect(el<HTMLButtonElement>("#new-email").disabled).toBe(true);
  expect(query("#new-code")).toBeNull();
  fetch.mockResolvedValueOnce(response("success"));
  await clickAsync(".signup .primary");
  expect(fetch.mock.calls.map(([path, options]) => [options.method, path])).toEqual([
    ["GET", "/api/user/check/userId?user_id=dev%2Bstudy"],
    ["POST", "/api/email/auth/code"], ["POST", "/api/email/auth/code"],
    ["POST", "/api/email/verify/code"], ["POST", "/api/email/verify/code"],
    ["POST", "/api/user/register"],
  ]);
  expect(fetch.mock.calls[0][1].headers["Content-Type"]).toBe("application/json");
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({email:"dev@example.com"});
  expect(JSON.parse(fetch.mock.calls[4][1].body)).toEqual({
    email:"dev@example.com", email_verify_token:"latest", auth_code:"333333",
  });
  expect(JSON.parse(fetch.mock.calls[5][1].body)).toEqual({
    user_id:"dev+study", user_pw:"sample-password", name:"홍길동", email:"dev@example.com",
  });
  expect(el<HTMLInputElement>("[name=id]").value).toBe("dev+study");
  expect(el<HTMLInputElement>("[name=password]").value).toBe("");
  expect(el('[role="status"]').textContent).toContain("가입이 완료");
  expect(document.cookie).not.toContain("accessToken");
});

test("duplicate IDs and changed email addresses cannot reuse a prior check", async () => {
  await beginRegistration();
  input("#new-id", "used");
  fetch.mockResolvedValueOnce(response(true));
  await clickAsync("#new-id + button");
  expect(el<HTMLButtonElement>("#new-id").disabled).toBe(false);
  expect(el('[role="alert"]').textContent).toContain("사용 중");
  input("#new-id", "available");
  fetch.mockResolvedValueOnce(response(false));
  await clickAsync("#new-id + button");
  click("#new-id + button");
  expect(el<HTMLButtonElement>("#new-id").disabled).toBe(false);
  input("#new-email", "invalid");
  await clickAsync("#new-email + button");
  expect(fetch).toHaveBeenCalledTimes(2);
  input("#new-email", "first@example.com");
  fetch.mockResolvedValueOnce(response({email_verify_token:"unused"}));
  await clickAsync("#new-email + button");
  input("#new-code", "111111");
  input("#new-email", "second@example.com");
  expect(query("#new-code")).toBeNull();
  expect(el("#new-email + button").textContent).toBe("인증 요청");
});

test("each tab has a shareable path and navigation restores paths across a reload", async () => {
  mockCareerServer();
  await signedIn("ADMIN");
  expect(Array.from(document.querySelectorAll<HTMLAnchorElement>("nav a"), a => a.pathname)).toEqual([
    "/", "/interview", "/glossary", "/code", "/learning", "/memo", "/career", "/profile",
  ]);
  click('nav a[href="/interview"]');
  input("header input", "Spring");
  const articlePath = el<HTMLAnchorElement>(".story").pathname;
  click(".story");
  expect(window.location.pathname + window.location.search + window.location.hash).toBe(articlePath);
  await clickAsync('nav a[href="/career"]');
  expect(window.location.pathname).toBe("/career");
  await clickAsync('nav a[href="/profile"]');
  expect(window.location.pathname).toBe("/profile");
  act(() => root.unmount());
  await mount();
  expect(el("nav .selected").textContent).toBe("이력서 준비");
  await traverse();
  expect(window.location.pathname).toBe("/career");
  expect(el("nav .selected").textContent).toBe("채용 공고");
  await traverse(() => window.history.forward());
  expect(el("nav .selected").textContent).toBe("이력서 준비");
  click(".brand");
  expect(window.location.pathname).toBe("/");
});

test.each(["/career", "/profile"])("non-admin direct visit to %s opens home without private requests", async (path: string) => {
  window.history.replaceState(null, "", path);
  await signedIn("USER");
  expect(window.location.pathname).toBe("/");
  expect(el("nav .selected").textContent).toBe("홈");
  expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/token/verify"]);
});

test("a direct memo URL survives social login", async () => {
  window.history.replaceState(null, "", "/memo");
  expect(startSocial("google", "http://localhost:3000")).toBe("https://jungs-auth.dev/memo#social=google");
  startSocial("google", "https://jungs-auth.dev");
  window.history.replaceState(null, "", "/#state=test&idp_type=google");
  fetch.mockResolvedValueOnce(response({idp_type: "google", idp_user_id: "123"}))
    .mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response({access_token: "example", member_id: 22}))
    .mockResolvedValueOnce(response([]));
  await mount();
  expect(window.location.pathname).toBe("/memo");
  expect(el("nav .selected").textContent).toBe("내 메모");
  expect(fetch.mock.calls.at(-1)[0]).toBe("/api/memo");
});

test("glossary deep link and linked interview update the URL", async () => {
  window.history.replaceState(null, "", "/glossary/");
  await signedIn();
  expect(window.location.pathname).toBe("/glossary");
  click(".glossary article button");
  expect(window.location.pathname).toMatch(/^\/[a-z0-9-]+\/\d+$/);
  await traverse();
  expect(window.location.pathname).toBe("/glossary");
});

test.each(["/code", "/code/unique", "/login", "/login/", "/account", "/memo", "/profile", "/career", "/learning",
  "/mypage", "/profile/missing?next=/memo#register", "/not/a/tab/"])(
  "signed-out visit to %s lands on /login", async (path: string) => {
    window.history.replaceState(null, "", path);
    await mount();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/login");
    expect(el('[aria-label="로그인"]')).toBeTruthy();
    expect(query(".not-found")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  }
);

test("signed-in users opening /login go to the dashboard", async () => {
  window.history.replaceState(null, "", "/login");
  await signedIn("USER");
  expect(window.location.pathname).toBe("/");
  expect(el(".home-page")).toBeTruthy();
});

test("login restores the requested tab after reload, logout returns to /login", async () => {
  window.history.replaceState(null, "", "/interview");
  await mount();
  click(".login");
  expect(window.location.pathname).toBe("/login");
  act(() => root.unmount());
  await mount();
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22, role: "USER"}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/interview");
  expect(el("nav .selected").textContent).toBe("기술면접 백과");
  click(".login");
  click(".account-page .logout");
  expect(window.location.pathname).toBe("/login");
});

test("a signed-in user sees a themed 404 with a home link for unknown paths", async () => {
  window.history.replaceState(null, "", "/mypage?guide=1");
  await signedIn("ADMIN");
  expect(window.location.pathname + window.location.search).toBe("/mypage?guide=1");
  expect(el(".not-found h1").textContent).toContain("페이지를 찾을 수 없습니다");
  expect(el(".not-found strong").textContent).toBe("404");
  expect(el(".not-found a").getAttribute("href")).toBe("/");
  click(".not-found .theme-toggle");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(query("iframe")).toBeNull();
  expect(query("nav")).toBeNull();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/token/verify"]);
});

test.each([true, false])("back to unknown path and forward, logged in: %s", async loggedIn => {
  window.history.replaceState(null, "", "/mypage");
  window.history.pushState(null, "", "/interview");
  if (loggedIn) await signedIn();
  else await mount();
  await traverse();
  expect(window.location.pathname).toBe(loggedIn ? "/mypage" : "/login");
  expect(el(loggedIn ? ".not-found" : '[aria-label="로그인"]')).toBeTruthy();
  await traverse(() => window.history.forward());
  expect(window.location.pathname).toBe("/interview");
  expect(el("nav .selected")).toBeTruthy();
});

test.each(["", "x." + btoa(JSON.stringify({sub: "22", exp: 1})) + ".x"])(
  "restores a missing or expired AT (%s) and rotates the RT", async token => {
    document.cookie = "memberId=22; Path=/";
    document.cookie = "refreshToken=old; Path=/";
    document.cookie = "accessToken=" + token + "; Path=/";
    fetch.mockResolvedValueOnce(response({access_token: "fresh", refresh_token: "new"}));
    await mount();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/token/refresh", expect.objectContaining({
      body: JSON.stringify({member_id: "22"}),
      headers: expect.objectContaining({"x-refresh-token": "old"}),
      mode: "same-origin", redirect: "error", cache: "no-store", referrerPolicy: "no-referrer",
    }));
    expect(document.cookie).toContain("refreshToken=new");
    expect(document.cookie).toContain("accessToken=fresh");
    expect(el("nav")).toBeTruthy();
  }
);

test("verification 401 recovers with the existing RT", async () => {
  document.cookie = "refreshToken=old; Path=/";
  fetch.mockResolvedValueOnce({ok: false, status: 401})
    .mockResolvedValueOnce(response({access_token: "fresh"}));
  await signedIn();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/token/verify", "/api/token/refresh"]);
  expect(document.cookie).toContain("refreshToken=old");
  expect(el("nav")).toBeTruthy();
});

test("memo write retries once with the same body and a fresh bearer token", async () => {
  document.cookie = "refreshToken=old; Path=/";
  await signedIn();
  fetch.mockResolvedValueOnce(response([]));
  await clickAsync("nav a[href*=memo]");
  click(".heading .primary");
  input("dialog input", "오늘 할 일");
  input("dialog select", parts[0].id);
  input("textarea", "API 개발");
  fetch.mockClear();
  fetch.mockResolvedValueOnce({ok: false, status: 401})
    .mockResolvedValueOnce(response({access_token: "fresh"}))
    .mockResolvedValueOnce({ok: false, status: 401});
  await clickAsync("dialog .primary");
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/memo", "/api/token/refresh", "/api/memo"]);
  const [[, first], , [, retry]] = fetch.mock.calls;
  expect(first.headers.Authorization).toBe("Bearer example");
  expect(retry).toEqual({...first, headers: {...first.headers, Authorization: "Bearer fresh"}});
  expect(query("nav")).toBeNull();
});

test("late refresh cannot undo logout", async () => {
  jest.useFakeTimers();
  document.cookie = "refreshToken=old; Path=/";
  await signedIn();
  let finish: (value: unknown) => void;
  fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  act(() => jest.advanceTimersByTime(3300000));
  click(".login");
  click(".account-page .logout");
  await act(async () => { finish(response({access_token: "fresh", refresh_token: "new"})); });
  expect(document.cookie).not.toContain("Token=");
  expect(query("nav")).toBeNull();
});

test("concurrent career and profile 401s share a single refresh", async () => {
  document.cookie = "refreshToken=old; Path=/";
  await signedIn("ADMIN");
  fetch.mockClear();
  fetch.mockImplementation(async (path, { headers }) => {
    if (path === "/api/token/refresh") return response({access_token: "fresh"});
    return headers.Authorization === "Bearer fresh" ? response([]) : {ok: false, status: 401};
  });
  await clickAsync('nav a[href="/profile"]');
  const paths = fetch.mock.calls.map(([path]) => path);
  expect(paths.filter(path => path === "/api/token/refresh")).toHaveLength(1);
  for (const url of ["/api/my-profile", "/api/my-career"]) {
    expect(paths.filter(path => path === url)).toHaveLength(2);
  }
});

test("access and refresh cookie lifetimes are independent", async () => {
  const cookies = jest.spyOn(Document.prototype, "cookie", "set");
  try {
    await mountLogin();
    fetch.mockResolvedValueOnce(response({access_token: "at", refresh_token: "rt", member_id: 22}));
    input("[name=id]", "study");
    input("[name=password]", "test");
    await act(async () => { Simulate.submit(el("form")); });
    expect(cookies).toHaveBeenCalledWith(expect.stringMatching(/^accessToken=at;.*Max-Age=3600/));
    expect(cookies).toHaveBeenCalledWith(expect.stringMatching(/^refreshToken=rt;.*SameSite=Strict; Max-Age=1209600/));
    expect(cookies).toHaveBeenCalledWith(expect.stringMatching(/^memberId=22;.*Max-Age=1209600/));
  } finally {
    cookies.mockRestore();
  }
});

test("the full course visits each part once and stages partition the same topics", () => {
  const {stages}: typeof import("../features/study/data/curriculum") = require("../features/study/data/curriculum");
  expect(stages.flatMap(s => s.ids).sort()).toEqual(lessons.map(l => l.id).sort());
  expect(lessons.map(l => l.id)).toEqual(parts.flatMap(part => part.order.map(x => x.id)));
  expect(lessons.filter((item, i) => item.part !== lessons[i - 1]?.part)).toHaveLength(parts.length);
  const order = lessons.map(l => l.id);
  for (const [before, after] of [["18.4","5.1"], ["18.12","16.3"], ["18.17","5.4"],
      ["8.4","8.5"], ["16.8","16.13"], ["15.2","16.14"]]) {
    expect(order.indexOf(before)).toBeLessThan(order.indexOf(after));
  }
});

test("a part ends with a handoff and back restores the previous part", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn();
  click('aside a[href="/start"]');
  act(() => Array.from(document.querySelectorAll<HTMLElement>(".story")).at(-1)?.click());
  expect(el(".next-lesson").textContent).toContain(parts[1].name);
  await clickAsync(".next-lesson");
  expect(el(".reader h1").textContent).toBe(lessons[parts[0].order.length].title);
  await traverse();
  await clickAsync(".prev-lesson");
  expect(el(".reader h1").textContent).toBe(lessons[parts[0].order.length - 2].title);
});

test("practice respects the search pool and self-assessment schedules reviews", async () => {
  await signedIn();
  click("nav a[href*=interview]");
  input('[aria-label="학습 과정"]', "입문");
  expect(el(".course-picker").textContent).toContain("0 / 32");
  input("header input", lessons[0].title);
  await clickAsync(".course-picker button");
  expect(el(".reader h1").textContent).toBe(lessons[0].title);
  expect(el<HTMLDetailsElement>(".self-check").open).toBe(false);
  expect(query(".stage-box")).toBeNull();
  click(".case-study button");
  expect(el(".stage-box")).toBeTruthy();
  click(".study-review [role=group] button");
  expect(el(".study-review [role=status]")).toBeTruthy();
  await traverse();
  input("header input", "");
  input('[aria-label="학습 과정"]', "weak");
  expect(el(".story strong").textContent).toBe(lessons[0].title);
  input('[aria-label="학습 과정"]', "due");
  expect(query(".story")).toBeNull();
  const saved = JSON.parse(localStorage.getItem("jungs.study.member.22") ?? "null");
  const due = saved.ratings[lessons[0].id].due;
  expect(due).toBeGreaterThan(Date.now());
  const now = jest.spyOn(Date, "now").mockReturnValue(due);
  input('[aria-label="학습 과정"]', "mock");
  expect(el(".course-picker").textContent).toContain("0 / 7");
  input('[aria-label="학습 과정"]', "due");
  expect(el(".story strong").textContent).toBe(lessons[0].title);
  now.mockRestore();
});

async function startRecovery() {
  await mountLogin();
  await act(async () => {
    const changed = new Promise(resolve => window.addEventListener("hashchange", resolve, {once: true}));
    el('a[href="#recover"]').click();
    await changed;
  });
}
const recoveryToken = "aB123cD456eF789gH012";
const recoveryError = (error_code: number) => ({ok: false, status: 400, json: async () => ({error_code})});

test("recovery checks ID before matching the email and requires a verified reset", async () => {
  await startRecovery();
  expect(query("#recover-email")).toBeNull();
  input("#recover-id", " me+study ");
  fetch.mockResolvedValueOnce(response(false));
  await clickAsync("form .primary");
  expect(fetch.mock.calls[0][0]).toBe("/api/user/check/userId?user_id=me%2Bstudy");
  expect(el("[role=alert]").textContent).toContain("등록되지");
  expect(query("#recover-email")).toBeNull();

  fetch.mockResolvedValueOnce(response(true));
  await clickAsync("form .primary");
  expect(el<HTMLButtonElement>("#recover-id").disabled).toBe(true);
  input("#recover-email", "other@example.org");
  fetch.mockResolvedValueOnce(recoveryError(108));
  await clickAsync("form .primary");
  expect(el("[role=alert]").textContent).toContain("가입 이메일");
  expect(query("#recover-code")).toBeNull();

  input("#recover-email", "me@example.org");
  fetch.mockResolvedValueOnce(response(recoveryToken));
  await clickAsync("form .primary");
  const identity = {user_id: "me+study", email: "me@example.org"};
  expect(fetch.mock.calls.at(-1)[0]).toBe("/api/user/reset/code");
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual(identity);
  expect(el<HTMLInputElement>("#recover-code").maxLength).toBe(5);
  input("#recover-code", "1234");
  expect(el<HTMLInputElement>("#recover-code").checkValidity()).toBe(false);
  input("#recover-code", "00123");
  expect(el<HTMLInputElement>("#recover-code").checkValidity()).toBe(true);
  input("[name=new_user_pw]", "new-password");
  input("[name=confirmation]", "different");
  await clickAsync("form .primary");
  expect(el("[role=alert]").textContent).toContain("일치하지");
  expect(fetch).toHaveBeenCalledTimes(4);
  input("[name=confirmation]", "new-password");
  fetch.mockResolvedValueOnce(recoveryError(206));
  await clickAsync("form .primary");
  expect(el("[role=alert]").textContent).toContain("만료");
  fetch.mockResolvedValueOnce(response("success"));
  await clickAsync("form .primary");
  expect(fetch.mock.calls.at(-1)[0]).toBe("/api/user/reset/password");
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({
    ...identity, email_verify_token: recoveryToken, auth_code: "00123", new_user_pw: "new-password",
  });
  expect(el<HTMLInputElement>("[name=id]").value).toBe("me+study");
  expect(el<HTMLInputElement>("[name=password]").value).toBe("");
  expect(el("[role=status]").textContent).toContain("비밀번호가 변경");
  expect(window.location.hash).toBe("");
});

test("changing the account invalidates recovery steps and resending clears the previous code", async () => {
  window.history.replaceState(null, "", "/login#recover");
  await mount();
  input("#recover-id", "member");
  fetch.mockResolvedValueOnce(response(true));
  await clickAsync("form .primary");
  input("#recover-email", "user@example.org");
  fetch.mockResolvedValueOnce(response(recoveryToken));
  await clickAsync("form .primary");
  input("#recover-code", "12345");
  const latestToken = "bbbb" + recoveryToken.slice(4);
  fetch.mockResolvedValueOnce(response(latestToken));
  await clickAsync("#recover-code + button");
  expect(el<HTMLInputElement>("#recover-code").value).toBe("");
  input("#recover-code", "54321");
  input("[name=new_user_pw]", "new-password");
  input("[name=confirmation]", "new-password");
  fetch.mockResolvedValueOnce(recoveryError(107));
  await clickAsync("form .primary");
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body).email_verify_token).toBe(latestToken);
  expect(el("[role=alert]").textContent).toContain("기존 비밀번호");
  expect(el<HTMLInputElement>("#recover-code").value).toBe("54321");
  click("#recover-email + button");
  expect(query("[name=new_user_pw]")).toBeNull();
  expect(el<HTMLButtonElement>("#recover-email").disabled).toBe(false);
  click("#recover-id + button");
  expect(query("#recover-email")).toBeNull();
  expect(el<HTMLButtonElement>("#recover-id").disabled).toBe(false);
  click(".auth-switch button");
  expect(el("[name=id]")).toBeTruthy();
});

test("recovery stays on email verification when the token response is invalid", async () => {
  await startRecovery();
  input("#recover-id", "member");
  fetch.mockResolvedValueOnce(response(true));
  await clickAsync("form .primary");
  input("#recover-email", "user@example.org");
  for (const token of [null, "", "aaaa1111-2222-3333-4444-555555555555", {email_verify_token: recoveryToken}]) {
    fetch.mockResolvedValueOnce(response(token));
    await clickAsync("form .primary");
    expect(query("#recover-code")).toBeNull();
    expect(el("[role=alert]").textContent).toContain("발송을 확인할 수 없습니다");
  }
});

test.each(["/", "/interview", "/glossary"])("guests browse %s without private data", async (path: string) => {
  window.history.replaceState(null, "", path);
  await mount();
  expect(el<HTMLAnchorElement>("nav .selected").pathname).toBe(path);
  expect(document.querySelectorAll("nav [aria-label*='로그인 필요']")).toHaveLength(3);
  expect(query(".admin-menu")).toBeNull();
  await clickAsync(path === "/" ? ".blog-post" : path === "/glossary" ? ".glossary article button" : ".story");
  expect(el(".reader")).toBeTruthy();
  click(".bookmark");
  expect(el("dialog").textContent).toContain("로그인하기");
  expect(Object.keys(localStorage).some(key => key.startsWith("jungs.study.member."))).toBe(false);
  expectPublicReads();
});

test("locked learning tab returns after sign-in and tracks reading and review", async () => {
  await mount();
  click('nav a[href="/learning"]');
  expect(window.location.pathname).toBe("/");
  click("dialog .primary");
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/learning");
  expect(el(".learning-home")).toBeTruthy();
  click('nav a[href="/interview"]');
  click(".bookmark");
  click(".story");
  click(".study-review button");
  click('nav a[href="/learning"]');
  expect(el(".learning-home p").textContent).toContain("연속 학습 1일");
  expect(el(".story strong").textContent).toContain(lessons[0].title);
  for (const n of [2, 4]) {
    click(".learning-filters button:nth-child(" + n + ")");
    expect(el(".story strong").textContent).toContain(lessons[0].title);
  }
  click(".story");
  await traverse(() => el("article .line button").click());
  expect(el(".learning-filters [aria-pressed=true]").textContent).toContain("취약 질문");
});

test("locked memo tab offers registration without loading memos", async () => {
  await mount();
  click('nav a[href="/memo"]');
  click("dialog .actions button:last-child");
  expect(window.location.hash).toBe("#register");
  expect(window.history.state.returnTab).toBe("notes");
  expect(el(".agreements")).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
});

test("admin dropdown closes on selection", async () => {
  mockCareerServer();
  await signedIn("ADMIN");
  click(".admin-menu summary");
  expect(el<HTMLDetailsElement>(".admin-menu").open).toBe(true);
  await clickAsync('.admin-menu a[href="/career"]');
  expect(el<HTMLDetailsElement>(".admin-menu").open).toBe(false);
  expect(el(".admin-menu summary").textContent).toContain("채용 공고");
});

test("the public guide rejects unverified HTML", async () => {
  fetch.mockResolvedValueOnce(response({isPublished: true, content: {pageType: "GUIDE", html: "<script>bad()</script>"}}));
  window.history.replaceState(null, "", "/interview?guide=1");
  await mount();
  expect(query("iframe")).toBeNull();
  expect(el("[role=alert]").textContent).toContain("원문");
  expectPublicReads();
});

test("browsing after logout hides personal progress and prevents writes", async () => {
  window.history.replaceState(null, "", "/interview");
  await signedIn("ADMIN");
  click(".bookmark");
  await clickAsync(".story");
  click(".actions button[aria-pressed]");
  const stored = localStorage.getItem("jungs.study.member.22");
  click(".login");
  click(".account-page .logout");
  click(".browse-link");
  expect(query(".home-resume")).toBeNull();
  click('nav a[href="/interview"]');
  expect(el(".bookmark").getAttribute("aria-pressed")).toBe("false");
  expect(query(".done")).toBeNull();
  expect(query(".admin-menu")).toBeNull();
  await clickAsync(".story");
  click(".actions .primary");
  expect(el("dialog").textContent).toContain("로그인하기");
  expect(localStorage.getItem("jungs.study.member.22")).toBe(stored);
  expect(pageCalls().at(-1)[1]).toMatchObject({method: "GET", credentials: "omit"});
});

test("every public page has a unique numeric ID and a reversible URL", async () => {
  await mount();
  const {terms}: typeof import("../features/study/data/glossary") = require("../features/study/data/glossary");
  const {routeAt, viewPath} = require("./routes");
  const ids = new Set();
  for (const [tab, items] of [["interview", [...lessons, sheet]], ["glossary", terms]] as const) {
    for (const item of items) {
      expect(Number.isSafeInteger(item.pageId)).toBe(true);
      expect(ids.has(item.pageId)).toBe(false);
      ids.add(item.pageId);
      const id = "id" in item ? item.id : item.pageId;
      const path = viewPath({tab, id});
      const part = "part" in item ? item.part : lessons.find(lesson => lesson.id === item.lessonId)?.part;
      if (!part) throw Error("Missing study part");
      const parent = (tab === "glossary" ? "/glossary/" : "/") + part.replace(/^sec-/, "");
      expect(path).toBe(parent + "/" + item.pageId);
      expect(routeAt(path)).toMatchObject({id: tab, itemId: id, pageId: item.pageId});
      expect(routeAt(parent + "/" + item.sourcePageId).path).toBe(path);
    }
  }
});

test("direct lesson, clipboard, next, back, reload and list", async () => {
  window.history.replaceState(null, "", "/interview/10001/");
  await mount();
  expect(el(".reader h1").textContent).toContain("프로세스");
  expect(window.location.pathname).toBe("/cs/14");
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {configurable: true, value: {writeText}});
  try {
    await clickAsync(".copy-link");
    expect(writeText).toHaveBeenCalledWith(window.location.origin + "/cs/14");
    expect(el(".copy-link").textContent).toContain("복사 완료");
  } finally {
    Reflect.deleteProperty(navigator, "clipboard");
  }
  click(".next-lesson");
  expect(window.location.pathname).not.toBe("/cs/14");
  await traverse();
  expect(window.location.pathname).toBe("/cs/14");
  act(() => root.unmount());
  await mount();
  expect(el(".reader h1").textContent).toContain("프로세스");
  await clickAsync(".reading-tools button");
  expect(window.location.pathname).toBe("/cs");
  expect(el(".story")).toBeTruthy();
  expectPublicReads();
});

test("term title opens a shareable detail and retains search on return", async () => {
  window.history.replaceState(null, "", "/glossary");
  await mount();
  input("header input", "JVM");
  click(".glossary h3 a");
  expect(window.location.pathname).toBe("/glossary/jvm/136");
  expect(el(".glossary h1").textContent).toContain("자바 가상 머신");
  await clickAsync(".copy-link");
  expect(el<HTMLInputElement>(".manual-link input").value).toBe(window.location.origin + "/glossary/jvm/136");
  click(".glossary article button");
  expect(window.location.pathname).toBe("/jvm/" + lessons.find(x => x.id === "4.1")?.pageId);
  await traverse();
  expect(window.location.pathname).toBe("/glossary/jvm/136");
  await traverse(() => el(".term-tools button").click());
  expect(window.location.pathname).toBe("/glossary");
  expect(el<HTMLInputElement>("header input").value).toBe("JVM");
});

test("login from a selected article returns to its numeric URL", async () => {
  await mount();
  click('nav a[href="/interview"]');
  click(".story");
  const target = window.location.pathname;
  click(".login");
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe(target);
  expect(el(".reader h1").textContent).toBe(lessons[0].title);
});

test.each(["/interview/99999", "/interview/20001", "/glossary/10001", "/glossary/abc"])(
  "unrecognized public page %s renders a 404 without login", async (path: string) => {
    window.history.replaceState(null, "", path);
    await mount();
    expect(el(".not-found")).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  }
);

test("home opens the interview guide and each built-in part has a stable address", async () => {
  const {matrix} = require("../features/study/library");
  const {routeAt, viewPath} = require("./routes");
  await mount();
  expect(el("nav").textContent).not.toContain("공부 기록");
  click('nav a[href="/interview"]');
  expect(window.location.pathname).toBe("/interview");
  for (const [tab, base, categories] of [
    ["interview", "/interview", [...parts, matrix]],
    ["glossary", "/glossary", parts],
    ["notes", "/memo", [...parts, matrix]],
  ]) {
    if (tab === "glossary") click('nav a[href="/glossary"]');
    for (const part of categories) {
      const path = (tab === "interview" ? "" : tab === "notes" ? "/memo/part" : base) + "/" + part.slug;
      expect(viewPath({tab, filter: part.id})).toBe(path);
      expect(routeAt(path)).toMatchObject({id: tab, filter: part.id});
      if (tab !== "notes") expect(el('aside a[href="' + path + '"]').textContent).toContain(part.name);
    }
    expect(viewPath({tab, filter: "private-folder"})).toBe(base);
  }
});

test("part reload, article URL and list return preserve the selected part", async () => {
  window.history.replaceState(null, "", "/interview");
  await mount();
  click('aside a[href="/spring"]');
  expect(window.location.pathname).toBe("/spring");
  act(() => root.unmount());
  await mount();
  expect(el("aside .on").textContent).toContain("Spring");
  expect(el(".heading h2").textContent).toContain("Spring");
  const path = el<HTMLAnchorElement>(".story").pathname;
  click(".story");
  expect(path).toMatch(/^\/spring\/\d+$/);
  expect(window.location.pathname).toBe(path);
  await traverse(() => el(".reading-tools button").click());
  expect(window.location.pathname).toBe("/spring");
  click('aside a[href="/matrix"]');
  expect(el<HTMLAnchorElement>(".story").pathname).toBe("/matrix/135");
  click(".brand");
  expect(window.location.pathname).toBe("/");
  expectPublicReads();
});

test("a glossary part link opens its filtered list and survives login", async () => {
  window.history.replaceState(null, "", "/glossary/part/jvm/");
  await mount();
  expect(el("aside .on").textContent).toContain("JVM");
  click(".login");
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/glossary/jvm");
  expect(el("aside .on").textContent).toContain("JVM");
});

test("memo part URLs require login before loading private data", async () => {
  window.history.replaceState(null, "", "/memo/part/auth");
  await mount();
  expect(window.location.pathname).toBe("/login");
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}))
    .mockResolvedValueOnce(response([]));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/memo/part/auth");
  expect(el("aside .on").textContent).toContain("인증 · 보안");
  expect(fetch.mock.calls.at(-1)[0]).toBe("/api/memo");
});

test.each(["/part/missing", "/glossary/part/matrix"])("unknown part %s shows a 404", async (path: string) => {
  window.history.replaceState(null, "", path);
  await mount();
  expect(el(".not-found")).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
});

test("legacy algorithm list and article links use the canonical part path", async () => {
  window.history.replaceState(null, "", "/interview/part/algo/");
  await mount();
  expect(window.location.pathname).toBe("/algo");
  expect(el<HTMLAnchorElement>('.story').pathname).toBe("/algo/7");
  await clickAsync(".story");
  expect(window.location.pathname).toBe("/algo/7");
  click(".next-lesson");
  expect(window.location.pathname).toBe("/algo/8");
  act(() => root.unmount());
  await mount();
  expect(el("aside .on").textContent).toContain("알고리즘");
  await clickAsync(".reading-tools button");
  expect(window.location.pathname).toBe("/algo");
});

test.each(["/algo/14", "/part/unknown/10012", "/glossary/algo/136", "/glossary/jvm/22", "/glossary/jvm/020001", "/algo/010012"])(
  "wrong part or unknown article %s shows a 404", async (path: string) => {
    window.history.replaceState(null, "", path);
    await mount();
    expect(el(".not-found")).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  }
);

test("the guest header only offers login, registration remains on the login screen", async () => {
  await mount();
  expect(el("header").textContent).not.toContain("회원가입");
  expect(query('header a[href="/account"]')).toBeNull();
  click("header .login");
  expect(el('a[href="#register"]').textContent).toBe("회원가입");
});

test.each(["ADMIN", "USER"])("account page and learning shortcuts for %s", async role => {
  document.cookie = "name=" + encodeURIComponent("테스트 회원") + "; Path=/";
  document.cookie = "userId=study22; Path=/";
  await signedIn(role);
  click('header [aria-label="내 정보"]');
  expect(window.location.pathname).toBe("/account");
  expect(el(".account-page h1").textContent).toBe("내 정보");
  expect(el(".account-identity strong").textContent).toBe("테스트 회원");
  expect(el(".account-identity small").textContent).toBe(role === "ADMIN" ? "관리자" : "회원");
  expect(el(".account-page dd").textContent).toBe("study22");
  expect(query("header .search")).toBeNull();
  expect(el(".account-page").textContent).not.toContain("example");
  expect(fetch.mock.calls.map(([path]) => path)).toEqual(["/api/token/verify"]);
  act(() => root.unmount());
  await mount();
  click('.account-links a[href="/learning"]');
  expect(window.location.pathname).toBe("/learning");
  await traverse();
  expect(el(".account-page")).toBeTruthy();
  fetch.mockResolvedValueOnce(response([]));
  await clickAsync('.account-links a[href="/memo"]');
  expect(window.location.pathname).toBe("/memo");
});

test("direct account link restores after login even without a display name", async () => {
  window.history.replaceState(null, "", "/account");
  await mount();
  expect(query(".account-page")).toBeNull();
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/account");
  expect(el(".account-page dl").textContent).toContain("22");
  click(".logout");
  expect(query(".account-page")).toBeNull();
  expect(window.location.pathname).toBe("/login");
});

test.each([
  ["/part/algo", "/algo"],
  ["/part/algo/10012", "/algo/8"],
  ["/algo/10012", "/algo/8"],
  ["/glossary/jvm/20001", "/glossary/jvm/136"],
  ["/glossary/part/jvm", "/glossary/jvm"],
  ["/glossary/20001", "/glossary/jvm/136"],
])("previous address %s opens %s", async (oldPath, canonical) => {
  window.history.replaceState(null, "", oldPath);
  await mount();
  expect(window.location.pathname).toBe(canonical);
  expect(el("aside a.on")).toBeTruthy();
  expectPublicReads();
});

test("bookmark login restores the lesson, open sections and position once", async () => {
  window.history.replaceState(null, "", "/frontend/274");
  await mount();
  el<HTMLDetailsElement>(".stage-box").open = true;
  window.scrollY = 640;
  click(".reader .bookmark");
  click("dialog .primary");
  expect(window.location.pathname).toBe("/login");
  window.scrollY = 0;
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/frontend/274");
  expect(el<HTMLDetailsElement>(".stage-box").open).toBe(true);
  expect(window.scrollTo).toHaveBeenCalledWith(0, 640);
  expect(sessionStorage.getItem("jungs.study.readingReturn")).toBeNull();
  expect(query(".study-error")).toBeNull();
  click(".reader .bookmark");
  expect(el(".reader .bookmark").classList.contains("active")).toBe(true);
});

test("direct term link restores category after refresh, login and return to list", async () => {
  window.history.replaceState(null, "", "/glossary/jvm/136/");
  await mount();
  expect(el(".glossary h1").textContent).toContain("자바 가상 머신");
  expect(el<HTMLAnchorElement>("aside a.on").pathname).toBe("/glossary/jvm");
  click(".login");
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/glossary/jvm/136");
  act(() => root.unmount());
  await mount();
  await clickAsync(".term-tools button");
  expect(window.location.pathname).toBe("/glossary/jvm");
  expect(el(".glossary-heading").textContent).toContain("JVM");
});

test("home shows today's question, expands the subject list and opens a category", async () => {
  await mount();
  expect(window.location.pathname).toBe("/");
  expect(el("nav .selected").textContent).toBe("홈");
  expect(el(".home-question > p").textContent).toBeTruthy();
  expect(el(".home-question a")).toBeTruthy();
  expect(document.querySelectorAll(".home-grid a")).toHaveLength(8);
  click(".home-topics button");
  expect(document.querySelectorAll(".home-grid a")).toHaveLength(parts.length);
  click('.home-grid a[href="/ai"]');
  expect(window.location.pathname).toBe("/ai");
  expect(el("aside .on").textContent).toContain("AI");
  click(".brand");
  expect(el(".home-page")).toBeTruthy();
  expectPublicReads();
});

test("home searches both libraries, restores the query and handles no matches", async () => {
  await mount();
  input(".home-search input", "JWT");
  expect(document.querySelectorAll(".home-results")).toHaveLength(2);
  const term = el<HTMLAnchorElement>('.home-result[href^="/glossary/"]');
  expect(term).toBeTruthy();
  click('.home-result[href^="/glossary/"]');
  expect(window.location.pathname).toBe(term.pathname);
  await traverse(() => el(".term-tools button").click());
  expect(el<HTMLInputElement>(".home-search input").value).toBe("JWT");
  click(".home-result");
  expect(el(".reader")).toBeTruthy();
  await traverse();
  input(".home-search input", "없는검색어123456");
  expect(el(".home-page .empty")).toBeTruthy();
  input(".home-search input", "");
  expect(el(".home-topics")).toBeTruthy();
});

test("home resumes a signed-in member's latest article", async () => {
  await signedIn();
  expect(query(".home-resume")).toBeNull();
  await clickAsync(".blog-post");
  const path = window.location.pathname;
  const title = el(".reader h1").textContent;
  click(".brand");
  expect(el(".home-resume").textContent).toContain(title);
  await clickAsync(".home-resume");
  expect(window.location.pathname).toBe(path);
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/token/verify", expect.stringMatching(/^\/api\/study-page\/\d+$/)]);
});

test.each(["ADMIN", "USER"])("mobile admin links respect permissions and resize for %s", async role => {
  const original = window.matchMedia;
  const media = new EventTarget() as MediaQueryList & {matches: boolean};
  media.matches = true;
  window.matchMedia = () => media;
  try {
    mockCareerServer();
    await signedIn(role);
    expect(query(".admin-menu")).toBeNull();
    if (role === "USER") {
      expect(query(".admin-shortcuts")).toBeNull();
      expect(query('a[href="/career"], a[href="/profile"]')).toBeNull();
      return;
    }
    for (const [path, title] of [["/career", "채용 공고"], ["/profile", "이력서 준비"]]) {
      await clickAsync('.admin-shortcuts a[href="' + path + '"]');
      expect(window.location.pathname).toBe(path);
      expect(el(".hero h1").textContent).toBe(title);
      expect(el(".admin-shortcuts .selected").textContent).toBe(title);
    }
    media.matches = false;
    act(() => media.dispatchEvent(new Event("change")));
    expect(query(".admin-shortcuts")).toBeNull();
    expect(el(".admin-menu summary").textContent).toContain("이력서 준비");
  } finally {
    window.matchMedia = original;
  }
});

const pageRow = (page_id = 9271, category_id = 2) => ({
  page_id, category_id, title: "서버 알고리즘 " + page_id, isPublished: true,
  content: {blocks: [{text: "서버 본문 " + page_id}]}, tags: ["알고리즘"], summary: "요약",
});
function expectPublicReads() {
  expect(fetch.mock.calls.length).toBeGreaterThan(0);
  for (const [path, options] of fetch.mock.calls) {
    expect(path).toMatch(/^\/api\/study-page[/?]/);
    expect(options).toMatchObject({method: "GET", credentials: "omit"});
    expect(options.headers?.Authorization).toBeUndefined();
  }
}
const pageCalls = () => fetch.mock.calls.filter(([url]) => url.startsWith("/api/study-page"));

test("loads a category once across pagination, search and opening cached articles", async () => {
  await signedIn();
  await clickAsync('nav a[href="/interview"]');
  expect(pageCalls()).toHaveLength(0);
  fetch.mockResolvedValueOnce(response([
    pageRow(), pageRow(8),
    ...[9272, 9273, 9274, 9275].map(id => ({...pageRow(id), title: "연습 글 " + id})),
  ]));
  await clickAsync('aside a[href="/algo"]');
  expect(el(".story strong").textContent).toBe("서버 알고리즘 9271");
  click('[aria-label="다음 페이지"]');
  click('[aria-label="이전 페이지"]');
  input("header input", "서버 알고리즘");
  expect(document.querySelectorAll<HTMLElement>(".story")).toHaveLength(2);
  input("header input", "");
  await clickAsync(".story");
  expect(el(".reader").textContent).toContain("서버 본문 9271");
  expect(window.location.pathname).toBe("/algo/9271");
  await traverse(() => el(".reading-tools button").click());
  expect(pageCalls().map(([url]) => url)).toEqual(["/api/study-page?categoryId=2"]);
  expect(pageCalls()[0][1].headers.Authorization).toBe("Bearer example");
});

test("direct lesson uses only its page ID, preserves learning key and handles untrusted text", async () => {
  window.history.replaceState(null, "", "/cs/10001");
  fetch.mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response({
    ...pageRow(14, 3), content: {basic: "<img src=x>", intermediate: "실무 설명", advanced: "심화 설명"},
  }));
  await signedIn();
  expect(el(".reader h1").textContent).toContain("서버 알고리즘");
  expect(el(".server-body").textContent).toContain("<img src=x>");
  expect(query(".server-body img")).toBeNull();
  click(".bookmark");
  expect(JSON.parse(localStorage.getItem("jungs.study.member.22") ?? "null").saved).toEqual(["1.1"]);
  await clickAsync(".next-lesson");
  await traverse();
  expect(pageCalls().filter(([url]) => url === "/api/study-page/14")).toHaveLength(1);
  expect(pageCalls().every(([url]) => /^\/api\/study-page\/\d+$/.test(url))).toBe(true);
});

test("public server link supports camelCase and retries a failed detail", async () => {
  window.history.replaceState(null, "", "/algo/9271");
  fetch.mockRejectedValueOnce(new Error("offline"));
  await mount();
  expect(window.location.pathname).toBe("/algo/9271");
  expect(el(".study-error")).toBeTruthy();
  fetch.mockResolvedValueOnce({ok: true, json: async () => ({errorCode: 0, resultData: {
    pageId: 9271, categoryId: 2, title: "정렬", content: "삽입 정렬", isPublished: true,
  }})});
  await clickAsync(".study-error button");
  expect(el(".reader .plain").textContent).toContain("삽입 정렬");
  expect(pageCalls().map(([url]) => url)).toEqual(["/api/study-page/9271", "/api/study-page/9271"]);
});

test("admin creates a server draft without fetching the entire catalog", async () => {
  await signedIn("ADMIN");
  click('nav a[href="/interview"]');
  click(".heading button.primary");
  input("dialog input", "새 서버 글");
  input("dialog select", "sec-algo");
  input("textarea", "테스트 내용");
  fetch.mockResolvedValueOnce(response({...pageRow(), title: "새 서버 글", isPublished: false}));
  await clickAsync("dialog .primary");
  expect(pageCalls()).toHaveLength(1);
  const [[url, options]] = pageCalls();
  expect([options.method, url]).toEqual(["POST", "/api/study-page"]);
  expect(JSON.parse(options.body)).toMatchObject({
    category_id: 2, title: "새 서버 글", content: {blocks: [{text: "테스트 내용"}]}, is_published: false,
  });
  expect(window.location.pathname).toBe("/algo/9271");
  expect(el(".reader").textContent).toContain("비공개");
  expect(localStorage.getItem("jungs.study.member.22")).not.toContain("서버 본문");
});

test("glossary detail fetches only the selected term", async () => {
  window.history.replaceState(null, "", "/glossary/jvm/136");
  fetch.mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response({...pageRow(136, 4), content: {definition: "서버 용어 정의"}}));
  await signedIn();
  expect(el(".glossary").textContent).toContain("서버 용어 정의");
  expect(pageCalls().map(([url]) => url)).toEqual(["/api/study-page/136"]);
});

test("late category results stay in their own part and are reused on return", async () => {
  await signedIn();
  await clickAsync('nav a[href="/interview"]');
  let finish: (value: unknown) => void;
  fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await clickAsync('aside a[href="/algo"]');
  fetch.mockResolvedValueOnce(response([pageRow(9281, 3)]));
  await clickAsync('aside a[href="/cs"]');
  await act(async () => { finish(response([pageRow()])); });
  expect(el(".story strong").textContent).toBe("서버 알고리즘 9281");
  await clickAsync('aside a[href="/algo"]');
  expect(el(".story strong").textContent).toBe("서버 알고리즘 9271");
  expect(pageCalls()).toHaveLength(2);
});

test("glossary category reuses term detail and excludes lessons from results", async () => {
  await signedIn();
  await clickAsync('nav a[href="/glossary"]');
  fetch.mockResolvedValueOnce(response([
    {...pageRow(136, 4), title: "서버 용어", content: {definition: "서버 정의"}, summary: null, tags: null},
    {...pageRow(22, 4), title: "서버 강의"},
  ]));
  await clickAsync('aside a[href="/glossary/jvm"]');
  input("header input", "서버");
  expect(document.querySelectorAll(".glossary article")).toHaveLength(1);
  expect(el(".glossary article").textContent).toContain("서버 정의");
  await clickAsync('article a[href="/glossary/jvm/136"]');
  expect(el(".glossary h1").textContent).toContain("서버 용어");
  expect(pageCalls().map(([url]) => url)).toEqual(["/api/study-page?categoryId=4"]);
});

test("mixed list loads only visible categories and reuses server sections on opening a lesson", async () => {
  jest.useFakeTimers();
  await signedIn();
  click('nav a[href="/interview"]');
  fetch.mockResolvedValueOnce(response([{
    ...pageRow(1, 1), title: "서버 입문 과정",
    content: {sourcePageId: 10103, pageType: "INTERVIEW", sections: ["서버 기초", "실무", "심화"],
      highlights: ["새 요약", "둘", "셋"], question: "서버 질문", answer: "서버 답변"},
  }]));
  await act(async () => { jest.advanceTimersByTime(250); });
  expect(pageCalls().map(([url]) => url)).toEqual(["/api/study-page?categoryId=1", "/api/study-page?categoryId=2"]);
  expect(el(".story strong").textContent).toBe("서버 입문 과정");
  await clickAsync(".story");
  expect(window.location.pathname).toBe("/start/1");
  expect(el(".stage-box strong").textContent).toBe("새 요약");
  expect(el(".stage-content").textContent).toContain("서버 기초");
  expect(el(".self-check").textContent).toContain("서버 답변");
  expect(pageCalls()).toHaveLength(2);
});

test("login restores a memo detail and only requests its existing ID", async () => {
  window.history.replaceState(null, "", "/memo/37");
  await mount();
  expect(window.location.pathname).toBe("/login");
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}))
    .mockResolvedValueOnce(response({id: 37, title: "개인 메모", body: "단건 조회"}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/memo/37");
  expect(el(".reader .plain").textContent).toBe("단건 조회");
  expect(fetch.mock.calls.filter(([url]) => url.startsWith("/api/memo")).map(([url]) => url))
    .toEqual(["/api/memo/37"]);
});

test("memo list retains client paging and KST dates while detail uses the response ID", async () => {
  await signedIn();
  const rows = [90, 82, 78, 60, 53, 50, 41, 32, 28, 21, 19].map(id => ({
    id, title: "메모 " + id, body: "내용", register_time: "2026-12-31 15:00:00",
  }));
  fetch.mockClear();
  fetch.mockResolvedValueOnce(response(rows)).mockResolvedValueOnce(response(rows[10]));
  await clickAsync('nav a[href="/memo"]');
  expect(el(".story").textContent).toContain("2027. 1. 1.");
  click('[aria-label="다음 페이지"]');
  expect(el<HTMLAnchorElement>(".story").pathname).toBe("/memo/19");
  await clickAsync(".story");
  expect(window.location.pathname).toBe("/memo/19");
  await traverse(() => el(".reading-tools button").click());
  expect(el(".story strong").textContent).toBe("메모 19");
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/api/memo", "/api/memo/19"]);
});

test("admin updates a block page with PUT and the list reuses the result", async () => {
  await signedIn("ADMIN");
  click('nav a[href="/interview"]');
  const row = {...pageRow(), isPublished: false, content: {blocks: [{type: "paragraph", text: "기존 본문"}], extra: 7}};
  fetch.mockResolvedValueOnce(response([row]));
  await clickAsync('aside a[href="/algo"]');
  await clickAsync(".story");
  click(".reader .actions button:last-child");
  expect(el<HTMLInputElement>("dialog textarea").value).toBe("기존 본문");
  expect(query('dialog input[type="checkbox"]')).toBeNull();
  input('dialog [name="title"]', "변경한 제목");
  input("dialog textarea", "변경한 본문");
  input('dialog [name="summary"]', "바뀐 요약");
  input('dialog [name="tags"]', "정렬, 알고리즘");
  const fields = {
    title: "변경한 제목", summary: "바뀐 요약", tags: ["정렬", "알고리즘"],
    content: {blocks: [{type: "paragraph", text: "변경한 본문"}], extra: 7},
  };
  fetch.mockResolvedValueOnce(response({...row, ...fields}));
  await clickAsync("dialog .primary");
  expect(pageCalls()).toHaveLength(2);
  const [url, options] = pageCalls()[1];
  expect([url, options.method, options.headers.Authorization]).toEqual(["/api/study-page/9271", "PUT", "Bearer example"]);
  expect(JSON.parse(options.body)).toEqual(fields);
  expect(query("dialog")).toBeNull();
  expect(el(".reader .plain").textContent).toBe("변경한 본문");
  expect(el(".reader").textContent).toContain("비공개");
  await traverse(() => el(".reading-tools button").click());
  expect(el(".story strong").textContent).toBe("변경한 제목");
  expect(el(".story .desc").textContent).toBe("바뀐 요약");
  expect(pageCalls()).toHaveLength(2);
});

test("admin glossary updates preserve metadata and retain edits on failure", async () => {
  window.history.replaceState(null, "", "/glossary/jvm/136");
  const content = {sourcePageId:20001, pageType:"GLOSSARY", lessonId:"4.1", definition:"기존", example:"예시", name:"JVM"};
  const row = {...pageRow(136, 4), title:"JVM", tags:null as null, summary:null as null, content};
  fetch.mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response(row));
  await signedIn("ADMIN");
  click(".term-tools button:nth-child(2)");
  input('dialog [name="title"]', "자바 가상 머신");
  input("dialog textarea", "수정한 정의");
  fetch.mockResolvedValueOnce({ok:false, status:403, json:async () => ({error_code:150})});
  await clickAsync("dialog .primary");
  expect(el('dialog [role="alert"]').textContent).toContain("권한");
  expect(el<HTMLInputElement>("dialog textarea").value).toBe("수정한 정의");
  const fields = {title:"자바 가상 머신", content:{...content, definition:"수정한 정의", name:"자바 가상 머신"}, summary:null as null, tags:null as null};
  fetch.mockResolvedValueOnce(response({...row, ...fields}));
  await clickAsync("dialog .primary");
  expect(JSON.parse(pageCalls().at(-1)[1].body)).toEqual(fields);
  expect(el(".glossary article").textContent).toContain("수정한 정의");
  expect(query("dialog")).toBeNull();
});

test("regular members cannot edit server lessons", async () => {
  window.history.replaceState(null, "", "/algo/9271");
  fetch.mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response(pageRow()));
  await signedIn("USER");
  expect(el(".reader .actions").textContent).not.toContain("수정");
});

test("editing a lesson section preserves the other levels, links and quiz", async () => {
  window.history.replaceState(null, "", "/start/1");
  const content = {sourcePageId: 10103, pageType: "INTERVIEW", sections: ["기초", "실무", "심화"],
    highlights: ["하나", "둘", "셋"], question: "질문", answer: "정답", ref: ["읽기", "https://example.com"]};
  const row = {...pageRow(1, 1), content};
  fetch.mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response(row));
  await signedIn("ADMIN");
  click(".reader .actions button:last-child");
  input('dialog [name="field1"]', "변경된 실무");
  const updated = {...content, sections: ["기초", "변경된 실무", "심화"]};
  fetch.mockResolvedValueOnce(response({...row, content: updated}));
  await clickAsync("dialog .primary");
  expect(JSON.parse(pageCalls().at(-1)[1].body).content).toEqual(updated);
  expect(el(".lesson-outline").textContent).toContain("변경된 실무");
  expect(el(".self-check").textContent).toContain("정답");
});

jest.mock("../features/code/workerFactory", () => ({createRunner: jest.fn()}));

test("guests cannot search or open member code from the home page", async () => {
  await mount();
  input(".home-search input", "중복을 제거");
  expect(query('.home-result[href^="/code/"]')).toBeNull();
  click('nav a[href="/code"]');
  expect(el("dialog").textContent).toContain("로그인하기");
  expect(query(".code-notes")).toBeNull();
});

test("legacy exercise links require login and open the Java starter and empty memo", async () => {
  window.history.replaceState(null, "", "/code/unique");
  await mount();
  expect(window.location.pathname).toBe("/login");
  fetch.mockResolvedValueOnce(response({access_token: "example", member_id: 22}));
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(window.location.pathname).toBe("/code");
  expect(el<HTMLInputElement>(".code-editor textarea").value).toContain("public static void main(String[] args)");
  expect(el<HTMLInputElement>(".code-memo textarea").value).toBe("");
  expect(query(".code-items")).toBeNull();
  expect(query(".code-output")).toBeNull();
  expect(el<HTMLButtonElement>(".execute").disabled).toBe(false);
});

test("code and memo drafts stay separate by language and within the member session", async () => {
  await signedIn();
  fetch.mockClear();
  await clickAsync('nav a[href="/code"]');
  const select = async (language: string) => act(async () => {
    const element = el<HTMLSelectElement>(".code-tools select");
    element.value = language;
    Simulate.change(element);
  });
  input(".code-memo textarea", "자바 메모");
  await select("JavaScript");
  expect(el<HTMLInputElement>(".code-memo textarea").value).toBe("");
  const js = el<HTMLInputElement>(".code-editor textarea").value;
  expect(js).toMatch(/function main\(\) \{\s*\}\s*main\(\);$/);
  const edited = js.replace("  \n", "  console.log(100);\n");
  const worker = {postMessage: jest.fn(), terminate: jest.fn(), onmessage: null as ((event: {data: unknown}) => void) | null};
  require("../features/code/workerFactory").createRunner.mockReturnValue(worker);
  act(() => {
    const editor = el<HTMLTextAreaElement>(".code-editor textarea");
    editor.value = edited;
    editor.dispatchEvent(new Event("input"));
  });
  input(".code-memo textarea", "실행할 때 제외할 메모");
  click(".execute");
  expect(worker.postMessage).toHaveBeenCalledWith({language: "JavaScript", source: edited});
  await select("Java");
  expect(worker.terminate).toHaveBeenCalled();
  expect(el<HTMLInputElement>(".code-editor textarea").value).toContain("public static void main(String[] args)");
  expect(el<HTMLInputElement>(".code-memo textarea").value).toBe("자바 메모");
  await select("JavaScript");
  await clickAsync('nav a[href="/"]');
  await clickAsync('nav a[href="/code"]');
  expect(el<HTMLInputElement>(".code-editor textarea").value).toBe(edited);
  expect(el<HTMLInputElement>(".code-memo textarea").value).toBe("실행할 때 제외할 메모");
  expect(JSON.stringify(localStorage)).not.toContain("실행할 때 제외할 메모");
  expect(fetch).not.toHaveBeenCalled();
});

// JSDOM cannot measure Monaco's rendering surface. Exercise the editor boundary.
jest.mock("../features/code/monaco", () => ({
  createEditor(container: HTMLElement, language: string, callbacks: React.MutableRefObject<import("../features/code/types").EditorCallbacks>) {
    const input = container.ownerDocument.createElement("textarea");
    input.value = callbacks.current.source;
    input.setAttribute("aria-label", language + " 코드");
    input.oninput = () => callbacks.current.onChange(input.value);
    input.onkeydown = event => {
      if (event.ctrlKey && event.key === "Enter") callbacks.current.onRun();
    };
    container.append(input);
    return {update(value: string) { input.value = value; }, dispose() { input.remove(); }};
  },
}));

test("ten runs are shared across languages and tabs, persisted per member, and enforced on shortcuts", async () => {
  window.history.replaceState(null, "", "/code");
  await signedIn();
  const worker = {postMessage: jest.fn(), terminate: jest.fn(), onmessage: null as ((event: {data: unknown}) => void) | null};
  require("../features/code/workerFactory").createRunner.mockReturnValue(worker);
  expect(el(".code-quota").textContent).toContain("10 / 10");
  for (let i = 0; i < 9; i++) {
    await clickAsync(".execute");
    act(() => worker.onmessage?.({data: {error: "문법 오류"}}));
  }
  await act(async () => input(".code-tools select", "JavaScript"));
  expect(el(".code-quota").textContent).toContain("1 / 10");
  await clickAsync(".execute");
  expect(el(".execute").textContent).toBe("중지");
  click(".execute");
  expect(el<HTMLButtonElement>(".execute").disabled).toBe(true);
  expect(el(".code-quota").textContent).toContain("0회 남음");
  await act(async () => {
    el(".code-editor textarea").dispatchEvent(new KeyboardEvent("keydown", {ctrlKey: true, key: "Enter"}));
  });
  expect(worker.postMessage).toHaveBeenCalledTimes(10);
  act(() => root.unmount());
  await signedIn();
  expect(el<HTMLButtonElement>(".execute").disabled).toBe(true);
  act(() => root.unmount());
  document.cookie = "memberId=23; Path=/";
  await mount();
  expect(el(".code-quota").textContent).toContain("10 / 10");
  expect(el<HTMLButtonElement>(".execute").disabled).toBe(false);
});

test("quota rechecks other tabs before running and refunds a worker startup failure", async () => {
  window.history.replaceState(null, "", "/code");
  await signedIn();
  const create = require("../features/code/workerFactory").createRunner;
  create.mockClear();
  create.mockImplementationOnce(() => { throw Error("worker unavailable"); });
  await clickAsync(".execute");
  expect(el(".code-quota").textContent).toContain("10 / 10");
  const key = "jungs.study.code.runs.22";
  localStorage.setItem(key, "10");
  await clickAsync(".execute");
  expect(create).toHaveBeenCalledTimes(1);
  expect(el<HTMLButtonElement>(".execute").disabled).toBe(true);
  localStorage.setItem(key, "9");
  act(() => window.dispatchEvent(new StorageEvent("storage", {key})));
  expect(el(".code-quota").textContent).toContain("1 / 10");
});

test("a malformed list can be retried without issuing a request per visible item", async () => {
  jest.useFakeTimers();
  window.history.replaceState(null, "", "/frontend");
  fetch.mockResolvedValueOnce({ok: true, json: async () => { throw Error("not JSON"); }});
  await mount();
  expect(el(".study-error")).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(250); });
  expect(pageCalls()[0][0]).toBe("/api/study-page?categoryId=20");
  expect(pageCalls()).toHaveLength(1);
  await clickAsync(".study-error button");
  await clickAsync(".story");
  expect(window.location.pathname).toBe("/frontend/270");
  expect(el(".case-study").textContent).toContain("코드 19.1");
  expect(pageCalls()).toHaveLength(3);
  expectPublicReads();
});

test("guest glossary links the new DOM term to its frontend lesson", async () => {
  window.history.replaceState(null, "", "/glossary/frontend/285");
  fetch.mockResolvedValueOnce(response({...pageRow(285, 20), title: "문서 객체 모델",
    content: {sourcePageId: 20126, definition: "API에서 받은 정의", example: "예시"}}));
  await mount();
  expect(el(".glossary article").textContent).toContain("API에서 받은 정의");
  await clickAsync(".glossary article button");
  expect(window.location.pathname).toBe("/frontend/274");
  expectPublicReads();
});

jest.mock("@simplewebauthn/browser", () => ({...jest.requireActual("@simplewebauthn/browser")}));

describe("passkey sign-in and management", () => {
  const webauthn = require("@simplewebauthn/browser");
  beforeEach(() => {
    Object.defineProperty(window, "isSecureContext", {configurable: true, value: true});
    jest.spyOn(webauthn, "browserSupportsWebAuthn").mockReturnValue(true);
    jest.spyOn(webauthn, "platformAuthenticatorIsAvailable").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(window, "isSecureContext");
  });

  test.each(["ADMIN", "USER"])("passkey login as %s skips email verification", async role => {
    await mountLogin();
    const options = {challenge: "example"};
    const assertion = {id: "key1", response: {signature: "signed"}};
    const prompt = jest.spyOn(webauthn, "startAuthentication").mockResolvedValue(assertion);
    fetch.mockResolvedValueOnce(response(options))
      .mockResolvedValueOnce(response({access_token: "example", member_id: 22, name: "테스트", role}));
    await clickAsync(".passkey-login");
    expect(prompt).toHaveBeenCalledWith({optionsJSON: {
      ...options, hints: ["client-device", "hybrid", "security-key"], userVerification: "preferred",
    }});
    expect(fetch.mock.calls[0][0]).toBe("/api/passkey/login/options");
    expect(fetch.mock.calls[0][1].method).toBe("GET");
    expect(fetch.mock.calls[0][1].body).toBeUndefined();
    expect(fetch.mock.calls[1][0]).toBe("/api/passkey/login/verify");
    expect(fetch.mock.calls[1][1].method).toBe("POST");
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(assertion);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(query("[name=code]")).toBeNull();
    expect(el("nav").textContent?.includes("채용 공고")).toBe(role === "ADMIN");
    expect(el(".login").textContent).toBe("테스트");
  });

  test("production passkey options on localhost link to the correct login origin", async () => {
    await mountLogin();
    const prompt = jest.spyOn(webauthn, "startAuthentication");
    fetch.mockResolvedValueOnce(response({challenge: "example", rpId: "jungs-auth.dev"}));
    await clickAsync(".passkey-login");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(prompt).not.toHaveBeenCalled();
    expect(el('[role="alert"] a').getAttribute("href")).toBe("https://jungs-auth.dev/login");
    expect(el<HTMLButtonElement>("form .primary").disabled).toBe(false);
  });

  test("missing API and cancelled prompts keep password login available", async () => {
    await mountLogin();
    fetch.mockResolvedValueOnce({ok: false, status: 404});
    await clickAsync(".passkey-login");
    expect(el('[role="alert"]').textContent).toContain("패스키 서비스");
    jest.spyOn(webauthn, "startAuthentication").mockRejectedValue(new DOMException("", "NotAllowedError"));
    fetch.mockResolvedValueOnce(response({publicKey: {challenge: "example"}}));
    await clickAsync(".passkey-login");
    expect(el('[role="alert"]').textContent).toContain("취소");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(el<HTMLButtonElement>("form .primary").disabled).toBe(false);
  });

  const registrationOptions = {
    challenge: "YWJj",
    rp: {id: "localhost", name: "Auth Server"},
    user: {id: "MjI", name: "study", displayName: "테스트"},
    pubKeyCredParams: [{type: "public-key", alg: -7}],
  };

  test("device registration requests a discoverable, user-verified platform credential", async () => {
    webauthn.platformAuthenticatorIsAvailable.mockResolvedValue(true);
    await signedIn();
    await clickAsync(".login");
    expect(el(".key-action").textContent).toBe("이 기기에 패스키 등록");
    const prompt = jest.spyOn(webauthn, "startRegistration").mockResolvedValue({id: "key_1"});
    fetch.mockResolvedValueOnce(response(registrationOptions)).mockResolvedValueOnce(response("success"));
    await clickAsync(".key-action");
    expect(prompt).toHaveBeenCalledWith({optionsJSON: {
      ...registrationOptions, hints: ["client-device"],
      authenticatorSelection: {
        authenticatorAttachment: "platform", residentKey: "required",
        requireResidentKey: true, userVerification: "required",
      },
    }});
    fetch.mockResolvedValueOnce(response(registrationOptions)).mockResolvedValueOnce(response("success"));
    await clickAsync(".key-options button:last-child");
    expect(prompt).toHaveBeenLastCalledWith({optionsJSON: registrationOptions});
  });

  test("registration uses the two authenticated Spring endpoints without listing keys", async () => {
    await signedIn();
    click(".login");
    fetch.mockClear();
    expect(el(".key-action").textContent).toBe("패스키 등록");
    const credential = {
      id: "key_1", rawId: "key_1", type: "public-key", clientExtensionResults: {},
      response: {attestationObject: "example", clientDataJSON: "data", transports: ["internal"]},
    };
    const prompt = jest.spyOn(webauthn, "startRegistration").mockResolvedValue(credential);
    fetch.mockResolvedValueOnce(response(registrationOptions)).mockResolvedValueOnce(response("success"));
    await clickAsync(".key-action");
    expect(prompt).toHaveBeenCalledWith({optionsJSON: registrationOptions});
    expect(fetch.mock.calls.map(([path, init]) => [path, init.method])).toEqual([
      ["/api/passkey/register/options", "GET"],
      ["/api/passkey/register/verify", "POST"],
    ]);
    expect(fetch.mock.calls[0][1].body).toBeUndefined();
    expect(fetch.mock.calls[1][1].headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(credential);
    for (const [, options] of fetch.mock.calls) expect(options.headers.Authorization).toBe("Bearer example");
    expect(el(".passkeys [role=status]").textContent).toContain("등록했습니다");
  });

  test.each([[401, "만료"], [402, "검증에 실패"], [403, "이미 등록"], [0, "실패"]] as const)(
    "registration rejects invalid verification result (error code %i)", async (error_code, message) => {
      await signedIn();
      click(".login");
      jest.spyOn(webauthn, "startRegistration").mockResolvedValue({id: "key_1"});
      fetch.mockResolvedValueOnce(response(registrationOptions)).mockResolvedValueOnce({
        ok: error_code === 0, status: error_code ? 400 : 200, json: async () => ({error_code, result_data: true}),
      });
      await clickAsync(".key-action");
      expect(el(".passkeys [role=alert]").textContent).toContain(message);
      expect(query(".passkeys [role=status]")).toBeNull();
      expect(el<HTMLButtonElement>(".key-action").disabled).toBe(false);
    }
  );

  test("localhost guides production registration to the RP without starting a device prompt", async () => {
    await signedIn();
    click(".login");
    fetch.mockClear();
    const prompt = jest.spyOn(webauthn, "startRegistration");
    fetch.mockResolvedValueOnce(response({...registrationOptions, rp: {id: "jungs-auth.dev", name: "Auth Server"}}));
    await clickAsync(".key-action");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(prompt).not.toHaveBeenCalled();
    expect(el(".passkeys a").getAttribute("href")).toBe("https://jungs-auth.dev/account");
  });

  test("passkey management loads on demand and deletes only after confirmation", async () => {
    await signedIn();
    click(".login");
    fetch.mockClear();
    fetch.mockResolvedValueOnce(response([{id: 42, credentialId: "key_1", transports: ["internal", "hybrid"], registerTime: "2026-12-30T10:00:00"}]))
      .mockResolvedValueOnce(response("success"));
    await clickAsync(".key-manage");
    expect(fetch.mock.calls[0][0]).toBe("/api/passkey");
    expect(fetch.mock.calls[0][1].method).toBe("GET");
    expect(el("#passkey-list").textContent).toContain("패스키 #42");
    expect(el("#passkey-list").textContent).toContain("등록일 2026-12-30");
    jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await clickAsync("#passkey-list button");
    expect(fetch).toHaveBeenCalledTimes(1);
    await clickAsync("#passkey-list button");
    expect(fetch.mock.calls[1][0]).toBe("/api/passkey/42");
    expect(fetch.mock.calls[1][1].method).toBe("DELETE");
    for (const [, options] of fetch.mock.calls) expect(options.headers.Authorization).toBe("Bearer example");
    expect(el("#passkey-list").textContent).toContain("등록한 패스키가 없습니다");
  });

  test("unavailable management leaves registration usable and failed deletion retains the key", async () => {
    await signedIn();
    click(".login");
    fetch.mockResolvedValueOnce({ok: false, status: 404})
      .mockResolvedValueOnce(response([{id: 7, credentialId: "key_2", transports: null, registerTime: null}]))
      .mockResolvedValueOnce(response(false));
    await clickAsync(".key-manage");
    expect(el(".passkeys [role=alert]").textContent).toContain("관리 서비스");
    expect(el<HTMLButtonElement>(".key-action").disabled).toBe(false);
    await clickAsync(".key-manage");
    jest.spyOn(window, "confirm").mockReturnValue(true);
    await clickAsync("#passkey-list button");
    expect(el("#passkey-list").textContent).toContain("패스키 #7");
    expect(el(".passkeys [role=alert]").textContent).toContain("실패");
    await clickAsync(".key-manage");
    expect(el("#passkey-list").hidden).toBe(true);
  });
});
