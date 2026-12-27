import {useEffect, useState} from "react";
import {ArrowLeftIcon, ArrowsPointingInIcon, ArrowsPointingOutIcon} from "@heroicons/react/24/outline";

const sizeKey = "jungs.study.readingSize";
const colors = {light: "라이트", sepia: "세피아", dark: "다크"};

export function readingSize() {
  try {
    const size = Number(localStorage.getItem(sizeKey));
    if (Number.isInteger(size) && size >= 16 && size <= 22) return size;
  } catch {}
  return 18;
}

export default function Reader({list, bookmark, theme, chooseTheme, children}: {
  list: () => void; bookmark: React.ReactNode; children: React.ReactNode;
  theme: string; chooseTheme: (value: string) => void;
}) {
  const [size, setSize] = useState(readingSize);
  const [focused, setFocused] = useState(false);
  const [settings, setSettings] = useState(false);

  function resize(next: number) {
    setSize(next);
    try { localStorage.setItem(sizeKey, String(next)); } catch {}
  }

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (settings) setSettings(false);
      else setFocused(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [settings]);

  const FocusIcon = focused ? ArrowsPointingInIcon : ArrowsPointingOutIcon;
  return (
    <article className={focused ? "reader focused" : "reader"}
      style={{"--reading": size / 16 + "rem"} as React.CSSProperties}>
      <div className="reading-tools">
        <div className="line">
          <button onClick={list}><ArrowLeftIcon />목록으로</button>
          <button onClick={() => setSettings(!settings)} aria-label="읽기 설정"
            aria-expanded={settings} aria-controls="reading-settings">가<span>가</span></button>
          <button onClick={() => setFocused(!focused)} aria-pressed={focused}>
            <FocusIcon />{focused ? "집중 해제" : "집중 모드"}
          </button>
          {bookmark}
        </div>
        <div id="reading-settings" hidden={!settings}>
          <div role="group" aria-label="글자 크기">
            <button aria-label="글자 작게" disabled={size <= 16} onClick={() => resize(size - 1)}>−</button>
            <output>{size}px</output>
            <button aria-label="글자 크게" disabled={size >= 22} onClick={() => resize(size + 1)}>+</button>
          </div>
          <div role="group" aria-label="화면 색상">
            {Object.entries(colors).map(([value, label]) => (
              <button key={value} onClick={() => chooseTheme(value)}
                aria-pressed={theme === value}>{label}</button>
            ))}
          </div>
        </div>
      </div>
      {children}
    </article>
  );
}
