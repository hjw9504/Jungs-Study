import {useEffect, useState} from "react";
import type {Auth} from "../auth/auth";
import {initializeGuide} from "../../components/ThemeToggle";
import {readingSize} from "./Reader";
import {loadGuide} from "./studyPages";

export function Guide({auth}: {auth: Auth}) {
  const [html, setHtml] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadGuide(auth.authFetch).then(value => {
      if (active) setHtml(value);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [auth.authFetch]);
  if (failed) return <p role="alert">원문을 불러올 수 없습니다. <a href="/interview">백과로 돌아가기</a></p>;
  if (!html) return <p role="status">원문을 불러오는 중…</p>;
  return <iframe title="기술면접 백과 원문" className="guide" srcDoc={html}
    onLoad={event => initializeGuide(event, readingSize())} />;
}
