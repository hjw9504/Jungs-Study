import type {AuthFetch} from "../auth/auth";
import type {SavedEntry, CareerEntry, ListRecords} from "./types";
import { useEffect, useState } from "react";

function opening(row: {id: number; title: string; status?: string; link?: string; memo?: string; end_date?: string}) {
  if (!Number.isInteger(row?.id) || typeof row.title !== "string")
    throw Error("채용 공고 응답을 확인할 수 없습니다.");
  return {
    id: String(row.id),
    remote: true,
    title: row.title,
    stage: row.status || "미분류",
    url: row.link || "",
    text: row.memo || "",
    deadline: row.end_date || "",
  };
}

export function requestCareer(authFetch: AuthFetch, method: "GET"): Promise<SavedEntry[]>;
export function requestCareer(authFetch: AuthFetch, method: "GET", id: string): Promise<SavedEntry>;
export function requestCareer(authFetch: AuthFetch, method: "DELETE", id: string): Promise<undefined>;
export function requestCareer(authFetch: AuthFetch, method: "PUT" | "POST", id: string | undefined, draft: CareerEntry): Promise<SavedEntry | null>;
export async function requestCareer(authFetch: AuthFetch, method: string, id?: string, draft?: CareerEntry): Promise<SavedEntry | SavedEntry[] | null | undefined> {
  const headers: Record<string, string> = {};
  const options: RequestInit = { method, headers, cache: "no-store" };
  if (draft) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify({
      title: draft.title?.trim() ?? "",
      status: draft.stage,
      link: draft.url || "",
      memo: draft.text || "",
      end_date: draft.deadline || "",
    });
  }
  const path = id == null ? "" : "/" + encodeURIComponent(id);
  const response = await authFetch("/api/my-career" + path, options).catch(() => {
    throw Error("채용 공고 서버에 연결할 수 없습니다.");
  });
  const json = await response.json().catch((): null => null);
  if (response.status === 404) throw Error("채용 공고를 찾을 수 없습니다.");
  if (
    [401, 403].includes(response.status) ||
    [103, 201].includes(json?.error_code)
  )
    throw Error("로그인 상태를 확인해 주세요.");
  if (!response.ok || json?.error_code !== 0)
    throw Error("채용 공고 요청에 실패했습니다. 다시 시도해 주세요.");
  if (method === "DELETE") return;
  if (method === "GET" && id == null) {
    if (!Array.isArray(json.result_data))
      throw Error("공고 목록을 확인할 수 없습니다.");
    return json.result_data.map(opening);
  }
  return opening(json.result_data);
}

export function useRecords(authFetch: AuthFetch, request: ListRecords, enabled = true) {
  const [rows, setRows] = useState<SavedEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError("");
    request(authFetch, "GET")
      .then((list) => {
        if (active) setRows(list);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authFetch, revision, request, enabled]);

  function changed(id: string | undefined, row?: SavedEntry) {
    setRows((previous) => {
      if (!row) return previous.filter((x) => x.id !== id);
      if (!id) return [row, ...previous.filter((x) => x.id !== row.id)];
      return previous.map((x) => (x.id === id ? row : x));
    });
    setRevision((n) => n + 1);
  }
  return {
    rows,
    loading,
    error,
    changed,
    reload: () => setRevision((n) => n + 1),
  };
}
