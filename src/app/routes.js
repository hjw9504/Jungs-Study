import tabs from "./tabs.json";

export {tabs};
export const loginRoute = {path: "/login"};

export function routeAt(pathname) {
  if (pathname === "/" || pathname === "/index.html") return tabs[0];
  const path = pathname?.replace(/\/$/, "");
  if (path === loginRoute.path) return loginRoute;
  return tabs.find(tab => tab.path === path && path !== "/");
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
  return target.path + (window.history.state?.guide === true ? "?guide=1" : "");
}
