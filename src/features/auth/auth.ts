import {authenticatePasskey} from "./passkeys";
import {prepareStudyDetail} from "../study/studyPages";
import {apiFetch} from "./apiFetch";
import {loginDestination, loginRoute, normalizeLocation, routeAt} from "../../app/routes";
import { useState, useEffect, useRef } from "react";

export interface LoginResult {
  access_token: string;
  refresh_token?: string;
  member_id: string | number;
  role?: string;
  user_id?: string;
  name?: string;
}

interface AdminChallenge {
  resendEmail?: string;
  user_id: string;
  email_verify_token: string;
}

interface LoginSession {
  user: string;
  token: string;
  expires: number;
  role?: string;
}

export type AuthFetch = (url: string, options: RequestInit) => Promise<Response>;
interface SessionClient {
  authFetch: AuthFetch;
  check: () => Promise<LoginSession | void> | void;
  refresh: () => Promise<LoginSession | void> | void;
  publish: () => void;
}
type ActiveSession = LoginSession & {client: SessionClient};
export type Auth = ReturnType<typeof useAuth>;

const fields: Record<string, keyof LoginResult> = {
  accessToken: "access_token", refreshToken: "refresh_token",
  memberId: "member_id", name: "name", userId: "user_id", role: "role",
};
export const providers: Record<string, string> = { kakao: "카카오", github: "GitHub", google: "구글" };
const pending = "jungs.study.oauth";
const expired = "로그인이 만료되었습니다. 다시 로그인해 주세요.";
function cookie(key: string) {
  const entry = document.cookie.split("; ").find(s => s.startsWith(key + "="));
  try { return entry ? decodeURIComponent(entry.slice(key.length + 1)) : ""; }
  catch { return ""; }
}
function save(key: string, value: string | number, seconds = 3600) {
  // The OAuth handoff needs Lax. Refresh runs only inside the app.
  const sameSite = key === "refreshToken" ? "Strict" : "Lax";
  document.cookie = key + "=" + encodeURIComponent(value) +
    "; Path=/; SameSite=" + sameSite + "; Max-Age=" + seconds +
    (window.location.protocol === "https:" ? "; Secure" : "");
}
function claims(token?: string): {sub?: string; exp?: number} {
  try {
    if (!token) return {};
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch { return {}; }
}
const postErrors: Record<string, string> = {
  "user/idp/register": "간편 회원가입에 실패했습니다. 입력 정보를 확인하거나 간편 로그인을 다시 시작해 주세요.",
  "user/register": "회원가입에 실패했습니다. 입력한 정보를 확인해 주세요.",
  "user/login": "아이디와 비밀번호를 확인해 주세요.",
  "user/login/verify": "인증 코드가 올바르지 않거나 만료되었습니다.",
  "email/auth/code": "인증 코드 발송에 실패했습니다. 다시 시도해 주세요.",
  "email/verify/code": "인증 코드가 올바르지 않습니다.",
};
async function post(path: string, data: object, headers: Record<string, string> = {}) {
  const response = await apiFetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  if (path === "user/login/verify" && response.status === 400)
    throw Error(postErrors[path]);
  if (!response.ok && response.status !== 401 && response.status !== 403)
    throw Error("인증 서버에 연결할 수 없습니다. 다시 시도해 주세요.");
  if (response.ok) {
    const json = await response.json();
    if (json.error_code === 0) return json.result_data;
  }
  throw Object.assign(Error(postErrors[path] ?? expired), { status: response.status });
}

export async function userIdExists(id: string) {
  const params = new URLSearchParams({ user_id: id });
  const response = await apiFetch("/api/user/check/userId?" + params, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
  const json = response.ok && await response.json();
  if (json.error_code !== 0 || typeof json.result_data !== "boolean")
    throw Error("아이디 확인에 실패했습니다. 다시 시도해 주세요.");
  return json.result_data;
}

export async function checkUserId(id: string) {
  if (await userIdExists(id)) throw Error("이미 사용 중인 아이디입니다.");
}

export async function sendEmailCode(email: string) {
  const data = await post("email/auth/code", { email });
  if (typeof data?.email_verify_token !== "string" || !data.email_verify_token.trim()) throw Error(postErrors["email/auth/code"]);
  return data.email_verify_token;
}

export function verifySignupCode(email: string, token: string, code: string) {
  return post("email/verify/code", { email, email_verify_token: token, auth_code: code });
}

export async function register(fields: Record<string, string>) {
  const result = await post("user/register", fields);
  if (result !== "success") throw Error(postErrors["user/register"]);
}

export const studyUrl = "https://jungs-auth.dev/";

const socialLifetime = 10 * 60 * 1000;
const redirect = new URL(studyUrl).pathname;
function redirectRecord({ provider, time }: {provider: string; time: number}) {
  return JSON.stringify({ provider, redirect, expires: time + socialLifetime });
}

export function startSocial(provider: string, origin = window.location.origin) {
  if (!Object.hasOwn(providers, provider)) throw Error("지원하지 않는 로그인 방식입니다.");
  // Start on the callback origin so sessionStorage survives the OAuth round trip.
  const route = routeAt(window.location.pathname);
  const path = route === loginRoute ? loginDestination() : route?.path ?? "/";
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
  try { request = JSON.parse(sessionStorage.getItem(pending) ?? "null"); }
  catch { request = null; }
  sessionStorage.removeItem(pending);
  if (request && sessionStorage.getItem("idp_redirect") === redirectRecord(request)) {
    sessionStorage.removeItem("idp_redirect");
  }
  save("studyOAuth", "", 0);
  return request;
}

async function socialResult(params: URLSearchParams) {
  const request = clearSocialRequest();
  const idpType = params.get("idp_type")?.toLowerCase();
  const state = params.get("state");
  if (!state?.trim() || state === "null" || params.has("idp_token") || params.getAll("state").length !== 1 || params.getAll("idp_type").length !== 1 ||
      !Number.isFinite(request?.time) || request.time > Date.now() || request.provider !== idpType ||
      Date.now() >= request.time + socialLifetime || !idpType || !Object.hasOwn(providers, idpType))
    throw Error("간편 로그인을 다시 시작해 주세요.");
  const target = new URL(request.path || "/", studyUrl);
  prepareStudyDetail(target.pathname);
  const tab = routeAt(target.pathname);
  const path = tab?.id ? tab.path : "/";
  window.history.replaceState(null, "", path + (target.searchParams.has("guide") ? "?guide=1" : ""));
  const verified = await post("oauth/token/verify/" + idpType, { state });
  if (!verified?.idp_user_id || verified.idp_type !== idpType)
    throw Error("간편 로그인 검증에 실패했습니다. 다시 시도해 주세요.");
  const body = { state, idpType };
  const linked = await post("oauth/check/idp/register", body);
  if (linked === false) return { signup: { body, expires: request.time + socialLifetime } };
  if (linked !== true) throw Error("계정 연결 상태를 확인할 수 없습니다. 다시 시도해 주세요.");
  return { user: await post("user/idp/login", body) };
}

function makeSession(data: LoginResult): LoginSession {
  const token = data?.access_token;
  const user = String(data?.member_id ?? "");
  const { sub, exp } = claims(token);
  const expires = Math.min(Date.now() + 3600000, exp == null ? Infinity : exp * 1000);
  if (!token || !user || (sub != null && String(sub) !== user) || !(expires > Date.now()))
    throw Error(expired);
  return { token, user, expires, role: data.role };
}
function clearSession() {
  Object.keys(fields).forEach(key => save(key, "", 0));
}

function persist(data: LoginResult, renewing = false) {
  const session = makeSession(data);
  const accessAge = Math.ceil((session.expires - Date.now()) / 1000);
  const refresh = data.refresh_token;
  const exp = claims(refresh).exp;
  const configured = Number(process.env.REACT_APP_REFRESH_MAX_AGE);
  const maxAge = Number.isSafeInteger(configured) && configured > 0 ? configured : 14 * 86400;
  const refreshAge = !refresh ? 0 : exp != null && Number.isFinite(exp)
    ? Math.min(maxAge, Math.max(0, Math.floor(exp - Date.now() / 1000))) : maxAge;
  save("accessToken", session.token, accessAge);
  // An unchanged RT keeps its original cookie deadline.
  if (!renewing || (refresh && refresh !== cookie("refreshToken")))
    save("refreshToken", refresh ?? "", refreshAge);
  for (const [key, field] of Object.entries(fields)) {
    if (key === "accessToken" || key === "refreshToken") continue;
    save(key, data[field] ?? "", Math.max(accessAge, refreshAge));
  }
  return session;
}

// Each login owns its requests so a late response cannot revive a logged-out session.
function sessionClient(initial: LoginSession, owner: React.MutableRefObject<SessionClient | null>,
  setSession: (session: ActiveSession | null) => void, setError: (message: string) => void): SessionClient {
  let current = initial;
  let pendingRefresh: Promise<LoginSession | void> | null;
  const client = { authFetch, refresh, check, publish };
  owner.current = client;

  function publish() {
    setSession({ ...current, client });
  }
  function matches() {
    const token = cookie("accessToken");
    return owner.current === client && cookie("memberId") === current.user &&
      (!token || token === current.token);
  }
  function end(clear = false) {
    if (owner.current !== client) return;
    if (clear && matches()) clearSession();
    owner.current = null;
    setSession(null);
    setError(expired);
  }
  async function renew(rt: string) {
    try {
      const data = await post("token/refresh", { member_id: current.user }, { "x-refresh-token": rt });
      if (!matches() || cookie("refreshToken") !== rt) return end();
      if (!data?.access_token || String(data.member_id ?? current.user) !== current.user)
        return end(true);
      current = persist({
        member_id: current.user, role: current.role, name: cookie("name"), user_id: cookie("userId"),
        ...data, refresh_token: data.refresh_token || rt,
      }, true);
      publish();
      return current;
    } catch (err) {
      end(cookie("refreshToken") === rt && err instanceof Error && "status" in err && (err.status === 401 || err.status === 403));
    }
  }
  function refresh() {
    if (!matches()) return end();
    if (pendingRefresh) return pendingRefresh;
    const rt = cookie("refreshToken");
    if (!rt) return end(true);
    pendingRefresh = renew(rt).finally(() => { pendingRefresh = null; });
    return pendingRefresh;
  }
  function check() {
    if (!matches()) return end();
    if (!cookie("accessToken") || current.expires <= Date.now()) return refresh();
  }
  async function authFetch(url: string, options: RequestInit) {
    const send = () => apiFetch(url, {
      ...options, headers: { ...options.headers, Authorization: "Bearer " + current.token },
    });
    await check();
    if (!matches()) throw Error(expired);
    const sent = current;
    const response = await send();
    if (response.status !== 401 || !matches()) return response;
    if (sent === current) {
      if (!cookie("refreshToken")) return response;
      await refresh();
    }
    if (!matches()) return response;
    const retry = current;
    const result = await send();
    if (result.status === 401 && retry === current) end(true);
    return result;
  }
  return client;
}

export function useAuth() {
  const owner = useRef<SessionClient | null>(null);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [pendingAdmin, setPendingAdmin] = useState<AdminChallenge | null>(null);
  const [pendingSignup, setPendingSignup] = useState<{body: {state: string; idpType: string}; expires: number} | null>(null);

  function signIn(data: LoginResult) {
    sessionClient(persist(data), owner, setSession, setError).publish();
  }

  async function registerSocial(name: string, email: string) {
    if (!pendingSignup) return;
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
      signIn(user);
      setError("");
    } catch {
      setError("회원가입은 완료되었습니다. 간편 로그인을 다시 시도해 주세요.");
    } finally {
      setPendingSignup(null);
    }
  }

  function logout() {
    window.history.replaceState(null, "", loginRoute.path);
    owner.current = null;
    clearSession();
    clearSocialRequest();
    setPendingSignup(null);
    setSession(null);
    setPendingAdmin(null);
    setError("");
    try { localStorage.setItem("jungs.study.logout", String(Date.now())); } catch {}
  }
  async function loginWithPasskey() {
    signIn(await authenticatePasskey());
    setError("");
  }
  async function login(user_id: string, user_pw: string) {
    const data = await post("user/login", { user_id, user_pw });
    if (data?.role === "ADMIN") {
      // Some servers already send the code and return its token with the login response.
      const email = typeof data.email === "string" ? data.email.trim() : "";
      const resendEmail = /^[^\s@,;]+@[^\s@,;]+$/.test(email) ? email : undefined;
      let {email_verify_token} = data;
      if (typeof email_verify_token !== "string" || !email_verify_token.trim()) {
        if (!resendEmail) throw Error("관리자 이메일 인증 정보를 받지 못했습니다. 다시 로그인해 주세요.");
        email_verify_token = await sendEmailCode(resendEmail);
      }
      setPendingAdmin({ user_id: data.user_id ?? user_id, email_verify_token, resendEmail });
      setError("");
      return;
    }
    signIn(data);
    setError("");
  }
  async function resendAdminCode() {
    if (!pendingAdmin?.resendEmail) throw Error("다시 로그인해 주세요.");
    const email_verify_token = await sendEmailCode(pendingAdmin.resendEmail);
    setPendingAdmin(current => current === pendingAdmin
      ? { user_id: pendingAdmin.user_id, email_verify_token }
      : current);
  }
  async function verifyAdminCode(code: string) {
    if (!pendingAdmin) throw Error("인증 요청이 없습니다.");
    if (!/^\d{5}$/.test(code)) throw Error("숫자 5자리를 입력해 주세요.");
    const {user_id, email_verify_token} = pendingAdmin;
    const verified: LoginResult = await post("user/login/verify", { user_id, email_verify_token, auth_code: code });
    if (verified?.role !== "ADMIN" || !verified.access_token)
      throw Error("로그인 정보를 확인할 수 없습니다. 다시 로그인해 주세요.");
    signIn(verified);
    setPendingAdmin(null);
    setError("");
  }
  function cancelAdminVerify() {
    setPendingAdmin(null);
    setError("");
  }
  useEffect(() => {
    let active = true;
    const {returnTab, returnPageId} = window.history.state ?? {};
    if (window.location.pathname === loginRoute.path && Number.isSafeInteger(returnPageId) &&
        (returnTab === "interview" || returnTab === "glossary")) {
      // A refresh on /login preserves history.state but drops the in-memory route map.
      prepareStudyDetail("/" + returnTab + "/" + returnPageId);
    } else {
      prepareStudyDetail(window.location.pathname);
    }
    normalizeLocation();
    window.addEventListener("popstate", normalizeLocation);
    async function restore() {
      const route = routeAt(window.location.pathname);
      const query = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const callbacks = [query, hash].filter(p => p.has("state") || p.has("idp_token") || p.has("idp_type"));
      if (callbacks.length) {
        window.history.replaceState(null, "", new URL(studyUrl).pathname);
        if (!route || callbacks.length !== 1 || query.has("social") || hash.has("social")) {
          clearSocialRequest();
          throw Error("간편 로그인을 다시 시작해 주세요.");
        }
        const params = callbacks[0];
        const { signup, user } = await socialResult(params);
        if (!active) return;
        if (signup) setPendingSignup(signup);
        else signIn(user);
        return;
      }
      const provider = hash.get("social") || query.get("social");
      if (route && provider && Object.hasOwn(providers, provider) && window.location.origin === new URL(studyUrl).origin) {
        query.delete("social");
        window.history.replaceState(null, "", route.path + (query.toString() ? "?" + query : ""));
        window.location.replace(startSocial(provider));
        return;
      }
      const token = cookie("accessToken");
      const user = cookie("memberId");
      if (!token && !cookie("refreshToken")) return;
      if (!user) throw Error(expired);
      if (sessionStorage.getItem(pending)) clearSocialRequest();
      const role = cookie("role");
      const { exp, sub } = claims(token);
      if (sub != null && String(sub) !== user) throw Error(expired);
      if (!token || (exp != null && exp * 1000 <= Date.now())) {
        return sessionClient({ token, user, role, expires: 0 }, owner, setSession, setError).refresh();
      }
      const current = makeSession({ access_token: token, member_id: user, role });
      let verified;
      try {
        verified = await post("token/verify", {}, { Authorization: "Bearer " + token });
      } catch (err) {
        if (!(err instanceof Error) || !("status" in err) || err.status !== 401) throw err;
        verified = false;
      }
      // A different tab may have logged out or replaced the session during verification.
      if (!active || cookie("memberId") !== user || cookie("accessToken") !== token) return;
      const client = sessionClient(current, owner, setSession, setError);
      if (verified === false || current.expires <= Date.now())
        return client.refresh();
      client.publish();
    }
    restore().catch(err => {
      if (active) setError(err instanceof TypeError || err instanceof SyntaxError
        ? "로그인 상태를 확인할 수 없습니다." : err.message);
    }).finally(() => { if (active) setChecking(false); });
    return () => {
      active = false;
      owner.current = null;
      window.removeEventListener("popstate", normalizeLocation);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const { check, refresh } = session.client;
    const remaining = session.expires - Date.now();
    const deadline = setTimeout(check, remaining);
    const timer = cookie("refreshToken") && setTimeout(refresh,
      remaining - Math.min(300000, remaining / 2));
    window.addEventListener("storage", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      clearTimeout(deadline);
      window.removeEventListener("storage", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session]);
  const socialSignup = pendingSignup && {
    provider: providers[pendingSignup.body.idpType],
    submit: registerSocial,
    cancel: () => setPendingSignup(null),
  };
  return { login, loginWithPasskey, logout, checking, error, dismissError: () => setError(""), socialSignup, isAdmin: session?.role === "ADMIN", authFetch: session?.client.authFetch, user: session?.user, name: cookie("name"), userId: cookie("userId"), needsEmailVerify: !!pendingAdmin, resendAdminCode: pendingAdmin?.resendEmail ? resendAdminCode : undefined, verifyAdminCode, cancelAdminVerify };
}
