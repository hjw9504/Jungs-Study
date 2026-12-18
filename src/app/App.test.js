import { createRoot } from "react-dom/client";
import { act, Simulate } from "react-dom/test-utils";
import App from "./App";
import { startSocial } from "../features/auth/auth";
import { lessons, parts, sheet } from "../features/study/library";
let root;
const el = (s) => document.querySelector(s);
const click = (s) =>
  act(() => {
    el(s).click();
  });
const input = (s, value) =>
  act(() => {
    const n = el(s);
    n.value = value;
    Simulate.change(n);
  });
const mount = async () => {
  root = createRoot(el("#root"));
  await act(async () => {
    root.render(<App />);
  });
};
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollY = 0;
  window.scrollTo = jest.fn();
  window.HTMLElement.prototype.showModal = function () {
    this.open = true;
  };
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: require("crypto"),
  });
  localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>';
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  global.fetch = jest.fn(async () => response("success"));
});
const response = result_data => ({ ok: true, json: async () => ({ error_code: 0, result_data }) });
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
  delete global.fetch;
});
test("ordered curriculum, study completion and bookmark", async () => {
  await signedIn();
  expect(lessons).toHaveLength(90);
  expect(new Set(lessons.map(x => x.id)).size).toBe(90);
  expect(parts).toHaveLength(16);
  expect(new Set(lessons.map((x) => x.part))).toEqual(
    new Set(parts.map((x) => x.id))
  );
  expect(sheet.html.match(/class="cheat-card"/g)).toHaveLength(11);
  click("nav button:nth-child(2)");
  expect(el(".hero").textContent).toContain("총 90개 주제");
  click(".bookmark");
  click(".story");
  expect(el(".stage-basic")).toBeTruthy();
  click(".actions button[aria-pressed]");
  await traverse(() => el("article .line button").click());
  expect(el(".hero").textContent).toContain("1개 학습 완료");
  expect(el(".bookmark").getAttribute("aria-pressed")).toBe("true");
});
async function clickAsync(selector) {
  await act(async () => { el(selector).click(); });
}

test("personal article and linked note survive remount", async () => {
  let rows = [];
  fetch.mockImplementation(async (path, options) => {
    if (path !== "/api/memo") return response(true);
    if (options.method === "POST") {
      rows = [{ ...JSON.parse(options.body), id: 92 }];
      return response(rows[0]);
    }
    return response(rows);
  });
  await signedIn("ADMIN");
  click(".heading .primary");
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
  await clickAsync("nav button:last-child");
  expect(el(".story").textContent).toContain("연결 메모");
});
test("login request and logout", async () => {
  global.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      error_code: 0,
      result_data: { access_token: "example", member_id: 22, name: "테스트" },
    }),
  }));
  await mount();
  expect(el("nav")).toBeNull();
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
  click("dialog .primary");
  expect(el("form")).toBeTruthy();
  expect(el(".story")).toBeNull();
});

test("custom study part, search and grid", async () => {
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
function mockCareerServer(initial = []) {
  let rows = initial
  fetch.mockImplementation(async (path, options) => {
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
  await clickAsync('nav button:nth-child(3)')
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
  expect(el('.record a').href).toBe('https://example.com/careers')
  expect(el('.record').textContent).toContain('2027-01-01')
  await clickAsync('nav button:nth-child(4)')
  click('.heading .primary')
  input('dialog input','백엔드 지원서')
  const job='dialog label:nth-child(3) select'
  input(job,el(job).options[1].value)
  input('textarea','프로젝트 성과')
  click('dialog .primary')
  act(()=>root.unmount())
  await mount()
  await clickAsync('nav button:nth-child(4)')
  expect(el('.record').textContent).toContain('Jungs 백엔드')
  expect(el('.record').textContent).toContain('프로젝트 성과')
})

test("anonymous guide access offers sign-in only", async () => {
  window.history.replaceState(null, "", "/?guide=1");
  await mount();
  expect(el("iframe")).toBeNull();
  expect(el("nav")).toBeNull();
  expect(Array.from(document.querySelectorAll(".providers button"), button => button.textContent))
    .toEqual(["카카오로 로그인", "네이버로 로그인", "구글로 로그인"]);
  expect(document.body.textContent).not.toContain("회원가입");
  expect(fetch).not.toHaveBeenCalled();
});

test("verified sessions can read the guide", async () => {
  window.history.replaceState(null, "", "/?guide=1");
  await signedIn();
  expect(el("iframe").srcdoc).toContain("기술 검토판 V5");
});

test("cookies alone cannot open the dashboard", async () => {
  fetch.mockResolvedValueOnce({ ok: false, status: 401 });
  await signedIn();
  expect(fetch.mock.calls[0][0]).toBe("/api/token/verify");
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer example");
  expect(el(".story")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test("expired session hides the dashboard", async () => {
  jest.useFakeTimers();
  await signedIn();
  expect(el(".story")).toBeTruthy();
  act(() => jest.advanceTimersByTime(3600001));
  expect(el(".story")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test.each(["kakao", "naver", "google"])("linked %s login", async provider => {
  const app = "https://jungs-auth.dev/jungs-study/";
  expect(startSocial(provider, "http://64.176.241.143")).toBe(app + "#social=" + provider);
  const url = startSocial(provider, "https://jungs-auth.dev");
  const redirectUri = new URL(url, app).searchParams.get("redirectUri");
  expect(redirectUri).toBe(app);
  expect(new URL(url, app).searchParams.get("redirect")).toBe("/jungs-study/");
  const saved = JSON.parse(sessionStorage.getItem("idp_redirect"));
  expect(saved).toMatchObject({ provider, redirect: "/jungs-study/" });
  expect(saved.expires).toBeGreaterThan(Date.now());
  expect(url).toContain("/oauth/" + provider + "?redirectUri=");
  window.history.replaceState(null, "", "/jungs-study/#idp_token=test&idp_type=" + provider + "&redirect=/jungs-study");
  fetch.mockResolvedValueOnce(response(true))
    .mockResolvedValueOnce(response({ access_token: "example", member_id: 22 }));
  await mount();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/oauth/check/idp/register", "/api/user/idp/login"
  ]);
  for (const [, request] of fetch.mock.calls)
    expect(JSON.parse(request.body)).toEqual({ idp_type: provider, idp_token: "test" });
  expect(window.location.pathname).toBe("/jungs-study/");
  expect(sessionStorage.getItem("idp_redirect")).toBeNull();
  expect(window.location.hash + window.location.search).toBe("");
  expect(el(".story")).toBeTruthy();
});

test("unlinked account stays signed out without registration", async () => {
  startSocial("google", "https://jungs-auth.dev");
  window.history.replaceState(null, "", "/?idp_type=google&idp_token=test");
  fetch.mockResolvedValueOnce(response(false));
  await mount();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(el('[role="alert"]').textContent).toContain("연결된 계정이 없습니다");
  expect(el(".story")).toBeNull();
});

test("unsolicited callback cannot log in", async () => {
  window.history.replaceState(null, "", "/?idp_type=google&idp_token=test");
  await mount();
  expect(fetch).not.toHaveBeenCalled();
  expect(el("form")).toBeTruthy();
});

test("theme toggle persists from login to dashboard and remount", async () => {
  await mount();
  click('.signin .theme-toggle');
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("jungs.study.theme")).toBe("dark");
  act(() => root.unmount());
  await signedIn();
  expect(el("header .theme-toggle").getAttribute("aria-pressed")).toBe("true");
  click("header .theme-toggle");
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(el(".story")).toBeTruthy();
});

test("failed refresh closes the dashboard", async () => {
  jest.useFakeTimers();
  document.cookie = "refreshToken=test; Path=/";
  await signedIn();
  fetch.mockResolvedValueOnce({ ok: false, status: 403 });
  await act(async () => { jest.advanceTimersByTime(3300000); });
  expect(fetch.mock.calls[1][0]).toBe("/api/token/refresh");
  expect(el("nav")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test("logout in another tab closes the dashboard", async () => {
  await signedIn();
  document.cookie = "accessToken=; Max-Age=0; Path=/";
  act(() => { window.dispatchEvent(new Event("storage")); });
  expect(el(".story")).toBeNull();
  expect(el("form")).toBeTruthy();
});

test("memo CRUD uses bearer auth, server IDs and category names", async () => {
  await signedIn();
  let rows = [];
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
  await clickAsync("nav button:last-child");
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
  expect(el(".plain").textContent).toBe("API 개발");
  click(".actions button");
  input("textarea", "완료");
  await clickAsync("dialog .primary");
  expect(el(".plain").textContent).toBe("완료");
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
  await traverse(() => el(".actions button:last-child").click());
  confirm.mockRestore();
  expect(el(".story")).toBeNull();
  expect(fetch.mock.calls.map(([path, opts]) => {
    expect(opts.headers.Authorization).toBe("Bearer example");
    return opts.method + " " + path;
  })).toEqual([
    "GET /api/memo", "POST /api/memo", "GET /api/memo", "GET /api/memo/37",
    "PUT /api/memo/37", "GET /api/memo", "DELETE /api/memo/37", "GET /api/memo",
  ]);
});

test("memo errors preserve draft and list can be retried", async () => {
  await signedIn();
  fetch.mockResolvedValueOnce({ ok: false, status: 500 })
    .mockResolvedValueOnce(response([]))
    .mockResolvedValueOnce({ ok: true, json: async () => ({ error_code: 1 }) });
  await clickAsync("nav button:last-child");
  await clickAsync('[role="alert"] button');
  expect(el(".empty")).toBeTruthy();
  click(".heading .primary");
  input("dialog input", "제목");
  input("textarea", "내용");
  await clickAsync("dialog .primary");
  expect(el("dialog [role=alert]")).toBeTruthy();
  expect(el("textarea").value).toBe("내용");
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
    .mockResolvedValueOnce(response([row]))
    .mockResolvedValueOnce({ ok: false, status: 404 })
    .mockResolvedValueOnce(response([]));
  await clickAsync("nav button:last-child");
  click(".story");
  click(".actions button");
  await clickAsync("dialog .primary");
  expect(JSON.parse(localStorage.getItem(key)).items).toEqual([original]);
  await clickAsync("dialog .primary");
  expect(JSON.parse(localStorage.getItem(key))).toMatchObject({ items: [], saved: ["memo:5"] });
  await traverse(() => el("article .line button").click());
  const alert = jest.spyOn(window, "alert").mockImplementation(() => {});
  await clickAsync(".story");
  expect(alert).toHaveBeenCalledWith("메모를 찾을 수 없습니다.");
  alert.mockRestore();
  expect(el(".story")).toBeNull();
});

test('career detail, update and delete follow the Spring API', async () => {
  await signedIn('ADMIN')
  const rows = mockCareerServer([{id:41, title:'백엔드', status:'지원', end_date:'2027-01-02'}])
  fetch.mockClear()
  await clickAsync('nav button:nth-child(3)')
  expect(el('.record').textContent).toContain('지원')
  rows()[0].memo = '면접 일정 확인'
  await clickAsync('.record button')
  expect(el('textarea').value).toBe('면접 일정 확인')
  expect(el('textarea').maxLength).toBe(500)
  input('dialog select','면접')
  await clickAsync('dialog .primary')
  expect(rows()[0]).toEqual({id:41,title:'백엔드',status:'면접',link:'',memo:'면접 일정 확인',end_date:'2027-01-02'})
  const confirm = jest.spyOn(window,'confirm').mockReturnValue(true)
  await clickAsync('.record button:last-child')
  confirm.mockRestore()
  expect(el('.record')).toBeNull()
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
  await clickAsync('nav button:nth-child(3)')
  click('.record button')
  input('textarea','지원 예정')
  fetch.mockResolvedValueOnce({ok:false,status:400,json:async()=>({error_code:201})})
  await clickAsync('dialog .primary')
  expect(el('dialog [role=alert]').textContent).toContain('로그인')
  expect(el('textarea').value).toBe('지원 예정')
  expect(JSON.parse(localStorage.getItem(key)).jobs).toEqual([job])
  await clickAsync('dialog .primary')
  const saved = JSON.parse(localStorage.getItem(key))
  expect(saved.jobs).toEqual([])
  expect(saved.resume[0].job).toBe('41')
  await clickAsync('nav button:nth-child(4)')
  expect(el('.record').textContent).toContain('연결 공고 · 개발자')
})

test.each(["ADMIN", "USER", "admin", undefined])("writing and career menus after login with role %s", async role => {
  fetch.mockResolvedValueOnce(response({ access_token: "example", member_id: 22, role }));
  await mount();
  input("[name=id]", "study");
  input("[name=password]", "test");
  await act(async () => { Simulate.submit(el("form")); });
  expect(el(".heading").textContent.includes("글쓰기")).toBe(role === "ADMIN");
  for (const title of ["채용 공고", "이력서 준비"]) {
    expect(el("nav").textContent.includes(title)).toBe(role === "ADMIN");
  }
  expect(el("nav").textContent).toContain("내 메모");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("refresh losing ADMIN closes the active career screen", async () => {
  jest.useFakeTimers();
  document.cookie = "refreshToken=test; Path=/";
  await signedIn("ADMIN");
  fetch.mockResolvedValueOnce(response([]));
  await clickAsync("nav button:nth-child(3)");
  expect(el(".hero h1").textContent).toBe("채용 공고");
  fetch.mockResolvedValueOnce(response({access_token: "renewed", role: "USER"}));
  await act(async () => { jest.advanceTimersByTime(3300000); });
  expect(el("nav").textContent).not.toContain("채용 공고");
  expect(el("nav").textContent).not.toContain("이력서 준비");
  expect(el(".story")).toBeTruthy();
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
  click("nav button:nth-child(2)");
  const title = el(".story strong").textContent;
  input("header input", lessons[0].title);
  click('[aria-label="격자 보기"]');
  click(".story");
  expect(el(".reader h1").textContent).toBe(lessons[0].title);
  await traverse();
  expect(el("header input").value).toBe(lessons[0].title);
  expect(el(".grid .story strong").textContent).toBe(title);
  await traverse();
  expect(el("header input").value).toBe("");
  await traverse();
  expect(el("nav .selected").textContent).toBe("공부 기록");
  await traverse(() => window.history.forward());
  await traverse(() => window.history.forward());
  await traverse(() => window.history.forward());
  expect(el(".reader h1").textContent).toBe(lessons[0].title);
});

test("sidebar filters keep the scroll position while opening a post starts at the top", async () => {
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
  click("nav button:nth-child(2)");
  click("aside .tone0:not(.on)");
  const category = el(".heading h2").textContent;
  click("aside button.on");
  click(".story");
  await traverse();
  expect(el(".heading h2").textContent).toBe(category);
  await traverse();
  expect(el(".heading h2").textContent).toContain("전체 글");
});

test("back restores career filters and previous tabs", async () => {
  mockCareerServer([{id:41, title:"개발자", status:"지원 완료"}]);
  await signedIn("ADMIN");
  await clickAsync("nav button:nth-child(3)");
  window.scrollTo.mockClear();
  window.scrollY = 180;
  click("aside button:nth-of-type(2)");
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(el(".record")).toBeNull();
  await clickAsync("nav button:nth-child(4)");
  await traverse();
  expect(el(".heading h2").textContent).toContain("관심");
  await traverse();
  expect(el(".record").textContent).toContain("개발자");
});

test("one back clears a whole search from the first screen", async () => {
  await signedIn();
  input("header input", "테");
  input("header input", "테스트");
  await traverse();
  expect(el("header input").value).toBe("");
  expect(el(".story")).toBeTruthy();
});

test("leaving notes during a pending detail request keeps the previous page", async () => {
  await signedIn();
  const row = {id: 4, title: "일정", body: "업무"};
  fetch.mockResolvedValueOnce(response([row]));
  await clickAsync("nav button:last-child");
  let finish;
  fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  click(".story");
  await traverse();
  await act(async () => { finish(response(row)); });
  expect(el("nav .selected").textContent).toBe("공부 기록");
  expect(el("dialog")).toBeNull();
  expect(el(".reader")).toBeNull();
  await traverse(() => window.history.forward());
  expect(el("nav .selected").textContent).toBe("내 메모");
});

test("going back restores scroll and branching discards forward entries", async () => {
  await signedIn();
  window.scrollY = 384;
  click(".story");
  window.scrollY = 0;
  await traverse();
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 384);
  click("nav button:nth-child(2)");
  await traverse();
  await traverse(() => window.history.forward());
  expect(el("nav .selected").textContent).toBe("기술면접 백과");
});

test("non-admins can read existing posts and write notes without editing posts", async () => {
  localStorage.setItem("jungs.study.member.22", JSON.stringify({
    items: [{id: "post", kind: "blog", title: "기존 글", text: "본문", part: "sec-cs"}],
    folders: [], saved: [], done: [],
  }));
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
  await signedIn("ADMIN");
  click(".heading .primary");
  expect(el("dialog")).toBeTruthy();
  fetch.mockResolvedValueOnce(response({access_token: "renewed", role: "USER"}));
  await act(async () => { jest.advanceTimersByTime(3300000); });
  expect(el("dialog")).toBeNull();
  expect(el(".heading").textContent).not.toContain("글쓰기");
});

test("reader controls persist size and theme, and focus is temporary", async () => {
  await signedIn();
  click(".story");
  click('[aria-label="읽기 설정"]');
  expect(el("output").textContent).toBe("18px");
  click('[aria-label="글자 크게"]');
  click('[aria-label="화면 색상"] button:nth-child(2)');
  expect(document.documentElement.dataset.theme).toBe("sepia");
  click(".reading-tools .line [aria-pressed]:not(.bookmark)");
  expect(el(".reader.focused")).toBeTruthy();
  await traverse();
  expect(el(".reader")).toBeNull();
  click(".story");
  expect(el(".reader.focused")).toBeNull();
  expect(el("output").textContent).toBe("19px");
  expect(localStorage.getItem("jungs.study.theme")).toBe("sepia");
});

test("the curriculum preserves every original lesson and has complete security labs", () => {
  const old = require("../features/study/data/interview.json");
  const {additions, securityAdditions, stages} = require("../features/study/data/curriculum");
  const expected = old.filter(x => x.id !== "matrix").map(x => x.id)
    .concat([...additions, ...securityAdditions].map(row => row[0]));
  expect(lessons.map(x => x.id).sort()).toEqual(expected.sort());
  expect(lessons[0].stage).toBe(stages[0]);
  expect(lessons.at(-1).stage).toBe(stages.at(-1));
  for (const lesson of lessons.filter(x => x.part === "sec-auth")) {
    expect(lesson.examples.length).toBeGreaterThan(0);
    for (const lab of lesson.examples) {
      expect(lab.flow.length).toBeGreaterThan(2);
      expect(lab.labels).toHaveLength(lab.flow.length);
      expect(lab.code).toBeTruthy();
      expect(lab.refs.length).toBeGreaterThan(0);
    }
  }
});

test("course filter, sequence search and lesson navigation", async () => {
  await signedIn();
  click("nav button:nth-child(2)");
  input('[aria-label="학습 과정"]', "기술 리딩");
  expect(el(".story .level").textContent).toContain("8년차");
  expect(el(".course-picker details").textContent).toContain("복구 훈련");
  click(".story");
  click(".next-lesson");
  expect(el(".reader h1").textContent).toContain("리전 장애 훈련");
  await traverse();
  expect(el(".reader h1").textContent).toContain("CQRS");
  await traverse();
  input('[aria-label="학습 과정"]', "labs");
  input("header input", "OAuth2.0");
  expect(el(".list").textContent).toContain("PKCE");
  input("header input", "verifyAuthenticationResponse");
  click(".story");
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
      expect(lessons.find(lesson => lesson.id === item.id).part).toBe(part.id);
    }
  }
});

test.each(["blog", "interview"])("%s follows category order through next, back and completion", async tab => {
  await signedIn();
  if (tab === "interview") click("nav button:nth-child(2)");
  const index = parts.findIndex(part => part.id === "sec-msa");
  click("aside > button:nth-of-type(" + (index + 3) + ")");
  expect(el('[aria-label="카테고리 복습"]').textContent).toContain("0 / 4 완료");
  expect(el(".story .level").textContent).toBe("1 / 4 · 핵심 복습");
  click(".story");
  expect(el(".reader h1").textContent).toContain("CAP");
  click(".actions button[aria-pressed]");
  click(".next-lesson");
  expect(el(".reader h1").textContent).toContain("Gateway");
  expect(el(".reader .level").textContent).toBe("2 / 4 · 실무 적용");
  await traverse();
  await traverse();
  expect(el('[aria-label="카테고리 복습"]').textContent).toContain("1 / 4 완료");
});

test("glossary entries cover every category and link to a lesson", () => {
  const {terms} = require("../features/study/data/glossary");
  expect(new Set(terms.map(term => term.english)).size).toBe(terms.length);
  const categories = new Set();
  for (const term of terms) {
    expect(term.definition && term.example && term.name).toBeTruthy();
    categories.add(lessons.find(item => item.id === term.lessonId).part);
  }
  expect(categories).toEqual(new Set(parts.map(part => part.id)));
});

test.each(["USER", "ADMIN"])("glossary lookup and return for %s", async role => {
  await signedIn(role);
  const glossary = Array.from(document.querySelectorAll("nav button"))
    .find(button => button.textContent === "개발 용어");
  act(() => glossary.click());
  expect(el(".glossary")).toBeTruthy();
  click("aside button.tone1:nth-of-type(9)");
  for (const query of ["제이더블유티", "json web token", "jwt"]) {
    input("header input", query);
    expect(el(".glossary h3").textContent).toContain("JWT");
  }
  click(".glossary article button");
  expect(el(".reader h1").textContent).toContain("JWT");
  await traverse(() => el(".reader .line button").click());
  expect(el("header input").value).toBe("jwt");
  expect(el("aside .on").textContent).toContain("인증 · 보안");
  input("header input", "없는개발용어");
  expect(el(".glossary .empty")).toBeTruthy();
  click(".glossary-heading button");
  expect(el("header input").value).toBe("");
  expect(el("aside .on").textContent).toContain("전체 용어");
  expect(fetch).toHaveBeenCalledTimes(1);
});
