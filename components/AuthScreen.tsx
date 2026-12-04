"use client";

import { useState } from "react";
import { APP_NAME } from "@/lib/app";
import { categoryMeta } from "@/lib/categories";

export type User = { id: string; email: string; name: string; role: string };

type Mode = "landing" | "login" | "register";

const FEATURES = [
  { icon: "📒", title: "一句話記帳" },
  { icon: "👤", title: "全家共用" },
  { icon: "📊", title: "收支統計" },
];

// 首頁的示意畫面（固定範例，不是真實資料）
const SAMPLE = [
  { category: "餐飲", note: "晚餐火鍋", amount: "-860" },
  { category: "交通", note: "捷運", amount: "-30" },
  { category: "收入", note: "獎金", amount: "+3,000" },
];

const primary =
  "min-h-13 w-full rounded-2xl bg-accent font-semibold text-white disabled:opacity-40";
const shell = "mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background px-6 md:shadow-soft";

export default function AuthScreen({ onLogin }: { onLogin: (user: User) => void }) {
  const [mode, setMode] = useState<Mode>("landing");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const isRegister = mode === "register";

  function go(next: Mode) {
    setMode(next);
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isRegister ? { email, password, name, code } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "發生錯誤");
      onLogin(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "發生錯誤");
    } finally {
      setSending(false);
    }
  }

  if (mode === "landing") {
    return (
      <div className={`${shell} py-8`}>
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-xl">📒</span>
          {APP_NAME}
        </p>

        <div className="mt-10">
          <h1 className="text-4xl leading-tight font-bold tracking-tight">
            家裡的帳，
            <br />
            說一句就記好
          </h1>
          <p className="mt-3 text-subtle">AI 自動分類，全家一起看。</p>
        </div>

        <div className="mt-8 rounded-3xl bg-card p-4 shadow-soft" aria-label="畫面示意">
          <p className="mb-3 rounded-2xl bg-background px-4 py-3 text-sm text-subtle">
            晚餐火鍋 860、捷運 30、獎金 3000
          </p>
          <ul className="flex flex-col gap-3">
            {SAMPLE.map((s) => {
              const meta = categoryMeta(s.category);
              return (
                <li key={s.note} className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-full text-lg"
                    style={{ backgroundColor: `${meta.color}1f` }}
                  >
                    {meta.icon}
                  </span>
                  <span className="flex-1 text-sm font-medium">{s.note}</span>
                  <span className={`text-sm font-semibold ${s.category === "收入" ? "text-income" : ""}`}>
                    {s.amount}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <ul className="mt-6 grid grid-cols-3 gap-3">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-2xl bg-card px-2 py-4 text-center shadow-soft">
              <p className="text-2xl">{f.icon}</p>
              <p className="mt-1 text-xs font-medium">{f.title}</p>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-col gap-3 pt-8 pb-[env(safe-area-inset-bottom)]">
          <button onClick={() => go("register")} className={primary}>
            開始使用
          </button>
          <button onClick={() => go("login")} className="min-h-13 w-full rounded-2xl bg-card font-semibold shadow-soft">
            登入
          </button>
        </div>
      </div>
    );
  }

  const input =
    "w-full rounded-2xl bg-card px-4 py-3.5 text-base outline-none ring-1 ring-line placeholder:text-subtle focus:ring-2 focus:ring-accent";

  return (
    <div className={`${shell} py-6`}>
      <button onClick={() => go("landing")} className="self-start text-sm text-subtle">
        ‹ 返回
      </button>
      <div className="flex flex-1 flex-col justify-center">
        <div className="mb-8 text-center">
          <p className="mb-3 text-5xl">📒</p>
          <h1 className="text-2xl font-bold">{APP_NAME}</h1>
          <p className="mt-1 text-sm text-subtle">{isRegister ? "建立新帳號" : "歡迎回來"}</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {isRegister && (
            <input
              className={input}
              placeholder="姓名"
              aria-label="姓名"
              autoComplete="name"
              maxLength={50}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
          <input
            className={input}
            type="email"
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className={input}
            type="password"
            placeholder={isRegister ? "密碼（至少 8 個字元）" : "密碼"}
            aria-label="密碼"
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={isRegister ? 8 : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {isRegister && (
            <input
              className={input}
              placeholder="驗證碼"
              aria-label="驗證碼"
              autoComplete="off"
              autoCapitalize="none"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          )}
          {error && <p className="px-1 text-sm text-expense">{error}</p>}
          <button type="submit" disabled={sending} className={`mt-2 ${primary}`}>
            {sending ? "處理中…" : isRegister ? "註冊" : "登入"}
          </button>
        </form>

        <button onClick={() => go(isRegister ? "login" : "register")} className="mt-6 text-sm font-medium underline underline-offset-4">
          {isRegister ? "已經有帳號？登入" : "還沒有帳號？註冊"}
        </button>
      </div>
    </div>
  );
}
