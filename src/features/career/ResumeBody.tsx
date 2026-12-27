import {ArrowTopRightOnSquareIcon} from "@heroicons/react/24/outline";
import React from "react";

function webLink(candidate: string) {
  let text = candidate.replace(/[.,!?;:，。！？…]+$/u, "");
  // Leave surrounding punctuation outside the link, keeping balanced URL paths.
  for (const [open, close] of [
    ["(", ")"],
    ["[", "]"],
    ["{", "}"],
  ]) {
    const extra = text.split(close).length - text.split(open).length;
    if (extra > 0 && text.endsWith(close.repeat(extra)))
      text = text.slice(0, -extra);
  }
  try {
    const url = new URL(/^www\./i.test(text) ? "https://" + text : text);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return {text, href: url.href};
    }
  } catch {
    // Incomplete addresses stay as ordinary resume text.
  }
}

export default function ResumeBody({body = "", excerpt = false}) {
  const parts = [];
  let cursor = 0;
  for (const match of body.matchAll(
    /(?:https?:\/\/|\bwww\.)[^\s<>"'“”‘’]+/gi
  )) {
    const link = webLink(match[0]);
    if (!link) continue;
    parts.push(body.slice(cursor, match.index));
    parts.push(
      <a
        key={match.index}
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        title="새 탭에서 바로가기"
        aria-label={link.text + " 바로가기 (새 탭)"}
      >
        {link.text}
        <ArrowTopRightOnSquareIcon aria-hidden="true" />
      </a>
    );
    cursor = (match.index ?? 0) + link.text.length;
  }
  return (
    <p className={excerpt ? "resume-excerpt" : "plain"}>
      {parts}
      {body.slice(cursor)}
    </p>
  );
}
