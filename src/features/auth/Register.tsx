import {useState} from "react";
import {checkUserId, register, sendSignupCode, verifySignupCode} from "./auth";
import {registrationTerms} from "./terms";
import "./register.css";

import type {Auth} from "./auth";
import React from "react";

function Agreements({next, provider}: {next: () => void; provider?: string}) {
  const terms = registrationTerms(provider);
  const [agreed, setAgreed] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const all = agreed.length === terms.length;
  return (
    <form
      className="agreements"
      onSubmit={(e) => {
        e.preventDefault();
        if (all) next();
      }}
    >
      <label className="agree-all">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) =>
            setAgreed(e.target.checked ? terms.map((t) => t.key) : [])
          }
        />
        모두 동의합니다
      </label>
      {terms.map(({key, title, content}) => (
        <div key={key}>
          <div className="line">
            <label>
              <input
                type="checkbox"
                required
                checked={agreed.includes(key)}
                onChange={(e) =>
                  setAgreed(
                    e.target.checked
                      ? [...agreed, key]
                      : agreed.filter((k) => k !== key)
                  )
                }
              />
              {title}
            </label>
            <button
              type="button"
              aria-label={title + " 내용"}
              aria-expanded={expanded === key}
              aria-controls={key}
              onClick={() => setExpanded(expanded === key ? null : key)}
            >
              {expanded === key ? "닫기" : "보기"}
            </button>
          </div>
          <p id={key} hidden={expanded !== key} tabIndex={0}>
            {content}
          </p>
        </div>
      ))}
      <button className="primary" disabled={!all}>
        동의하고 계속하기
      </button>
    </form>
  );
}

function AccountForm({complete}: {complete: (id: string) => void}) {
  const [id, setId] = useState("");
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<{action: string; message: string} | null>(
    null
  );
  const match = password && password === confirmation;

  async function run(action: string, task: () => Promise<void>) {
    if (busy) return;
    setBusy(action);
    setError(null);
    try {
      await task();
    } catch (err) {
      const message =
        err instanceof TypeError || err instanceof SyntaxError
          ? "서버 응답을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요."
          : err instanceof Error
          ? err.message
          : String(err);
      setError({action, message});
    } finally {
      setBusy("");
    }
  }

  function feedback(action: string) {
    return (
      error?.action === action && <small role="alert">{error.message}</small>
    );
  }

  function check() {
    run("id", async () => {
      await checkUserId(id.trim());
      setId(id.trim());
      setChecked(true);
    });
  }

  function send() {
    run("send", async () => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        throw Error("올바른 이메일 주소를 입력해 주세요.");
      const nextToken = await sendSignupCode(email.trim());
      setToken(nextToken);
      setCode("");
    });
  }

  function verify() {
    run("verify", async () => {
      await verifySignupCode(email.trim(), token, code.trim());
      setVerified(true);
      setToken("");
      setCode("");
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run("submit", async () => {
      if (!id.trim() || !password || !name.trim() || !email.trim())
        throw Error("모든 정보를 입력해 주세요.");
      if (!checked) throw Error("아이디 중복 확인을 진행해 주세요.");
      if (!match) throw Error("비밀번호를 다시 확인해 주세요.");
      if (!verified) throw Error("이메일 인증을 완료해 주세요.");
      await register({
        user_id: id,
        user_pw: password,
        name: name.trim(),
        email: email.trim(),
      });
      complete(id);
    });
  }

  return (
    <form onSubmit={submit} onChange={() => setError(null)}>
      <div className="signup-field">
        <label htmlFor="new-id">아이디</label>
        <div className="signup-row">
          <input
            id="new-id"
            name="user_id"
            autoComplete="username"
            required
            autoFocus
            value={id}
            disabled={!!busy || checked}
            onChange={(e) => setId(e.target.value)}
          />
          <button
            type="button"
            disabled={!!busy || !id.trim()}
            onClick={checked ? () => setChecked(false) : check}
          >
            {busy === "id" ? "확인 중…" : checked ? "변경" : "중복 확인"}
          </button>
        </div>
        {checked && (
          <small role="status" className="auth-success">
            사용 가능한 아이디입니다.
          </small>
        )}
        {feedback("id")}
      </div>
      <label>
        비밀번호
        <input
          required
          type="password"
          name="user_pw"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <label>
        비밀번호 확인
        <input
          required
          type="password"
          name="confirmation"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          aria-invalid={!!confirmation && !match}
        />
        {confirmation &&
          (match ? (
            <small role="status" className="auth-success">
              비밀번호가 일치합니다.
            </small>
          ) : (
            <small role="alert">비밀번호가 일치하지 않습니다.</small>
          ))}
      </label>
      <label>
        이름
        <input
          required
          name="name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="signup-field">
        <label htmlFor="new-email">이메일</label>
        <div className="signup-row">
          <input
            required
            type="email"
            id="new-email"
            name="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            disabled={!!busy || verified}
            onChange={(e) => {
              setEmail(e.target.value);
              setToken("");
              setCode("");
              setVerified(false);
            }}
          />
          <button
            type="button"
            disabled={!!busy || !email.trim()}
            onClick={verified ? () => setVerified(false) : send}
          >
            {busy === "send"
              ? "발송 중…"
              : verified
              ? "변경"
              : token
              ? "재발송"
              : "인증 요청"}
          </button>
        </div>
        {token && (
          <small role="status">이메일로 보낸 인증 코드를 입력해 주세요.</small>
        )}
        {verified && (
          <small role="status" className="auth-success">
            이메일 인증을 완료했습니다.
          </small>
        )}
        {feedback("send")}
      </div>
      {token && (
        <div className="signup-field">
          <label htmlFor="new-code">인증 코드</label>
          <div className="signup-row">
            <input
              id="new-code"
              name="code"
              autoComplete="one-time-code"
              maxLength={10}
              value={code}
              disabled={!!busy}
              onChange={(e) => setCode(e.target.value)}
            />
            <button
              type="button"
              disabled={!!busy || !code.trim()}
              onClick={verify}
            >
              {busy === "verify" ? "확인 중…" : "인증 확인"}
            </button>
          </div>
          {feedback("verify")}
        </div>
      )}
      {feedback("submit")}
      <button className="primary" disabled={!!busy}>
        {busy === "submit" ? "가입 중…" : "회원가입"}
      </button>
    </form>
  );
}

function SocialProfile({
  signup,
  busy,
  setBusy,
}: {
  signup: NonNullable<Auth["socialSignup"]>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") ?? "").trim();
    const email = String(fields.get("email") ?? "").trim();
    if (!name) return setError("이름을 입력해 주세요.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return setError("올바른 이메일 주소를 입력해 주세요.");
    setBusy(true);
    setError("");
    try {
      await signup.submit(name, email);
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof SyntaxError
          ? "서버 응답을 확인할 수 없습니다. 다시 시도해 주세요."
          : err instanceof Error
          ? err.message
          : String(err)
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label>
        이름
        <input
          required
          name="name"
          autoComplete="name"
          disabled={busy}
          autoFocus
        />
      </label>
      <label>
        이메일
        <input
          required
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          disabled={busy}
        />
      </label>
      {error && <small role="alert">{error}</small>}
      <button className="primary" disabled={busy}>
        {busy ? "가입 중…" : signup.provider + "로 가입하고 로그인"}
      </button>
    </form>
  );
}

export default function Register({
  showLogin,
  socialSignup,
}: {
  showLogin: (id?: string) => void;
  socialSignup: Auth["socialSignup"];
}) {
  const [busy, setBusy] = useState(false);
  const provider = socialSignup?.provider;
  const [accepted, setAccepted] = useState(false);
  return (
    <section className="signup" aria-label="회원가입">
      <h1>
        <img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />
        Jungs Tech
      </h1>
      <div className="signup-steps">
        <span aria-current={!accepted ? "step" : undefined}>01 약관 동의</span>
        <span aria-current={accepted ? "step" : undefined}>02 회원 정보</span>
      </div>
      <h2>
        {provider
          ? provider + " 계정으로 회원가입"
          : accepted
          ? "회원 정보 입력"
          : "회원가입"}
      </h2>
      <p>
        {!accepted
          ? "가입에 필요한 약관을 확인해 주세요."
          : provider
          ? "이름과 이메일을 입력하면 가입 후 바로 로그인됩니다."
          : "아이디 중복 확인과 이메일 인증을 진행해 주세요."}
      </p>
      {!accepted ? (
        <Agreements provider={provider} next={() => setAccepted(true)} />
      ) : socialSignup ? (
        <SocialProfile signup={socialSignup} busy={busy} setBusy={setBusy} />
      ) : (
        <AccountForm complete={showLogin} />
      )}
      <div className="auth-switch">
        이미 계정이 있으신가요?
        <button
          type="button"
          disabled={busy}
          onClick={socialSignup ? socialSignup.cancel : () => showLogin()}
        >
          {socialSignup ? "로그인으로 돌아가기" : "로그인"}
        </button>
      </div>
    </section>
  );
}
