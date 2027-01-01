import {apiFetch} from "./apiFetch";
import {useState} from "react";
import {userIdExists} from "./auth";
import React from "react";

const steps = ["아이디 확인", "이메일 확인", "비밀번호 변경"];
const errors: Record<string, string> = {
  103: "입력한 정보를 다시 확인해 주세요.",
  107: "기존 비밀번호와 다르게 설정해 주세요.",
  108: "아이디와 가입 이메일을 확인해 주세요. 간편 로그인 계정은 해당 서비스에서 변경해 주세요.",
  205: "이메일 인증 코드 발송 한도에 도달했습니다. 나중에 다시 시도해 주세요.",
  206: "인증 코드가 틀렸거나 만료되었습니다. 최근에 받은 코드를 확인하거나 다시 받아 주세요.",
};

async function request(path: string, body: object) {
  const response = await apiFetch("/api/user/reset/" + path, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok || json?.error_code !== 0) {
    throw Error(
      errors[json?.error_code] ||
        "요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요."
    );
  }
  return json.result_data;
}

export default function Recovery({
  showLogin,
}: {
  showLogin: (id?: string, reset?: boolean) => void;
}) {
  const [id, setId] = useState("");
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [emailVerifyToken, setEmailVerifyToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const step = emailVerifyToken ? 2 : checked ? 1 : 0;

  function edit(changeId: boolean) {
    if (changeId) {
      setChecked(false);
      setEmail("");
    }
    setEmailVerifyToken("");
    setError("");
  }

  async function send() {
    const result = await request("code", {user_id: id, email: email.trim()});
    if (typeof result !== "string" || !/^[A-Za-z0-9]{20}$/.test(result))
      throw Error("인증 코드 발송을 확인할 수 없습니다.");
    setEmail(email.trim());
    setEmailVerifyToken(result);
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof SyntaxError
          ? "인증 서버 응답을 확인할 수 없습니다. 다시 시도해 주세요."
          : err instanceof Error
          ? err.message
          : String(err)
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    run(async () => {
      if (!checked) {
        if (!id.trim()) throw Error("아이디를 입력해 주세요.");
        if (!(await userIdExists(id.trim())))
          throw Error("등록되지 않은 아이디입니다.");
        setId(id.trim());
        setChecked(true);
        return;
      }
      if (!emailVerifyToken) return send();
      const password = String(fields.get("new_user_pw") ?? "");
      if (!password.trim() || password.length < 8 || password.length > 128)
        throw Error("새 비밀번호는 8~128자로 입력해 주세요.");
      if (password !== String(fields.get("confirmation") ?? ""))
        throw Error("새 비밀번호가 일치하지 않습니다.");
      const result = await request("password", {
        user_id: id,
        email,
        email_verify_token: emailVerifyToken,
        auth_code: String(fields.get("auth_code") ?? "").trim(),
        new_user_pw: password,
      });
      if (result !== "success")
        throw Error("비밀번호 변경을 확인할 수 없습니다.");
      if (window.location.hash === "#recover") showLogin(id, true);
    });
  }

  return (
    <section className="signup" aria-label="비밀번호 찾기">
      <h1>
        <img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />
        비밀번호 찾기
      </h1>
      <p>가입한 이메일로 인증한 뒤 새 비밀번호를 설정하세요.</p>
      <div className="signup-steps">
        {steps.map((label, i) => (
          <span key={label} aria-current={step === i ? "step" : undefined}>
            {label}
          </span>
        ))}
      </div>
      <form onSubmit={submit}>
        <div className="signup-field">
          <label htmlFor="recover-id">아이디</label>
          <div className={checked ? "signup-row" : undefined}>
            <input
              id="recover-id"
              name="user_id"
              autoComplete="username"
              required
              maxLength={255}
              value={id}
              disabled={busy || checked}
              onChange={(e) => setId(e.target.value)}
            />
            {checked && (
              <button type="button" disabled={busy} onClick={() => edit(true)}>
                아이디 변경
              </button>
            )}
          </div>
        </div>
        {checked && (
          <div className="signup-field">
            <label htmlFor="recover-email">가입 이메일</label>
            <div className={emailVerifyToken ? "signup-row" : undefined}>
              <input
                id="recover-email"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                maxLength={254}
                disabled={busy || !!emailVerifyToken}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {emailVerifyToken && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => edit(false)}
                >
                  이메일 변경
                </button>
              )}
            </div>
            {!emailVerifyToken && (
              <small className="auth-success" role="status">
                등록된 아이디입니다. 가입한 이메일을 입력해 주세요.
              </small>
            )}
          </div>
        )}
        {emailVerifyToken && (
          <div key={emailVerifyToken} className="recovery-fields">
            <small className="auth-success" role="status">
              가입 이메일로 인증 코드를 보냈습니다. 10분 안에 입력해 주세요.
            </small>
            <div className="signup-field">
              <label htmlFor="recover-code">인증 코드 5자리</label>
              <div className="signup-row">
                <input
                  id="recover-code"
                  name="auth_code"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  inputMode="numeric"
                  pattern="[0-9]{5}"
                  maxLength={5}
                  disabled={busy}
                />
                <button type="button" disabled={busy} onClick={() => run(send)}>
                  다시 받기
                </button>
              </div>
            </div>
            <label>
              새 비밀번호
              <input
                type="password"
                name="new_user_pw"
                autoComplete="new-password"
                placeholder="8~128자"
                required
                minLength={8}
                maxLength={128}
                disabled={busy}
              />
            </label>
            <label>
              새 비밀번호 확인
              <input
                type="password"
                name="confirmation"
                autoComplete="new-password"
                required
                maxLength={128}
                disabled={busy}
              />
            </label>
          </div>
        )}
        {error && <small role="alert">{error}</small>}
        <button className="primary" disabled={busy}>
          {busy
            ? "처리 중…"
            : step === 1
            ? "이메일 확인 및 코드 받기"
            : steps[step]}
        </button>
      </form>
      <div className="auth-switch">
        <button type="button" disabled={busy} onClick={() => showLogin()}>
          로그인으로 돌아가기
        </button>
      </div>
    </section>
  );
}
