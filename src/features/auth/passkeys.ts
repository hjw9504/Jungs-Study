import {browserSupportsWebAuthn, startAuthentication, startRegistration} from "@simplewebauthn/browser";
import type {PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON} from "@simplewebauthn/browser";
import type {AuthFetch, LoginResult} from "./auth";
import {apiFetch} from "./apiFetch";

export type Passkey = {id: string | number; name: string; register_time?: string};
export const supportsPasskeys = () => window.isSecureContext && browserSupportsWebAuthn();
const unavailable = "패스키 서비스를 아직 사용할 수 없습니다. 다른 로그인 방법을 이용해 주세요.";
const registrationErrors: Record<number, string> = {
  401: "등록 요청이 만료되었습니다. 패스키 등록을 다시 시작해 주세요.",
  402: "패스키 검증에 실패했습니다. 다시 등록해 주세요.",
  403: "이미 등록된 패스키입니다.",
};
const failed = "패스키 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.";

async function request<T>(send: AuthFetch, path: string, method: string, body?: object): Promise<T> {
  const response = await send("/api/passkey" + path, {
    method,
    ...(body && {headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}),
  }).catch(() => { throw Error(failed); });
  const serviceError = method === "DELETE" || !path
    ? "패스키 관리 서비스를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요."
    : unavailable;
  if ([404, 405, 501].includes(response.status)) throw Error(serviceError);

  if (method === "DELETE" && response.status === 204) return undefined as T;
  const json = await response.json().catch(() => { throw Error(serviceError); });
  if (path.startsWith("/register/") && registrationErrors[json?.error_code])
    throw Error(registrationErrors[json.error_code]);
  if (!response.ok || json?.error_code !== 0 || json.result_data === false) throw Error(failed);
  return json.result_data;
}

async function promptDevice<T>(prompt: () => Promise<T>) {
  try {
    return await prompt();
  } catch (error) {
    const name = (error as Error)?.name;
    if (name === "NotAllowedError" || name === "AbortError")
      throw Error("패스키 인증이 취소되었거나 시간이 초과되었습니다.");
    if (name === "InvalidStateError") throw Error("이미 등록된 패스키입니다.");
    throw Error("이 기기에서 패스키를 사용할 수 없습니다. 브라우저와 기기 설정을 확인해 주세요.");
  }
}

export async function authenticatePasskey() {
  type Options = PublicKeyCredentialRequestOptionsJSON;
  const result = await request<Options | {publicKey: Options}>(apiFetch, "/login/options", "GET");
  if (!result) throw Error(failed);
  const optionsJSON = "publicKey" in result ? result.publicKey : result;
  if (!optionsJSON?.challenge) throw Error(failed);
  if (optionsJSON.rpId === "jungs-auth.dev" && window.location.origin !== "https://jungs-auth.dev")
    throw new PasskeyOriginError("운영 패스키로 로그인하려면 jungs-auth.dev에서 진행해 주세요.");
  const credential = await promptDevice(() => startAuthentication({
    optionsJSON: {
      ...optionsJSON,
      hints: ["client-device", "hybrid", "security-key"],
      userVerification: optionsJSON.userVerification === "required" ? "required" : "preferred",
    },
  }));
  return request<LoginResult>(apiFetch, "/login/verify", "POST", credential);
}

export class PasskeyOriginError extends Error {}

export async function registerPasskey(send: AuthFetch, deviceOnly: boolean) {
  const optionsJSON = await request<PublicKeyCredentialCreationOptionsJSON>(send, "/register/options", "GET");
  if (!optionsJSON?.challenge) throw Error(failed);
  if (optionsJSON.rp?.id === "jungs-auth.dev" && window.location.origin !== "https://jungs-auth.dev")
    throw new PasskeyOriginError("운영 패스키는 jungs-auth.dev에서 등록할 수 있습니다.");
  // Username-less sign-in needs a credential the device can discover by RP ID.
  const credential = await promptDevice(() => startRegistration({
    optionsJSON: deviceOnly ? {
      ...optionsJSON,
      hints: ["client-device"],
      authenticatorSelection: {
        ...optionsJSON.authenticatorSelection,
        authenticatorAttachment: "platform",
        residentKey: "required",
        requireResidentKey: true,
        userVerification: "required",
      },
    } : optionsJSON,
  }));
  const result = await request<string>(send, "/register/verify", "POST", credential);
  if (result !== "success") throw Error(failed);
}

export async function listPasskeys(send: AuthFetch) {
  const keys = await request<Passkey[]>(send, "", "GET");
  if (!Array.isArray(keys) || !keys.every(key =>
    (typeof key?.id === "string" ? /^[\w-]+$/.test(key.id) : Number.isSafeInteger(key?.id)) &&
    typeof key.name === "string" && key.name.trim() &&
    (key.register_time == null || typeof key.register_time === "string")
  )) throw Error(failed);
  return keys;
}

export function deletePasskey(send: AuthFetch, key: Passkey) {
  return request(send, "/" + encodeURIComponent(key.id), "DELETE");
}
