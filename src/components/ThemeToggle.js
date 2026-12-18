import { useLayoutEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";

const key = "jungs.study.theme";
const media = window.matchMedia?.("(prefers-color-scheme: dark)");

function readTheme() {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return media?.matches ? "dark" : "light";
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);
  const dark = theme === "dark";
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useLayoutEffect(() => {
    const sync = event => {
      if (event.type !== "storage" || !event.key || event.key === key)
        setTheme(readTheme());
    };
    window.addEventListener("storage", sync);
    media?.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      media?.removeEventListener?.("change", sync);
    };
  }, []);
  function toggle() {
    const next = dark ? "light" : "dark";
    setTheme(next);
    try { localStorage.setItem(key, next); } catch {}
  }
  return (
    <button type="button" className="theme-toggle" aria-label="다크 모드"
      aria-pressed={dark} title={dark ? "라이트 모드로 전환" : "다크 모드로 전환"}
      onClick={toggle}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function initializeGuide(event) {
  const toggle = event.currentTarget.contentDocument?.getElementById("theme-toggle");
  if (!toggle) return;
  toggle.checked = readTheme() === "light";
  toggle.onchange = () => {
    try { localStorage.setItem(key, toggle.checked ? "light" : "dark"); } catch {}
  };
}
