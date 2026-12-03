"use client";

import { apiFetch } from "@/lib/api";
import { useCallback, useEffect, useRef, useState } from "react";

export type Doc<T> = { id: string; kind: string; name: string; data: T | { blank: true } | null; updated_at: string };
export type SaveStatus = "loading" | "saved" | "saving" | "unsaved" | "error";

export const STATUS_TEXT: Record<SaveStatus, string> = {
  loading: "載入中…",
  saved: "已儲存",
  saving: "儲存中…",
  unsaved: "有未儲存的變更",
  error: "儲存失敗，稍後重試",
};

/**
 * 載入一份作品，並提供延遲自動儲存。
 * save(payload) 會在停止編輯 delay 毫秒後送出；離開頁面前會立即送出。
 */
export function useDocument<T>(id: string, delay = 800) {
  const [doc, setDoc] = useState<Doc<T> | null>(null);
  const [status, setStatus] = useState<SaveStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<Record<string, unknown> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  const retry = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true;
    apiFetch(`/api/docs/${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "載入失敗");
        return r.json();
      })
      .then((d) => { if (alive) { setDoc(d); setStatus("saved"); } })
      .catch((e) => { if (alive) { setError(String(e.message ?? e)); setStatus("error"); } });
    return () => { alive = false; };
  }, [id]);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (inflight.current) await inflight.current;
    const body = pending.current;
    if (!body) return;
    pending.current = null;
    setStatus("saving");
    inflight.current = apiFetch(`/api/docs/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: JSON.stringify(body).length < 60000,
    })
      .then((r) => {
        if (!r.ok) throw new Error("save failed");
        setStatus(pending.current ? "unsaved" : "saved");
      })
      .catch(() => {
        // 失敗時把這次內容放回去，下次再試
        pending.current = { ...body, ...(pending.current ?? {}) };
        setStatus("error");
        timer.current = setTimeout(() => retry.current(), 3000);
      })
      .finally(() => { inflight.current = null; });
    await inflight.current;
  }, [id]);

  useEffect(() => { retry.current = () => void flush(); }, [flush]);

  const save = useCallback(
    (patch: { data?: T; name?: string; thumbnail?: string }) => {
      pending.current = { ...(pending.current ?? {}), ...patch };
      setStatus("unsaved");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    },
    [delay, flush],
  );

  useEffect(() => {
    const onHide = () => { if (pending.current) void flush(); };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      onHide();
    };
  }, [flush]);

  return { doc, status, error, save, flush };
}

/** 內容是否為「新的空白作品」 */
export const isBlank = (d: unknown): d is { blank: true } => !!d && typeof d === "object" && "blank" in d;
