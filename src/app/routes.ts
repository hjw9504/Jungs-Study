import {parts, matrix, lessons, sheet} from "../features/study/library";
import tabs from "./tabs.json";
import {terms} from "../features/study/data/glossary";

export {tabs};
export type Tab = typeof tabs[number];
export type ItemId = string | number;
export interface Route {
  path: string;
  id?: string;
  name?: string;
  public?: boolean;
  adminOnly?: boolean;
  accountOnly?: boolean;
  filter?: string;
  itemId?: ItemId;
  pageId?: number;
  missing?: boolean;
}
export const loginRoute = {path: "/login"};

const paths = new Map<string, Route>(tabs.map(tab => [tab.path, tab]));
const categories = [...parts, matrix];
const slugs = new Map(categories.map(part => [part.id, part.slug]));
const pages: Record<string, Map<ItemId, string>> = {interview: new Map(), glossary: new Map()};

export function partPath(tab: string, filter: string) {
  const slug = slugs.get(filter);
  if (!slug) return;
  if (tab === "interview") return "/" + slug;
  if (tab === "glossary" && filter !== matrix.id) return "/glossary/" + slug;
  if (tab === "notes") return "/memo/part/" + slug;
}

function requiredPartPath(tab: string, filter: string) {
  const path = partPath(tab, filter);
  if (!path) throw Error("Unknown part " + filter);
  return path;
}

function register(route: Route, ...aliases: string[]) {
  paths.set(route.path, route);
  for (const alias of aliases) paths.set(alias, route);
}

for (const {id: filter, slug} of categories) {
  register({...tabById("interview"), path: requiredPartPath("interview", filter), filter},
    "/part/" + slug, "/interview/part/" + slug);
  if (filter !== matrix.id) {
    register({...tabById("glossary"), path: requiredPartPath("glossary", filter), filter},
      "/glossary/part/" + slug);
  }
  register({...tabById("notes"), path: requiredPartPath("notes", filter), filter});
}

// A term belongs to the same category as its related lesson.
function registerPage(tab: "interview" | "glossary", filter: string, itemId: ItemId, {pageId, sourcePageId}: {pageId: number; sourcePageId: number}) {
  const parent = requiredPartPath(tab, filter);
  const path = parent + "/" + pageId;
  pages[tab].set(itemId, path);
  const aliases = [
    tabById(tab).path + "/" + pageId,
    tabById(tab).path + "/" + sourcePageId,
    parent + "/" + sourcePageId,
  ];
  if (tab === "interview") aliases.push("/part" + path, "/part" + parent + "/" + sourcePageId);
  register({...tabById(tab), path, filter, itemId, pageId}, ...aliases);
}

// Previously shared exercise links now open the member workspace.
register(tabById("code"), ...[
  "even-sum", "unique", "binary-search", "group-orders", "max", "queue",
  "retry", "lru", "fibonacci", "latency", "capacity", "cursor",
].map(slug => "/code/" + slug));

export function registerStudyRoutes() {
  const lessonParts = new Map(lessons.map(item => [item.id, item.part]));
  for (const item of [...lessons, sheet]) registerPage("interview", item.part, item.id, item);
  for (const term of terms) {
    const part = lessonParts.get(term.lessonId);
    if (part) registerPage("glossary", part, term.pageId, term);
  }
}

export function serverIdentity(id: unknown) {
  const match = typeof id === "string" && id.match(/^server:([^:]+):([1-9]\d*)$/);
  if (!match || !slugs.has(match[1]) || !Number.isSafeInteger(Number(match[2]))) return null;
  return {part: match[1], pageId: Number(match[2])};
}

export function memoIdOf(id: unknown) {
  const value = typeof id === "string" && id.match(/^memo:([1-9]\d*)$/);
  return value && Number.isSafeInteger(Number(value[1])) ? Number(value[1]) : null;
}

export function viewPath({tab, id, filter}: {tab: string; id?: ItemId | null; filter?: string}) {
  const path = tabById(tab).path;
  if (id == null) return (filter && partPath(tab, filter)) || path;
  const memoId = tab === "notes" && memoIdOf(id);
  if (memoId) return path + "/" + memoId;
  const server = tab === "interview" && serverIdentity(id);
  if (server) return partPath(tab, server.part) + "/" + server.pageId;
  return pages[tab]?.get(id) || path;
}

export function routeAt(pathname: string): Route | undefined {
  if (pathname === "/" || pathname === "/index.html") return tabs[0];
  const path = pathname?.replace(/\/$/, "");
  if (path === loginRoute.path) return loginRoute;
  if (paths.has(path)) return paths.get(path);
  const root = path?.split("/")[1];
  const category = paths.get("/" + root);
  const raw = path?.match(/^\/[^/]+\/([1-9]\d*)$/)?.[1];
  if (root === "memo" && raw && Number.isSafeInteger(Number(raw))) {
    return {...tabById("notes"), path, pageId: Number(raw), itemId: "memo:" + raw};
  }
  if (category?.id === "interview" && category.filter && raw && Number.isSafeInteger(Number(raw)) &&
      !paths.has("/interview/" + raw) && !paths.has("/glossary/" + raw)) {
    return {...category, public: true, path, pageId: Number(raw), itemId: "server:" + category.filter + ":" + raw};
  }
  if (["part", "interview", "glossary", "code"].includes(root) || paths.get("/" + root)?.filter)
    return {path, public: true, missing: true};
}

// Canonicalize the URL before reading auth parameters or restoring a tab.
export function normalizeLocation() {
  const {pathname, search, hash} = window.location;
  const route = routeAt(pathname);
  if (route && pathname !== route.path)
    window.history.replaceState(null, "", route.path + search + hash);
}

export function tabById(id: string) {
  const tab = tabs.find(tab => tab.id === id);
  if (!tab) throw Error("Unknown tab " + id);
  return tab;
}

// Only return to a registered tab. Never use a supplied redirect URL.
export function loginDestination() {
  const target = tabs.find(tab => tab.id === window.history.state?.returnTab) || tabs[0];
  const pageId = window.history.state?.returnPageId;
  if (Number.isSafeInteger(pageId)) {
    const parent = partPath(target.id, window.history.state?.returnPart) || target.path;
    const detail = routeAt(parent + "/" + pageId);
    if (detail?.pageId) return detail.path;
  }
  const path = partPath(target.id, window.history.state?.returnPart) || target.path;
  return path + (window.history.state?.guide === true ? "?guide=1" : "");
}
