import {useEffect, useState} from "react";
import {loadCatalog} from "./studyPages";

export default function CatalogLoader({onReady}: {onReady: () => void}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (failed) return;
    let active = true;
    loadCatalog().then(() => {
      if (active) onReady();
    }, () => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [failed, onReady]);
  if (!failed) return <main className="signin" role="status">공개 학습 목록을 불러오는 중…</main>;
  return <main className="signin" role="alert">
    공개 학습 목록을 불러오지 못했습니다.
    <button className="primary" onClick={() => setFailed(false)}>다시 시도</button>
  </main>;
}
