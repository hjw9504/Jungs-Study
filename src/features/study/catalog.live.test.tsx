import {createRoot} from "react-dom/client";
import {act} from "react-dom/test-utils";
import App from "../../app/App";
import {LessonBody} from "./Learning";
import {lessons, sheet} from "./library";
import {createStudyPages, mergeLesson} from "./studyPages";
import {pageLinks} from "./data/pageLinks";
import {terms} from "./data/glossary";

const file = process.env.STUDY_CATALOG_FILE;
(file ? test : test.skip)("published API snapshot renders every indexed lesson, quiz, lab and term", async () => {
  const rows: {
    page_id: number;
    category_id: number;
    content: {pageType: string; id?: string; sourcePageId: number; lessonId?: string; examples?: unknown[]};
  }[] = JSON.parse(require("fs").readFileSync(file, "utf8"));
  const original = global.fetch;
  const summaryFile = process.env.STUDY_SUMMARY_FILE;
  const summaries = summaryFile
    ? JSON.parse(require("fs").readFileSync(summaryFile, "utf8"))
    : rows.map(({content, ...row}) => row);
  const details = new Map(rows.map(row => [row.page_id, row]));
  const read = jest.fn(async (path: string) => {
    const data = path === "/api/study-page?page=0&size=10" ? summaries : details.get(Number(path.split("/").pop()));
    return {ok: true, json: async () => ({error_code: 0, result_data: data})};
  });
  global.fetch = read as unknown as typeof fetch;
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
    expect(read).toHaveBeenCalledTimes(1);
    await act(async () => { link?.click(); });
    expect(screen.querySelector(".glossary article")?.textContent).toContain("텍스트 노드");
    await act(async () => { screen.querySelector<HTMLButtonElement>(".glossary article button")?.click(); });
    expect(window.location.pathname).toBe("/frontend/274");
    expect(screen.querySelector(".reader h1")?.textContent).toContain("DOM 구조");
    expect(screen.querySelector(".case-study")?.textContent).toContain("form.childNodes.length");
    expect(read.mock.calls.map(([path]) => path)).toEqual([
      "/api/study-page?page=0&size=10", "/api/study-page/285", "/api/study-page/274",
    ]);
    expect(read).toHaveBeenCalledWith("/api/study-page?page=0&size=10", expect.objectContaining({credentials: "omit", method: "GET"}));
  } finally {
    act(() => app.unmount());
    screen.remove();
    global.fetch = original;
  }
  expect(lessons).toHaveLength(149);
  expect(terms).toHaveLength(137);
  for (const [id, link] of pageLinks) {
    const content = details.get(id)?.content;
    expect(content?.pageType).toBe(link.pageType);
    expect(content?.sourcePageId).toBe(link.sourcePageId);
    expect(content?.id ?? content?.lessonId).toBe(link.id ?? link.lessonId);
    expect(!!content?.examples?.length).toBe(!!link.hasLabs);
  }
  const pages = createStudyPages(read, false);
  expect([...pages.errors]).toEqual([]);
  expect(pages.knownPages().size).toBe(lessons.length + 1);
  expect(pages.knownPages(true).size).toBe(terms.length);
  for (const term of terms) {
    await pages.load("/" + term.pageId);
    const entry = pages.get(`/${term.pageId}`);
    expect(entry?.content.lessonId).toBe(term.lessonId);
    expect(entry?.content.definition).toBeTruthy();
    expect(entry?.content.example).toBeTruthy();
  }
  const host = document.createElement("div");
  const root = createRoot(host);
  for (const item of [...lessons, sheet]) {
    await pages.load("/" + item.pageId);
    const row = pages.get(`/${item.pageId}`);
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
