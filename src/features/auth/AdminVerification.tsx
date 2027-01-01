import React, {useRef, useState} from "react";
import {ArrowLeftIcon, EnvelopeIcon, ShieldCheckIcon} from "@heroicons/react/24/outline";

type Props = {resend?: () => Promise<void>; verify: (code: string) => Promise<void>; cancel: () => void};

export default function AdminVerification({resend, verify, cancel}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [active, setActive] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const busy = verifying || resending;
  const [error, setError] = useState("");

  function update(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 5);
    setCode(digits);
    setActive(Math.min(digits.length, 4));
    setError("");
  }

  async function sendAgain() {
    if (!resend || busy || resent) return;
    setResending(true);
    setError("");
    try {
      await resend();
      update("");
      setResent(true);
      input.current?.focus();
    } catch {
      setError("인증 코드를 다시 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setResending(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || code.length !== 5) return;
    setVerifying(true);
    setError("");
    try {
      await verify(code);
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError || err instanceof SyntaxError)
        ? err.message : "인증 서버에 연결할 수 없습니다. 다시 시도해 주세요.");
      setVerifying(false);
      input.current?.focus();
      input.current?.select();
    }
  }

  return (
    <section aria-labelledby="admin-title">
      <div className="admin-brand"><img src={process.env.PUBLIC_URL + "/favicon.svg"} alt="" />Jungs Tech</div>
      <div className="admin-envelope"><EnvelopeIcon aria-hidden="true" /></div>
      <h1 id="admin-title">관리자 2차 인증</h1>
      <p id="admin-instructions">계정에 등록된 이메일로 보낸 <strong>숫자 5자리</strong>를<br />10분 안에 입력해 주세요.</p>
      <form onSubmit={submit}>
        <div className="admin-digits">
          {/* One native field keeps autofill, paste and keyboard editing intact. */}
          <input ref={input} autoFocus required name="code" type="text" inputMode="numeric"
            autoComplete="one-time-code" pattern="[0-9]{5}" maxLength={5} readOnly={busy}
            aria-label="인증 코드" aria-describedby="admin-instructions" aria-invalid={!!error}
            value={code} onChange={event => update(event.currentTarget.value)}
            onClick={event => {
              const field = event.currentTarget;
              const rect = field.getBoundingClientRect();
              const index = Math.min(code.length, Math.max(0, Math.floor(5 * (event.clientX - rect.left) / rect.width)));
              field.setSelectionRange(index, Math.min(index + 1, code.length));
            }}
            onSelect={event => setActive(Math.min(event.currentTarget.selectionStart ?? code.length, 4))}
            onPaste={event => {
              event.preventDefault();
              if (!busy) update(event.clipboardData.getData("text"));
            }} />
          {Array.from({length: 5}, (_, index) => (
            <span key={index} aria-hidden="true" className={index === active ? "current" : ""}>
              {code[index]}
            </span>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || code.length !== 5}>
          <ShieldCheckIcon aria-hidden="true" />{verifying ? "확인 중…" : "인증하고 로그인"}
        </button>
        {resend && <button type="button" className="admin-resend" disabled={busy} onClick={sendAgain}>
          {resending ? "메일 발송 중…" : "인증 코드 다시 받기 (1회)"}
        </button>}
        {resent && <p role="status">인증 코드를 다시 보냈습니다. 새 코드를 입력해 주세요.</p>}
        <button type="button" disabled={busy} onClick={cancel}>
          <ArrowLeftIcon aria-hidden="true" />로그인으로 돌아가기
        </button>
      </form>
    </section>
  );
}
