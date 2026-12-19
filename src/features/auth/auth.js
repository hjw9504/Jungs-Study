import {loginDestination, loginRoute, normalizeLocation, routeAt} from "../../app/routes";
import { useState, useEffect } from "react";

const fields = {
  accessToken: "access_token", refreshToken: "refresh_token",
  memberId: "member_id", name: "name", userId: "user_id", role: "role",
};
export const providers = { kakao: "카카오", naver: "네이버", google: "구글" };
const pending = "jungs.study.oauth";
const expired = "로그인이 만료되었습니다. 다시 로그인해 주세요.";
function cookie(key) {
  const entry = document.cookie.split("; ").find(s => s.startsWith(key + "="));
  try { return entry ? decodeURIComponent(entry.slice(key.length + 1)) : ""; }
  catch { return ""; }
}
function save(key, value, seconds = 3600) {
  document.cookie = key + "=" + encodeURIComponent(value) +
    "; Path=/; SameSite=Lax; Max-Age=" + seconds +
    (window.location.protocol === "https:" ? "; Secure" : "");
}
function claims(token) {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch { return {}; }
}
const postErrors = {
  "user/idp/register": "간편 회원가입에 실패했습니다. 입력 정보를 확인하거나 간편 로그인을 다시 시작해 주세요.",
  "user/register": "회원가입에 실패했습니다. 입력한 정보를 확인해 주세요.",
  "user/login": "아이디와 비밀번호를 확인해 주세요.",
  "email/auth/code": "인증 코드 발송에 실패했습니다. 다시 시도해 주세요.",
  "email/verify/code": "인증 코드가 올바르지 않습니다.",
};
async function post(path, data, headers = {}) {
  const response = await fetch("/api/" + path, {
    method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  if (!response.ok && response.status !== 401 && response.status !== 403)
    throw Error("인증 서버에 연결할 수 없습니다. 다시 시도해 주세요.");
  if (response.ok) {
    const json = await response.json();
    if (json.error_code === 0) return json.result_data;
  }
  throw Error(postErrors[path] ?? expired);
}

export async function checkUserId(id) {
  const params = new URLSearchParams({ user_id: id });
  const response = await fetch("/api/user/check/userId?" + params, {
    method: "GET", cache: "no-store",
  });
  const json = response.ok && await response.json();
  if (json.error_code !== 0 || typeof json.result_data !== "boolean")
    throw Error("아이디 중복 확인에 실패했습니다. 다시 시도해 주세요.");
  if (json.result_data) throw Error("이미 사용 중인 아이디입니다.");
}

export async function sendSignupCode(email) {
  const data = await post("email/auth/code", { email });
  if (!data?.email_verify_token) throw Error(postErrors["email/auth/code"]);
  return data.email_verify_token;
}

export function verifySignupCode(email, token, code) {
  return post("email/verify/code", { email, email_verify_token: token, auth_code: code });
}

export async function register(fields) {
  const result = await post("user/register", fields);
  if (result !== "success") throw Error(postErrors["user/register"]);
}

export const studyUrl = "https://jungs-auth.dev/";

const socialLifetime = 10 * 60 * 1000;
const redirect = new URL(studyUrl).pathname;
function redirectRecord({ provider, time }) {
  return JSON.stringify({ provider, redirect, expires: time + socialLifetime });
}

export function startSocial(provider, origin = window.location.origin) {
  if (!Object.hasOwn(providers, provider)) throw Error("지원하지 않는 로그인 방식입니다.");
  // Start on the callback origin so sessionStorage survives the OAuth round trip.
  const route = routeAt(window.location.pathname);
  const path = route === loginRoute ? loginDestination() : route.path;
  if (origin !== new URL(studyUrl).origin) return new URL(path, studyUrl).href + "#social=" + provider;
  const request = { provider, path, time: Date.now() };
  sessionStorage.setItem(pending, JSON.stringify(request));
  // Shared with the main app's /idp/result when the server omits redirect.
  sessionStorage.setItem("idp_redirect", redirectRecord(request));
  save("studyOAuth", provider, socialLifetime / 1000);
  const base = process.env.REACT_APP_AUTH_SERVER || "/api";
  const params = new URLSearchParams({ redirectUri: studyUrl, redirect });
  return base + "/oauth/" + provider + "?" + params.toString();
}

function clearSocialRequest() {
  let request;
  try { request = JSON.parse(sessionStorage.getItem(pending)); }
  catch { request = null; }
  sessionStorage.removeItem(pending);
  if (request && sessionStorage.getItem("idp_redirect") === redirectRecord(request)) {
    sessionStorage.removeItem("idp_redirect");
  }
  save("studyOAuth", "", 0);
  return request;
}

async function socialResult(params) {
  const request = clearSocialRequest();
  const idpType = params.get("idp_type")?.toLowerCase();
  const idp_token = params.get("idp_token");
  if (!idp_token || !Number.isFinite(request?.time) || request.provider !== idpType ||
      Date.now() >= request.time + socialLifetime || !Object.hasOwn(providers, idpType))
    throw Error("간편 로그인을 다시 시작해 주세요.");
  const target = new URL(request.path || "/", studyUrl);
  const tab = routeAt(target.pathname);
  const path = tab?.id ? tab.path : "/";
  window.history.replaceState(null, "", path + (target.searchParams.has("guide") ? "?guide=1" : ""));
  const body = { idp_type: idpType, idp_token };
  const linked = await post("oauth/check/idp/register", body);
  if (linked === false) return { signup: { body, expires: request.time + socialLifetime } };
  if (linked !== true) throw Error("계정 연결 상태를 확인할 수 없습니다. 다시 시도해 주세요.");
  return { user: await post("user/idp/login", body) };
}

function makeSession(data) {
  const token = data?.access_token;
  const user = String(data?.member_id ?? "");
  const { sub, exp } = claims(token);
  const expires = Math.min(Date.now() + 3600000, exp == null ? Infinity : exp * 1000);
  if (!token || !user || (sub != null && String(sub) !== user) || !(expires > Date.now()))
    throw Error(expired);
  return { token, user, expires, role: data.role };
}
function persist(data) {
  const session = makeSession(data);
  for (const [key, field] of Object.entries(fields)) save(key, data[field] ?? "");
  return session;
}
function matches(session) {
  return cookie("accessToken") === session.token && cookie("memberId") === session.user;
}

export function useAuth() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [pendingAdmin, setPendingAdmin] = useState(null);
  const [pendingSignup, setPendingSignup] = useState(null);

  async function registerSocial(name, email) {
    const { body, expires } = pendingSignup;
    if (Date.now() >= expires) {
      setPendingSignup(null);
      setError("가입 시간이 만료되었습니다. 간편 로그인을 다시 시작해 주세요.");
      return;
    }
    const result = await post("user/idp/register", { ...body, name, email });
    if (result === false) throw Error(postErrors["user/idp/register"]);
    try {
      const user = await post("user/idp/login", body);
      setSession(persist(user));
      setError("");
    } catch {
      setError("회원가입은 완료되었습니다. 간편 로그인을 다시 시도해 주세요.");
    } finally {
      setPendingSignup(null);
    }
  }

  function logout() {
    Object.keys(fields).forEach(key => save(key, "", 0));
    clearSocialRequest();
    setPendingSignup(null);
    setSession(null);
    setPendingAdmin(null);
    setError("");
    try { localStorage.setItem("jungs.study.logout", String(Date.now())); } catch {}
  }
  async function login(user_id, user_pw) {
    const data = await post("user/login", { user_id, user_pw });
    if (data.role === "ADMIN") {
      const verifyData = await post("email/auth/code", { email: "hjw9504@naver.com" }, { Authorization: "Bearer " + data.access_token });
      setPendingAdmin({ ...data, email_verify_token: verifyData?.email_verify_token });
      setError("");
      return;
    }
    setSession(persist(data));
    setError("");
  }
  async function verifyAdminCode(code) {
    if (!pendingAdmin) throw Error("인증 요청이 없습니다.");
    await post("email/verify/code", { email: "hjw9504@naver.com", email_verify_token: pendingAdmin.email_verify_token, auth_code: code }, { Authorization: "Bearer " + pendingAdmin.access_token });
    setSession(persist(pendingAdmin));
    setPendingAdmin(null);
    setError("");
  }
  function cancelAdminVerify() {
    setPendingAdmin(null);
    setError("");
  }
  useEffect(() => {
    let active = true;
    normalizeLocation();
    window.addEventListener("popstate", normalizeLocation);
    async function restore() {
      const route = routeAt(window.location.pathname);
      const params = new URLSearchParams(route ? window.location.hash.slice(1) || window.location.search : "");
      const provider = params.get("social");
      if (Object.hasOwn(providers, provider) && window.location.origin === new URL(studyUrl).origin) {
        window.history.replaceState(null, "", route.path + window.location.search);
        window.location.replace(startSocial(provider));
        return;
      }
      if (params.has("idp_token") || params.has("idp_type")) {
        window.history.replaceState(null, "", new URL(studyUrl).pathname);
        const { signup, user } = await socialResult(params);
        if (!active) return;
        if (signup) setPendingSignup(signup);
        else setSession(persist(user));
        return;
      }
      const token = cookie("accessToken");
      if (!token) return;
      if (sessionStorage.getItem(pending)) clearSocialRequest();
      const current = makeSession({ access_token: token, member_id: cookie("memberId"), role: cookie("role") });
      const result = await post("token/verify", {}, { Authorization: "Bearer " + token });
      if (result === false) throw Error(expired);
      if (active && matches(current) && current.expires > Date.now()) setSession(current);
    }
    restore().catch(err => {
      if (active) setError(err instanceof TypeError || err instanceof SyntaxError
        ? "로그인 상태를 확인할 수 없습니다." : err.message);
    }).finally(() => { if (active) setChecking(false); });
    return () => {
      active = false;
      window.removeEventListener("popstate", normalizeLocation);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    function end() {
      if (active) {
        active = false;
        setSession(null);
        setError(expired);
      }
    }
    function check() {
      if (!matches(session) || session.expires <= Date.now()) end();
    }
    const remaining = session.expires - Date.now();
    const deadline = setTimeout(end, remaining);
    const refresh = cookie("refreshToken");
    const timer = refresh && setTimeout(async () => {
      try {
        if (!matches(session)) return end();
        const data = await post("token/refresh", { member_id: session.user },
          { "x-refresh-token": refresh });
        if (!active || !matches(session) || session.expires <= Date.now()) return end();
        const updated = Object.fromEntries(Object.entries(fields).map(([key, field]) =>
          [field, data[field] ?? cookie(key)]));
        updated.role = Object.hasOwn(data, "role") ? data.role : session.role;
        if (!data.access_token || String(updated.member_id) !== session.user) return end();
        setSession(persist(updated));
      } catch { end(); }
    }, remaining - Math.min(300000, remaining / 2));
    window.addEventListener("storage", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(deadline);
      window.removeEventListener("storage", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session]);
  const socialSignup = pendingSignup && {
    provider: providers[pendingSignup.body.idp_type],
    submit: registerSocial,
    cancel: () => setPendingSignup(null),
  };
  return { login, logout, checking, error, socialSignup, isAdmin: session?.role === "ADMIN", token: session?.token, user: session?.user, name: cookie("name") || cookie("userId"), needsEmailVerify: !!pendingAdmin, verifyAdminCode, cancelAdminVerify };
}
