import {useEffect, useRef, useState} from "react";
import {ChevronDownIcon, LockClosedIcon} from "@heroicons/react/24/outline";
import {tabs} from "../../app/routes";

export default function Navigation({tab, auth, navigate}) {
  const [media] = useState(() => window.matchMedia?.("(max-width: 940px)"));
  const [compact, setCompact] = useState(Boolean(media?.matches));
  useEffect(() => {
    const resize = () => setCompact(media.matches);
    media?.addEventListener?.("change", resize);
    return () => media?.removeEventListener?.("change", resize);
  }, [media]);
  const menu = useRef(null);
  const strip = useRef(null);
  useEffect(() => {
    const selected = strip.current.querySelector(".selected");
    if (!selected) return;
    const bounds = strip.current.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.right > bounds.right) strip.current.scrollLeft += item.right - bounds.right;
    if (item.left < bounds.left) strip.current.scrollLeft -= bounds.left - item.left;
  }, [tab, compact]);
  const admin = tabs.filter(t => t.adminOnly);
  useEffect(() => {
    if (!menu.current) return;
    const element = menu.current;
    element.open = false;
    function close(event) {
      if (!element.contains(event.target)) element.open = false;
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [tab, auth.isAdmin, compact]);

  function link(t) {
    const locked = !auth.user && !t.public;
    return (
      <a key={t.id} href={t.path}
        aria-current={t.id === tab ? "page" : undefined}
        aria-label={locked ? t.name + " (로그인 필요)" : undefined}
        className={t.id === tab ? "selected" : ""}
        onClick={event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (menu.current) menu.current.open = false;
          navigate(t.id);
        }}>
        {locked && <LockClosedIcon aria-hidden="true" />}{t.name}
      </a>
    );
  }

  return (
    <nav aria-label="주요 메뉴">
      <div ref={strip} className="tab-strip">{tabs.filter(t => !t.adminOnly && !t.accountOnly).map(link)}</div>
      {auth.isAdmin && (compact ? (
        <div className="admin-shortcuts" role="group" aria-label="관리자 메뉴">
          {admin.map(link)}
        </div>
      ) : (
        <details ref={menu} className="admin-menu" onKeyDown={event => {
          if (event.key === "Escape") {
            menu.current.open = false;
            menu.current.querySelector("summary").focus();
          }
        }}>
          <summary>{admin.find(t => t.id === tab)?.name || "관리"} <ChevronDownIcon /></summary>
          <div>{admin.map(link)}</div>
        </details>
      ))}
    </nav>
  );
}
