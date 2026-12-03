"use client";

/** 導向登入頁，登入後回到目前頁面 */
export function toLogin() {
  const here = location.pathname + location.search;
  location.assign(here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`);
}

/** 呼叫自家 API；登入過期（401）時直接導向登入頁 */
export async function apiFetch(input: string, init?: RequestInit) {
  const r = await fetch(input, init);
  if (r.status === 401 && !input.startsWith("/api/auth/")) {
    toLogin();
    return new Promise<Response>(() => {}); // 等待跳轉
  }
  return r;
}
