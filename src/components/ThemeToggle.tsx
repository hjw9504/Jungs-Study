import { useLayoutEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";

const key = "jungs.study.theme";
const media = window.matchMedia?.("(prefers-color-scheme: dark)");

function readTheme() {
  try {
    const saved = localStorage.getItem(key);
    if (saved && ["dark", "light", "sepia"].includes(saved)) return saved;
  } catch {}
  return media?.matches ? "dark" : "light";
}

export function useTheme() {
  const [theme, setTheme] = useState(readTheme);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useLayoutEffect(() => {
    const sync = (event: StorageEvent | MediaQueryListEvent) => {
      if (!("key" in event) || !event.key || event.key === key)
        setTheme(readTheme());
    };
    window.addEventListener("storage", sync);
    media?.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      media?.removeEventListener?.("change", sync);
    };
  }, []);
  function chooseTheme(next: string) {
    setTheme(next);
    try { localStorage.setItem(key, next); } catch {}
  }
  return {theme, chooseTheme};
}

export default function ThemeToggle({theme, chooseTheme}: ReturnType<typeof useTheme>) {
  const dark = theme === "dark";
  return (
    <button type="button" className="theme-toggle" aria-label="다크 모드"
      aria-pressed={dark} title={dark ? "라이트 모드로 전환" : "다크 모드로 전환"}
      onClick={() => chooseTheme(dark ? "light" : "dark")}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function initializeGuide(event: React.SyntheticEvent<HTMLIFrameElement>, size: number) {
  const guide = event.currentTarget.contentDocument;
  const toggle = guide?.querySelector<HTMLInputElement>("#theme-toggle");
  if (!guide || !toggle) return;
  const style = guide.createElement("link");
  style.rel = "stylesheet";
  style.href = process.env.PUBLIC_URL + "/guide-reading.css";
  guide.head.appendChild(style);
  guide.documentElement.style.setProperty("--reading", size / 16 + "rem");
  const theme = readTheme();
  toggle.checked = theme !== "dark";
  guide.documentElement.dataset.theme = theme;
  toggle.onchange = () => {
    guide.documentElement.dataset.theme = toggle.checked ? "light" : "dark";
    try { localStorage.setItem(key, toggle.checked ? "light" : "dark"); } catch {}
  };
}
