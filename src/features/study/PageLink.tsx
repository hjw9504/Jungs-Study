import {useEffect, useState} from "react";
import {LinkIcon} from "@heroicons/react/24/outline";

export function PageLink({path, open, children, ...props}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {path: string; open: () => void}) {
  return (
    <a {...props} href={path} onClick={event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open();
    }}>{children}</a>
  );
}

type ItemLinkProps = {
  path?: string;
  open: () => void;
  className: string;
  children: React.ReactNode;
  "aria-current"?: "true";
};

export function ItemLink({path, open, ...props}: ItemLinkProps) {
  return path ? <PageLink path={path} open={open} {...props} /> : <button onClick={open} {...props} />;
}

export function CopyLink({path, title}: {path: string; title: string}) {
  const [status, setStatus] = useState("");
  const url = new URL(path, window.location.origin).href;
  useEffect(() => {
    const previous = document.title;
    document.title = title + " | Jungs Tech";
    return () => { document.title = previous; };
  }, [title]);
  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <>
      <button className="copy-link" onClick={copy}>
        <LinkIcon aria-hidden="true" />
        <span aria-live="polite">{status === "copied" ? "복사 완료" : "링크 복사"}</span>
      </button>
      {status === "manual" && (
        <label className="manual-link">
          주소를 직접 복사해 주세요.
          <input readOnly value={url} onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} />
        </label>
      )}
    </>
  );
}
