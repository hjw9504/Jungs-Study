import {useLayoutEffect} from "react";
import type {Route} from "../../app/routes";

const key = "jungs.study.readingReturn";
const lifetime = 10 * 60 * 1000;

// Navigation is resolved by the router. Stored data can only adjust the matching page.
export function rememberReading(route?: Route | null) {
  try {
    sessionStorage.removeItem(key);
    if (!route?.pageId || (route.id !== "interview" && route.id !== "glossary")) return;
    const sections = document.querySelectorAll<HTMLDetailsElement>(".reader details");
    const open = Array.from(sections).flatMap((section, i) => section.open ? [i] : []);
    sessionStorage.setItem(key, JSON.stringify({
      path: route.path, pageId: route.pageId, scrollY: window.scrollY, open, expires: Date.now() + lifetime,
    }));
  } catch {
    // Login must also work when the browser blocks session storage.
  }
}

export function useReadingReturn(signedIn: boolean, pageId: number | undefined, missing: boolean) {
  useLayoutEffect(() => {
    if (!signedIn) return;
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (missing || saved?.path !== window.location.pathname || !Number.isFinite(saved.expires) ||
          saved.expires <= Date.now()) {
        sessionStorage.removeItem(key);
        return;
      }
      if (!pageId) return; // Wait for the detail response and the rendered body.
      sessionStorage.removeItem(key);
      if (saved.pageId !== pageId || !Number.isFinite(saved.scrollY) || saved.scrollY < 0) return;
      const sections = document.querySelectorAll<HTMLDetailsElement>(".reader details");
      if (Array.isArray(saved.open)) {
        for (const index of saved.open) {
          if (Number.isSafeInteger(index) && sections[index]) sections[index].open = true;
        }
      }
      window.scrollTo(0, saved.scrollY);
    } catch {
      // An invalid or unavailable record must not prevent reading.
    }
  }, [signedIn, pageId, missing]);
}
