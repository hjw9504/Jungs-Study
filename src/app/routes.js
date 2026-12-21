import {parts, matrix, lessons, sheet} from "../features/study/library";
import tabs from "./tabs.json";
import {terms} from "../features/study/data/glossary";

export {tabs};
export const loginRoute = {path: "/login"};

const paths = new Map(tabs.map(tab => [tab.path, tab]));
const categories = [...parts, matrix];
const slugs = new Map(categories.map(part => [part.id, part.slug]));
const pages = {interview: new Map(), glossary: new Map()};

export function partPath(tab, filter) {
  const slug = slugs.get(filter);
  if (!slug) return;
  if (tab === "interview") return "/" + slug;
  if (tab === "glossary" && filter !== matrix.id) return "/glossary/" + slug;
  if (tab === "notes") return "/memo/part/" + slug;
}

function register(route, ...aliases) {
  paths.set(route.path, route);
  for (const alias of aliases) paths.set(alias, route);
}

for (const {id: filter, slug} of categories) {
  register({...tabById("interview"), path: partPath("interview", filter), filter},
    "/part/" + slug, "/interview/part/" + slug);
  if (filter !== matrix.id) {
    register({...tabById("glossary"), path: partPath("glossary", filter), filter},
      "/glossary/part/" + slug);
  }
  register({...tabById("notes"), path: partPath("notes", filter), filter});
}

// A term belongs to the same category as its related lesson.
function registerPage(tab, filter, itemId, pageId) {
  const path = partPath(tab, filter) + "/" + pageId;
  pages[tab].set(itemId, path);
  const aliases = [tabById(tab).path + "/" + pageId];
  if (tab === "interview") aliases.push("/part" + path);
  register({...tabById(tab), path, filter, itemId, pageId}, ...aliases);
}

const lessonParts = new Map(lessons.map(item => [item.id, item.part]));
for (const item of [...lessons, sheet]) registerPage("interview", item.part, item.id, item.pageId);
for (const term of terms) registerPage("glossary", lessonParts.get(term.lessonId), term.pageId, term.pageId);

export function viewPath({tab, id, filter}) {
  const path = tabById(tab).path;
  if (id == null) return partPath(tab, filter) || path;
  return pages[tab]?.get(id) || path;
}

export function routeAt(pathname) {
  if (pathname === "/" || pathname === "/index.html") return tabs[0];
  const path = pathname?.replace(/\/$/, "");
  if (path === loginRoute.path) return loginRoute;
  if (paths.has(path)) return paths.get(path);
  const root = path?.split("/")[1];
  if (["part", "interview", "glossary"].includes(root) || paths.get("/" + root)?.filter)
    return {path, public: true, missing: true};
}

// Canonicalize the URL before reading auth parameters or restoring a tab.
export function normalizeLocation() {
  const {pathname, search, hash} = window.location;
  const route = routeAt(pathname);
  if (route && pathname !== route.path)
    window.history.replaceState(null, "", route.path + search + hash);
}

export function tabById(id) {
  return tabs.find(tab => tab.id === id);
}

// Only return to a registered tab. Never use a supplied redirect URL.
export function loginDestination() {
  const target = tabById(window.history.state?.returnTab) || tabs[0];
  const pageId = window.history.state?.returnPageId;
  if (Number.isSafeInteger(pageId)) {
    const detail = routeAt(target.path + "/" + pageId);
    if (detail?.pageId) return detail.path;
  }
  const path = partPath(target.id, window.history.state?.returnPart) || target.path;
  return path + (window.history.state?.guide === true ? "?guide=1" : "");
}
