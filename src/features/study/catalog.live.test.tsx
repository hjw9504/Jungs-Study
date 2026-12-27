import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "../../app/App";
import {LessonBody} from "./Learning";
import {lessons, sheet} from "./library";
import {createStudyPages, mergeLesson} from "./studyPages";
import {terms} from "./data/glossary";

const file = process.env.STUDY_CATALOG_FILE;
(file ? test : test.skip)("published API snapshot renders every indexed lesson, quiz, lab and term", async () => {
  const rows: {category_id: number}[] = JSON.parse(require("fs").readFileSync(file, "utf8"));
  const original = global.fetch;
  const read = jest.fn().mockResolvedValue({ok: true, json: async () => ({error_code: 0, result_data: rows})});
  global.fetch = read;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(window, "crypto", {configurable: true, value: require("crypto")});
  window.scrollTo = jest.fn();
  const screen = document.createElement("div");
  document.body.append(screen);
  const app = createRoot(screen);
  window.history.replaceState(null, "", "/glossary/frontend");
  try {
    await act(async () => { app.render(<App />); });
    const link = screen.querySelector<HTMLAnchorElement>('a[href="/glossary/frontend/285"]');
    expect(link).toBeTruthy();
    await act(async () => { link?.click(); });
    expect(screen.querySelector(".glossary article")?.textContent).toContain("텍스트 노드");
    await act(async () => { screen.querySelector<HTMLButtonElement>(".glossary article button")?.click(); });
    expect(window.location.pathname).toBe("/frontend/274");
    expect(screen.querySelector(".reader h1")?.textContent).toContain("DOM 구조");
    expect(screen.querySelector(".case-study")?.textContent).toContain("form.childNodes.length");
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith("/api/study-page", expect.objectContaining({credentials: "omit", method: "GET"}));
  } finally {
    act(() => app.unmount());
    screen.remove();
    global.fetch = original;
  }
  expect(lessons).toHaveLength(149);
  expect(terms).toHaveLength(137);
  const pages = createStudyPages(undefined, false);
  expect([...pages.errors]).toEqual([]);
  const glossary = pages.knownPages(true);
  for (const term of terms) {
    const entry = glossary.get(term.pageId);
    expect(entry?.content.lessonId).toBe(term.lessonId);
    expect(entry?.content.definition).toBeTruthy();
    expect(entry?.content.example).toBeTruthy();
  }
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const articles = pages.knownPages();
  const host = document.createElement("div");
  const root = createRoot(host);
  for (const item of [...lessons, sheet]) {
    const row = articles.get(item.id);
    if (!row) throw Error("Missing " + item.id);
    const lesson = mergeLesson(item, row);
    expect(lesson.outline).toBe(true);
    act(() => root.render(<LessonBody key={item.id} lesson={lesson} />));
    if (item === sheet) {
      expect(host.querySelectorAll("details.cheat-card")).toHaveLength(11);
      continue;
    }
    expect(host.querySelectorAll(".stage-box")).toHaveLength(3);
    expect(lesson.highlights).toHaveLength(3);
    for (const section of lesson.sections ?? []) {
      expect(host.textContent?.replace(/\s/g, "")).toContain(section.replace(/\s/g, ""));
    }
    if (item.hasLabs) expect(lesson.examples?.length).toBeGreaterThan(0);
    for (const lab of lesson.examples ?? []) expect(host.textContent).toContain(lab.code);
    act(() => root.render(<LessonBody key={"quiz" + item.id} lesson={lesson} quiz />));
    if (!host.querySelector(".case-study > p")?.textContent?.trim() ||
        !host.querySelector(".self-check p")?.textContent?.trim()) throw Error("Missing quiz " + item.id);
  }
  act(() => root.unmount());
}, 20000);
