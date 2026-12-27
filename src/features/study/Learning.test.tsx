import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import {LessonBody} from "./Learning";
import {lessons, sheet} from "./library";

global.IS_REACT_ACT_ENVIRONMENT = true;
function compact(text: string | null | undefined) {
  if (text == null) throw Error("Missing lesson text");
  return text.replace(/\s/g, "");
}

test("every outline retains the full lesson and all review comparisons", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const source = document.createElement("div");
  for (const lesson of [...lessons, sheet]) {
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

test("every lesson can be practiced with a hidden answer", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  for (const lesson of lessons) {
    act(() => root.render(<LessonBody key={lesson.id} lesson={lesson} quiz />));
    expect(host.querySelector(".case-study > p")?.textContent?.trim()).toBeTruthy();
    expect(host.querySelector(".self-check p")?.textContent?.trim()).toBeTruthy();
    expect(host.querySelector<HTMLDetailsElement>(".self-check")?.open).toBe(false);
  }
  act(() => root.unmount());
});
