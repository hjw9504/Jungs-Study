import { useEffect, useState } from "react";

export async function requestMemo(authFetch, method, id, fields) {
  const headers = {};
  if (fields) headers["Content-Type"] = "application/json";
  const path = id == null ? "" : "/" + encodeURIComponent(id);
  const response = await authFetch("/api/memo" + path, {
    method, headers, cache: "no-store", body: JSON.stringify(fields),
  }).catch(() => { throw Error("메모 서버에 연결할 수 없습니다."); });
  if (response.status === 404) throw Error("메모를 찾을 수 없습니다.");
  if (response.status === 401 || response.status === 403)
    throw Error("로그인이 만료되었습니다. 다시 로그인해 주세요.");
  const json = response.ok ? await response.json().catch(() => null) : null;
  if (json?.error_code !== 0)
    throw Error("메모 요청에 실패했습니다. 다시 시도해 주세요.");
  return json.result_data;
}

function validateMemo(row) {
  if (!Number.isSafeInteger(row?.id) || row.id < 1 || typeof row.title !== "string" || typeof row.body !== "string")
    throw Error("메모 응답을 확인할 수 없습니다.");
}

export function toNote(row, folders, links) {
  validateMemo(row);
  const id = "memo:" + row.id;
  return {
    id, memoId: row.id, kind: "notes", title: row.title, text: row.body,
    part: folders.find(p => p.name === row.category)?.id || "",
    date: row.register_time ?? row.registerTime,
    ...links?.[id],
  };
}

export function useMemoList(authFetch, active, memoId) {
  const [list, setList] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const hasList = list !== null;

  useEffect(() => {
    if (!active) setList(null);
  }, [active]);

  useEffect(() => {
    let live = true;
    setError("");
    setDetail(null);
    if (!active || (memoId == null && hasList)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    requestMemo(authFetch, "GET", memoId).then(result => {
      if (!live) return;
      if (memoId != null) {
        validateMemo(result);
        if (result.id !== memoId) throw Error("요청한 메모와 응답이 일치하지 않습니다.");
        setDetail(result);
        setList(rows => rows?.map(row => row.id === memoId ? result : row) ?? null);
      } else {
        if (!Array.isArray(result)) throw Error("메모 목록을 확인할 수 없습니다.");
        result.forEach(validateMemo);
        setList(result);
      }
    }).catch(err => {
      if (live) setError(err.message);
    }).finally(() => {
      if (live) setLoading(false);
    });
    return () => { live = false; };
  }, [authFetch, active, memoId, hasList, revision]);

  function changed(id, row) {
    setDetail(row ?? null);
    setList(previous => {
      if (!previous) return null;
      if (!row) return previous.filter(item => item.id !== id);
      if (id == null) return [row, ...previous];
      return previous.map(item => item.id === id ? row : item);
    });
  }
  return {
    rows: list ?? [], detail: detail?.id === memoId ? detail : null,
    error, loading, reload: () => setRevision(n => n + 1), changed,
  };
}
