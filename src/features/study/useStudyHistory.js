import {useLayoutEffect, useRef, useState} from "react";
import {routeAt, tabById} from "../../app/routes";

export const home = {
  tab: "blog", quiz: false, filter: "all", course: "all", query: "", grid: false, page: 1, id: null,
};

function initialView() {
  return {...home, tab: routeAt(window.location.pathname).id};
}

// Keep search terms and item IDs in this dashboard session, outside the URL.
export default function useStudyHistory(show, toggle, isAdmin) {
  const [view, setView] = useState(initialView);
  const session = useRef(null);
  const entries = useRef([{view, y: 0}]);
  const index = useRef(0);
  const pendingScroll = useRef(null);
  const traversal = useRef(0);

  useLayoutEffect(() => {
    const history = window.history;
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    function startHistory() {
      session.current = crypto.randomUUID();
      index.current = 0;
      history.replaceState({session: session.current, index: 0}, "", tabById(entries.current[0].view.tab).path);
    }
    startHistory();
    function restore(event) {
      if (!routeAt(window.location.pathname)?.id) return;
      const target = event.state;
      if (target?.session === session.current && entries.current[target.index]) {
        entries.current[index.current].y = window.scrollY;
        index.current = target.index;
      } else {
        // History from before a reload has no in-memory search or scroll state.
        entries.current = [{view: initialView(), y: 0}];
        startHistory();
      }
      const entry = entries.current[index.current];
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
  }, [show, toggle]);

  useLayoutEffect(() => {
    if (!isAdmin && tabById(view.tab).adminOnly) {
      entries.current[index.current] = {view: home, y: 0};
      window.history.replaceState(window.history.state, "", tabById(home.tab).path);
      setView(home);
    }
  }, [view, isAdmin]);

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
      window.history.pushState({session: session.current, index: i + 1}, "", tabById(next.tab).path);
      const y = preserveScroll ? entry.y : 0;
      entries.current.splice(i + 1, Infinity, {view: next, y});
      index.current++;
      pendingScroll.current = preserveScroll ? null : 0;
    } else {
      if (entry.view.tab !== next.tab)
        window.history.replaceState(window.history.state, "", tabById(next.tab).path);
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
