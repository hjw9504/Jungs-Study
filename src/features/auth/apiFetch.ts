// Apply the same boundary to login, password recovery and authenticated retries.
export function apiFetch(path: string, options: RequestInit): Promise<Response> {
  const url = new URL(path, window.location.origin);
  if (!path.startsWith("/api/") || url.origin !== window.location.origin ||
      !url.pathname.startsWith("/api/")) {
    return Promise.reject(Error("허용되지 않은 API 경로입니다."));
  }
  return fetch(path, {
    ...options,
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
}
