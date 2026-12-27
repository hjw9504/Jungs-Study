import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import {LessonBody} from "./Learning";

import type {StudyItem} from "./types";

const matrix = {id: "matrix", title: "표", part: "matrix", text: ""};
const lessons = [1, 2].map(id => ({id: String(id), title: "연습", part: "sec-test", text: ""}));
const lessonsToRender: StudyItem[] = [
  {...lessons[0], highlights: ["첫째", "둘째", "셋째"], sections: ["기본", "적용", "심화"],
    question: "질문", answer: "정답"},
  {...lessons[1], highlights: ["A", "B", "C"], html: '<div class="stage-box">하나</div><div class="stage-box">둘</div><div class="stage-box">셋</div>',
    question: "확인", answer: "답변"},
];
const sheet: StudyItem = {...matrix, html: '<div class="cheat-card"><div class="cheat-top">제목</div>내용</div>'.repeat(11)};

global.IS_REACT_ACT_ENVIRONMENT = true;
function compact(text: string | null | undefined) {
  if (text == null) throw Error("Missing lesson text");
  return text.replace(/\s/g, "");
}

test("API outlines retain structured sections, legacy HTML and review comparisons", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const source = document.createElement("div");
  for (const lesson of [...lessonsToRender, sheet]) {
    act(() => root.render(<LessonBody key={lesson.id} lesson={lesson} />));
    if (lesson !== sheet) {
      expect(lesson.highlights).toHaveLength(3);
      expect(Array.from(host.querySelectorAll(".stage-box > summary strong"), x => x.textContent))
        .toEqual(lesson.highlights);
    } else {
      expect(host.querySelectorAll("details.cheat-card")).toHaveLength(11);
    }
    if (lesson.html) {
      source.innerHTML = lesson.html;
      for (const element of source.querySelectorAll(".stage-box, .qna-box, .cheat-card, .ref-line")) {
        expect(compact(host.textContent)).toContain(compact(element.textContent));
      }
    } else {
      if (!lesson.sections) throw Error("Missing sections " + lesson.id);
      for (const text of [...lesson.sections, lesson.question, lesson.answer]) {
        expect(compact(host.textContent)).toContain(compact(text));
      }
    }
    for (const lab of lesson.examples || []) {
      expect(host.textContent).toContain(lab.code);
    }
    const toggle = host.querySelector<HTMLButtonElement>(".outline-heading button");
    if (!toggle) throw Error("Missing outline toggle");
    act(() => toggle.click());
    expect(host.querySelector("details:not([open])")).toBeNull();
    act(() => toggle.click());
    expect(host.querySelector("details[open]")).toBeNull();
  }
  act(() => root.unmount());
});

test("structured and HTML lessons can be practiced with a hidden answer", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  for (const lesson of lessonsToRender) {
    act(() => root.render(<LessonBody key={lesson.id} lesson={lesson} quiz />));
    expect(host.querySelector(".case-study > p")?.textContent?.trim()).toBeTruthy();
    expect(host.querySelector(".self-check p")?.textContent?.trim()).toBeTruthy();
    expect(host.querySelector<HTMLDetailsElement>(".self-check")?.open).toBe(false);
  }
  act(() => root.unmount());
});

test("legacy server HTML preserves formatting but strips active content", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const html = '<div class="stage-box"><strong onclick="bad()">예제</strong><script>bad()</script><a href="javascript:bad()">링크</a><img src="x"></div>';
  act(() => root.render(<LessonBody lesson={{...lessons[0], html}} />));
  expect(host.querySelector(".stage-content strong")?.textContent).toBe("예제");
  expect(host.querySelector("script, img, [onclick], a[href]")).toBeNull();
  act(() => root.unmount());
});
