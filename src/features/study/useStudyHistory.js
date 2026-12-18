import {useLayoutEffect, useRef, useState} from "react";

export const home = {
  tab: "blog", filter: "all", course: "all", query: "", grid: false, limit: 8, id: null,
};

// Keep search terms and item IDs in this dashboard session, outside the URL.
export default function useStudyHistory(show, toggle) {
  const [session] = useState(() => crypto.randomUUID());
  const entries = useRef([{view: home, y: 0}]);
  const index = useRef(0);
  const [view, setView] = useState(home);
  const pendingScroll = useRef(null);
  const traversal = useRef(0);

  useLayoutEffect(() => {
    const history = window.history;
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    history.replaceState({session, index: 0}, "");
    function restore(event) {
      const target = event.state;
      if (target?.session !== session || !entries.current[target.index]) return;
      entries.current[index.current].y = window.scrollY;
      index.current = target.index;
      const entry = entries.current[target.index];
      traversal.current++;
      show(null);
      toggle(false);
      pendingScroll.current = entry.y;
      setView(entry.view);
    }
    window.addEventListener("popstate", restore);
    return () => {
      traversal.current++;
      window.removeEventListener("popstate", restore);
      history.scrollRestoration = previous;
    };
  }, [session, show, toggle]);

  useLayoutEffect(() => {
    if (pendingScroll.current != null) {
      window.scrollTo(0, pendingScroll.current);
      pendingScroll.current = null;
    }
  }, [view]);

  function change(patch, {push = true, preserveScroll = false} = {}) {
    const i = index.current;
    const entry = entries.current[i];
    const next = {...entry.view, ...patch};
    toggle(false);
    if (Object.keys(patch).every(key => entry.view[key] === next[key])) return;
    if (push) {
      entry.y = window.scrollY;
      window.history.pushState({session, index: i + 1}, "");
      const y = preserveScroll ? entry.y : 0;
      entries.current.splice(i + 1, Infinity, {view: next, y});
      index.current++;
      pendingScroll.current = preserveScroll ? null : 0;
    } else {
      entry.view = next;
    }
    setView(next);
  }

  function list() {
    const previous = entries.current[index.current - 1]?.view;
    if (previous?.tab === "glossary" || (previous?.tab === view.tab && previous.id == null)) {
      window.history.back();
    } else {
      pendingScroll.current = 0;
      change({id: null}, {push: false});
    }
  }
  const at = traversal.current;
  return {view, change, list, isCurrent: () => traversal.current === at};
}
