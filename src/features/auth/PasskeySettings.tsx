import {platformAuthenticatorIsAvailable} from "@simplewebauthn/browser";
import React, {useEffect, useState} from "react";
import {FingerPrintIcon} from "@heroicons/react/24/outline";
import {studyUrl} from "./auth";
import type {AuthFetch} from "./auth";
import {deletePasskey, listPasskeys, Passkey, PasskeyOriginError, registerPasskey, supportsPasskeys} from "./passkeys";

export default function PasskeySettings({send}: {send: AuthFetch}) {
  const [keys, setKeys] = useState<Passkey[]>();
  const [pending, setPending] = useState<"load" | "register" | "device" | Passkey | null>(null);
  const busy = pending !== null;
  const [error, setError] = useState<Error | null>(null);
  const [message, setMessage] = useState("");

  const [deviceAvailable, setDeviceAvailable] = useState(false);
  useEffect(() => {
    if (!supportsPasskeys()) return;
    let active = true;
    async function checkDevice() {
      try {
        const available = await platformAuthenticatorIsAvailable();
        if (active) setDeviceAvailable(available);
      } catch {
        // Older browsers can still offer their standard passkey picker.
      }
    }
    checkDevice();
    return () => { active = false; };
  }, []);

  async function manage(operation: "load" | "register" | "device" | Passkey) {
    setPending(operation);
    setError(null);
    setMessage("");
    try {
      if (operation === "register" || operation === "device") {
        await registerPasskey(send, operation === "device");
        setMessage("패스키를 등록했습니다.");
        setKeys(undefined);
        return;
      } else if (operation !== "load") {
        await deletePasskey(send, operation);
        setKeys(keys?.filter(key => key.id !== operation.id));
        setMessage("계정에서 패스키를 삭제했습니다.");
        return;
      }
      setKeys(await listPasskeys(send));
    } catch (err) {
      setError(err instanceof Error ? err : Error("패스키 요청에 실패했습니다."));
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="passkeys" aria-label="패스키">
      <strong><FingerPrintIcon aria-hidden="true" />패스키</strong>
      <p>{deviceAvailable
        ? "이 기기의 얼굴 인식, 지문 또는 화면 잠금으로 로그인하세요. iPhone에서는 Face ID를 사용할 수 있습니다."
        : "Face ID를 사용하려면 iPhone에서 이 페이지를 열고 패스키를 등록하세요."}</p>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error.message}</p>}
      {error instanceof PasskeyOriginError && (
        <a className="key-action" href={new URL("/account", studyUrl).href}>운영 사이트에서 내 정보 열기</a>
      )}
      {!supportsPasskeys() ? <p>패스키 등록은 지원 브라우저의 HTTPS 환경에서 가능합니다.</p> :
        <div className="key-options">
          <button className="key-action" disabled={busy} onClick={() => manage(deviceAvailable ? "device" : "register")}>
            {pending === "register" || pending === "device" ? "등록 중…" : deviceAvailable ? "이 기기에 패스키 등록" : "패스키 등록"}
          </button>
          {deviceAvailable && <button disabled={busy} onClick={() => manage("register")}>
            다른 기기 또는 보안 키로 등록
          </button>}
        </div>}
      <button className="key-manage" disabled={busy} aria-expanded={!!keys} aria-controls="passkey-list"
        onClick={() => {
          if (!keys) return manage("load");
          setKeys(undefined);
          setError(null);
          setMessage("");
        }}>
        {pending === "load" ? "목록 불러오는 중…" : keys ? "패스키 목록 접기" : "패스키 관리"}
      </button>
      <ul id="passkey-list" hidden={!keys}>
        {keys?.length === 0 && <li>등록한 패스키가 없습니다.</li>}
        {keys?.map(key => (
          <li key={key.id}>
            <span>패스키 #{key.id}
              {key.registerTime && <small>등록일 {key.registerTime.slice(0, 10)}</small>}
            </span>
            <button disabled={busy} aria-label={"패스키 #" + key.id + " 삭제"} onClick={() => {
              if (window.confirm("패스키 #" + key.id + ", 계정에서 삭제할까요? 삭제하면 이 패스키로 로그인할 수 없습니다.")) manage(key);
            }}>{pending === key ? "삭제 중…" : "삭제"}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
