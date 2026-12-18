import { useEffect, useState } from "react";

export async function requestMemo(token, method, id, fields) {
  const headers = { Authorization: "Bearer " + token };
  if (fields) headers["Content-Type"] = "application/json";
  const path = id == null ? "" : "/" + encodeURIComponent(id);
  const response = await fetch("/api/memo" + path, {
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
  if (row?.id == null || typeof row.title !== "string" || typeof row.body !== "string")
    throw Error("메모 응답을 확인할 수 없습니다.");
}

export function toNote(row, folders, links) {
  validateMemo(row);
  const id = "memo:" + row.id;
  return {
    id, memoId: row.id, kind: "notes", title: row.title, text: row.body,
    part: folders.find(p => p.name === row.category)?.id || "",
    date: row.register_time?.replace(" ", "T"),
    ...links?.[id],
  };
}

export function useMemoList(token, active) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!active) return;
    let live = true;
    setLoading(true);
    setError("");
    requestMemo(token, "GET").then(list => {
      if (!live) return;
      if (!Array.isArray(list)) throw Error("메모 목록을 확인할 수 없습니다.");
      list.forEach(validateMemo);
      setRows(list);
    }).catch(err => {
      if (live) setError(err.message);
    }).finally(() => {
      if (live) setLoading(false);
    });
    return () => { live = false; };
  }, [token, active, revision]);
  function reload() {
    setRevision(n => n + 1);
  }
  function changed(id, row) {
    setRows(previous => {
      if (!row) return previous.filter(item => item.id !== id);
      if (id == null) return [row, ...previous];
      return previous.map(item => item.id === id ? row : item);
    });
    reload();
  }
  function refreshRow(row) {
    setRows(previous => previous.map(item => item.id === row.id ? row : item));
  }
  return { rows, error, loading, reload, changed, refreshRow };
}
