import {ArrowRightIcon, FingerPrintIcon} from "@heroicons/react/24/outline";
import LoginPreview from "./LoginPreview";
import {PasskeyOriginError, supportsPasskeys} from "./passkeys";
import Recovery from "./Recovery";
import Register from "./Register";
import {useEffect, useState} from "react";
import {providers, startSocial, studyUrl} from "./auth";
import ThemeToggle, {useTheme} from "../../components/ThemeToggle";

import type {Auth} from "./auth";
import React from "react";

const providerIcons: Record<string, string> = {
  kakao: "kakao.svg",
  naver: "naver.png",
  google: "google.png",
};

type LoginProps = Pick<
  Auth,
  | "login"
  | "loginWithPasskey"
  | "socialSignup"
  | "needsEmailVerify"
  | "verifyAdminCode"
  | "cancelAdminVerify"
> & {browse: () => void; message: string};

export default function Login({
  browse,
  login,
  loginWithPasskey,
  message,
  socialSignup,
  needsEmailVerify,
  verifyAdminCode,
  cancelAdminVerify,
}: LoginProps) {
  const theme = useTheme();
  const [error, setError] = useState<React.ReactNode>("");
  const [busy, setBusy] = useState(false);

  const [usingPasskey, setUsingPasskey] = useState(false);
  const [screen, setScreen] = useState(window.location.hash);
  const [recovered, setRecovered] = useState(false);
  const [registeredId, setRegisteredId] = useState("");

  useEffect(() => {
    function sync() {
      setScreen(window.location.hash);
      setRecovered(false);
      setError("");
      setRegisteredId("");
    }
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function showLogin(id = "", reset = false) {
    setRecovered(reset);
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search
    );
    setRegisteredId(id);
    setError("");
    setScreen("");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    setRegisteredId("");
    e.preventDefault();
    setBusy(true);
    const fields = new FormData(e.currentTarget);
    try {
      await login(
        String(fields.get("id") ?? "").trim(),
        String(fields.get("password") ?? "")
      );
      setError("");
      setBusy(false);
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof SyntaxError
          ? "로그인 서버 연결을 확인해 주세요."
          : err instanceof Error
          ? err.message
          : String(err)
      );
      setBusy(false);
    }
  }

  async function handlePasskeyLogin() {
    setRegisteredId("");
    setError("");
    setBusy(true);
    setUsingPasskey(true);
    try {
      await loginWithPasskey();
    } catch (err) {
      if (err instanceof PasskeyOriginError) {
        setError(<>{err.message} <a href={new URL("/login", studyUrl).href}>운영 로그인 화면 열기 ↗</a></>);
      } else {
        setError(err instanceof Error ? err.message : "패스키 로그인에 실패했습니다.");
      }
    } finally {
      setUsingPasskey(false);
      setBusy(false);
    }
  }

  async function submitVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fields = new FormData(e.currentTarget);
    try {
      await verifyAdminCode(String(fields.get("code") ?? "").trim());
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof SyntaxError
          ? "인증 서버 연결을 확인해 주세요."
          : err instanceof Error
          ? err.message
          : String(err)
      );
      setBusy(false);
    }
  }

  function handleCancel() {
    setError("");
    setBusy(false);
    cancelAdminVerify();
  }

  if (needsEmailVerify) {
    return (
      <main className="signin">
        <ThemeToggle {...theme} />
        <section aria-label="이메일 인증">
          <h1>
            <img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />
            Jungs Tech
          </h1>
          <p>관리자 2차 인증</p>
          <form key="email-verification" onSubmit={submitVerify}>
            <p
              style={{
                fontSize: "0.9rem",
                color: "var(--text-secondary, #888)",
                marginBottom: "0.5rem",
              }}
            >
              hjw9504@naver.com으로 인증 코드를 발송했습니다.
            </p>
            <label>
              인증 코드
              <input
                required
                name="code"
                autoComplete="one-time-code"
                placeholder="인증 코드 입력"
                autoFocus
              />
            </label>
            {(error || message) && <p role="alert">{error || message}</p>}
            <button className="primary" disabled={busy}>
              {busy ? "확인 중…" : "인증 확인"}
            </button>
            <button type="button" disabled={busy} onClick={handleCancel}>
              취소
            </button>
          </form>
        </section>
      </main>
    );
  }

  if (screen === "#register" || socialSignup) {
    return (
      <main className="signin">
        <ThemeToggle {...theme} />
        <Register showLogin={showLogin} socialSignup={socialSignup} />
      </main>
    );
  }

  if (screen === "#recover") {
    return (
      <main className="signin">
        <ThemeToggle {...theme} />
        <Recovery showLogin={showLogin} />
      </main>
    );
  }

  return (
    <main className="signin login-page">
      <div className="login-bar">
        <h1>
          <img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />
          Jungs Tech
        </h1>
        <ThemeToggle {...theme} />
      </div>
      <div className="login-layout">
        <LoginPreview />
        <section aria-label="로그인">
          <h2>로그인</h2>
          <p>학습 기록과 북마크를 이어서 확인하세요.</p>
          <form key="credentials" onSubmit={submit}>
            {registeredId && (
              <small className="auth-success" role="status">
                {recovered
                  ? "비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요."
                  : "회원가입이 완료되었습니다. 로그인해 주세요."}
              </small>
            )}
            <label>
              아이디
              <input
                required
                name="id"
                autoComplete="username"
                defaultValue={registeredId}
              />
            </label>
            <label>
              비밀번호
              <input
                required
                type="password"
                name="password"
                autoComplete="current-password"
              />
            </label>
            {!registeredId && (error || message) && (
              <p role="alert">{error || message}</p>
            )}
            <button className="primary" disabled={busy}>
              {busy && !usingPasskey ? "로그인 중…" : "로그인"}
            </button>
          </form>
          {supportsPasskeys() && (
            <button type="button" className="passkey-login" disabled={busy} onClick={handlePasskeyLogin}>
              <FingerPrintIcon aria-hidden="true" />
              {usingPasskey ? "패스키 확인 중…" : "패스키로 로그인"}
            </button>
          )}
          <div className="divider">간편 로그인</div>
          <div className="providers">
            {Object.entries(providers).map(([key, name]) => (
              <button
                key={key}
                className={key}
                aria-label={`${name}로 로그인`}
                title={`${name}로 로그인`}
                disabled={busy}
                onClick={() => window.location.assign(startSocial(key))}
              >
                <img
                  src={process.env.PUBLIC_URL + "/images/providers/" + providerIcons[key]}
                  alt=""
                  width="48"
                  height="48"
                />
              </button>
            ))}
          </div>
          <div className="auth-switch">
            <a href="#register">회원가입</a>
            <span aria-hidden="true">·</span>
            <a href="#recover">비밀번호 찾기</a>
          </div>
          <button className="browse-link" onClick={browse}>
            로그인 없이 둘러보기 <ArrowRightIcon aria-hidden="true" />
          </button>
        </section>
      </div>
    </main>
  );
}
