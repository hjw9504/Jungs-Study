import type {AuthFetch} from "../auth/auth";
import type {SavedEntry, CareerEntry} from "./types";
export const profileStages: Record<string, string> = { ACTIVE: "활성", INACTIVE: "비활성" };

function profile(row: {id: string | number; title: string; status: string; type?: string; body?: string}, detail = false) {
  if (
    row?.id == null || typeof row.title !== "string" ||
    !Object.hasOwn(profileStages, row.status) ||
    (row.type != null && row.type !== "RESUME") ||
    (detail && typeof row.body !== "string")
  ) throw Error("이력서 응답을 확인할 수 없습니다.");
  return {
    id: String(row.id),
    remote: true,
    title: row.title,
    stage: profileStages[row.status],
    text: row.body ?? "",
  };
}

export function requestProfile(authFetch: AuthFetch, method: "GET"): Promise<SavedEntry[]>;
export function requestProfile(authFetch: AuthFetch, method: "GET", id: string): Promise<SavedEntry>;
export function requestProfile(authFetch: AuthFetch, method: "DELETE", id: string): Promise<undefined>;
export function requestProfile(authFetch: AuthFetch, method: "PUT" | "POST", id: string | undefined, draft: CareerEntry): Promise<SavedEntry | null>;
export async function requestProfile(authFetch: AuthFetch, method: string, id?: string, draft?: CareerEntry): Promise<SavedEntry | SavedEntry[] | null | undefined> {
  const headers: Record<string, string> = {};
  const options: RequestInit = { method, headers, cache: "no-store" };
  let fields;
  if (draft) {
    headers["Content-Type"] = "application/json";
    fields = {
      title: draft.title?.trim() ?? "",
      status: draft.stage === profileStages.INACTIVE ? "INACTIVE" : "ACTIVE",
      type: "RESUME",
      body: draft.text || "",
    };
    options.body = JSON.stringify(fields);
  }
  const path = id == null ? "" : "/" + encodeURIComponent(id);
  const response = await authFetch("/api/my-profile" + path, options).catch(() => {
    throw Error("이력서 서버에 연결할 수 없습니다.");
  });
  const json = await response.json().catch((): null => null);
  if (response.status === 404) throw Error("이력서를 찾을 수 없습니다.");
  if ([401, 403].includes(response.status) || [103, 201].includes(json?.error_code))
    throw Error("로그인 상태를 확인해 주세요.");
  if (!response.ok || (json?.error_code != null && json.error_code !== 0))
    throw Error("이력서 요청에 실패했습니다. 다시 시도해 주세요.");
  if (method === "DELETE") return;

  const data = json && Object.hasOwn(json, "result_data") ? json.result_data : json;
  if (method === "GET") {
    if (id != null) {
      const entry = profile(data, true);
      if (entry.id !== id) throw Error("요청한 이력서와 응답이 다릅니다.");
      return entry;
    }
    if (!Array.isArray(data)) throw Error("이력서 목록을 확인할 수 없습니다.");
    return data.filter(row => row?.type == null || row.type === "RESUME")
      .map(row => profile(row));
  }
  // Some write responses return just the ID or an empty body.
  const savedId = id ?? data?.id ?? (Number.isInteger(data) ? data : null)
    ?? response.headers?.get("Location")?.match(/my-profile\/([^/?#]+)/)?.[1];
  return savedId == null || !fields ? null : profile({ ...fields, id: savedId });
}
