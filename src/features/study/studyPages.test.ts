import {createStudyPages} from "./studyPages";

const draft = {pageId: 9271, categoryId: 2, title: "초안", content: "본문", isPublished: false};
const reply = (result: unknown) => ({ok: true, json: async () => ({error_code: 0, result_data: result})});

test("pending reads share a request and both detail and search expire after five minutes", async () => {
  const fetchPage = jest.fn(async () => reply(draft));
  const pages = createStudyPages(fetchPage, true);
  const now = jest.spyOn(Date, "now").mockReturnValue(1000);
  try {
    const first = pages.load("/9271");
    expect(pages.load("/9271")).toBe(first);
    await first;
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(pages.get("/9271")?.title).toBe("초안");
    expect(pages.knownPages().size).toBe(1);
    now.mockReturnValue(301000);
    expect(pages.get("/9271")).toBeUndefined();
    expect(pages.knownPages().size).toBe(0);
  } finally {
    now.mockRestore();
  }
});

test("a category only contains pages visible to the current user", async () => {
  const visible = {...draft, pageId: 9272, isPublished: true};
  const pages = createStudyPages(async () => reply([draft, visible]), false);
  await pages.load("?categoryId=2");
  expect(pages.get("?categoryId=2")?.map(row => row.pageId)).toEqual([9272]);
});

test("invalid page IDs are rejected before caching", async () => {
  const pages = createStudyPages(async () => reply({...draft, pageId: undefined}), true);
  await pages.load("/9271");
  expect(pages.errors.has("/9271")).toBe(true);
  expect(pages.get("/9271")).toBeUndefined();
});

test("ordinary users cannot read drafts or create articles", async () => {
  const fetchPage = jest.fn(async () => reply(draft));
  const pages = createStudyPages(fetchPage, false);
  await pages.load("/9271");
  expect(pages.get("/9271")).toBeNull();
  expect(pages.knownPages().size).toBe(0);
  await expect(pages.create({part: "sec-algo", title: "초안", text: "본문"})).rejects.toThrow("관리자");
  expect(fetchPage).toHaveBeenCalledTimes(1);
});

test("opening a page during a category request shares that response", async () => {
  const fetchPage = jest.fn(async () => reply([draft]));
  const pages = createStudyPages(fetchPage, true);
  const category = "?categoryId=2";
  await Promise.all([pages.load(category), pages.loadDetail("/9271", category, 9271)]);
  expect(fetchPage).toHaveBeenCalledTimes(1);
  expect(pages.get(category)?.[0].title).toBe("초안");
});

test("a pending detail response cannot undo a successful update", async () => {
  let finish: (value: unknown) => void = () => { throw Error("Detail request was not started"); };
  const fetchPage = jest.fn()
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(reply({...draft, title: "변경"}));
  const pages = createStudyPages(fetchPage, true);
  const read = pages.load("/9271");
  const item = {pageId: 9271, part: "sec-algo", server: true};
  await pages.update(item, {title: "변경", content: "본문", tags: null, summary: null});
  finish(reply(draft));
  await read;
  expect(pages.get("/9271")?.title).toBe("변경");
  const user = createStudyPages(fetchPage, false);
  await expect(user.update(item, draft)).rejects.toThrow("관리자");
  expect(fetchPage).toHaveBeenCalledTimes(2);
});

test("a summary cannot satisfy a detail request even while the category is loading", async () => {
  const {content, ...summary} = draft;
  const fetchPage = jest.fn(async (path: string) => reply(path.includes("?") ? [summary] : draft));
  const pages = createStudyPages(fetchPage, true);
  const category = "?categoryId=2";
  await Promise.all([pages.load(category), pages.loadDetail("/9271", category, 9271)]);
  expect(pages.get(category)?.[0].hasContent).toBe(false);
  expect(pages.get("/9271")?.content).toBe(content);
  await pages.load(category);
  expect(pages.knownPages().get("server:sec-algo:9271")?.content).toBe(content);
});

test("detail requires content even though the list accepts summaries", async () => {
  const pages = createStudyPages(async () => reply({...draft, content: undefined}), true);
  await pages.load("/9271");
  expect(pages.errors.get("/9271")).toContain("응답");
  expect(pages.get("/9271")).toBeUndefined();
});
