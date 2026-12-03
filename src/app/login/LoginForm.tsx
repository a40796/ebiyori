"use client";

import { useState, type FormEvent } from "react";
import styles from "./login.module.css";

type Tab = "login" | "register";

/** 只接受站內路徑，避免被導到外部網站 */
function nextPath() {
  const n = new URLSearchParams(location.search).get("next") ?? "/";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

export function LoginForm() {
  const [tab, setTab] = useState<Tab>("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (tab === "register" && form.password.length < 8) return setErr("密碼至少 8 個字元");
    setLoading(true);
    try {
      const body = tab === "login" ? { email: form.email, password: form.password } : form;
      const r = await fetch(`/api/auth/${tab}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "發生錯誤，請稍後再試");
      location.replace(nextPath());
    } catch (e) {
      setErr((e as Error).message);
      setLoading(false);
    }
  };

  const switchTab = (t: Tab) => { setTab(t); setErr(null); };

  return (
    <div className={`${styles.card} card`}>
      <div className={styles.brand}>
        <span className="logo" aria-hidden="true">絵</span>
        <div>
          <h1 className={`${styles.title} serif`}>絵日和</h1>
          <p className={styles.sub}>介面、插畫與 3D，在同一張畫布上完成</p>
        </div>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="登入或註冊">
        {(["login", "register"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={styles.tab} onClick={() => switchTab(t)}>
            {t === "login" ? "登入" : "註冊"}
          </button>
        ))}
      </div>

      <form className={styles.form} onSubmit={submit}>
        {tab === "register" && (
          <label className={styles.label}>
            你的名字
            <input className={styles.input} value={form.name} onChange={set("name")} required maxLength={40} autoComplete="name" />
          </label>
        )}
        <label className={styles.label}>
          Email
          <input className={styles.input} type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
        </label>
        <label className={styles.label}>
          密碼
          <span className={styles.pw}>
            <input
              className={styles.input}
              type={show ? "text" : "password"}
              value={form.password}
              onChange={set("password")}
              required
              minLength={tab === "register" ? 8 : undefined}
              autoComplete={tab === "login" ? "current-password" : "new-password"}
            />
            <button type="button" className={styles.eye} onClick={() => setShow((s) => !s)} aria-label={show ? "隱藏密碼" : "顯示密碼"}>
              {show ? "隱藏" : "顯示"}
            </button>
          </span>
          {tab === "register" && <small className={styles.hint}>至少 8 個字元</small>}
        </label>

        {err && <p className={styles.err} role="alert">{err}</p>}

        <button type="submit" className={`btn btn-coral ${styles.submit}`} disabled={loading}>
          {loading ? "請稍候…" : tab === "login" ? "登入" : "建立帳號"}
        </button>
      </form>
    </div>
  );
}
