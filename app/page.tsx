"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import AuthScreen, { type User } from "@/components/AuthScreen";
import RecordTab from "@/components/RecordTab";
import StatsTab from "@/components/StatsTab";
import { AUTH_EXPIRED } from "@/lib/api";
import { todayTaipei } from "@/lib/date";

const noopSubscribe = () => () => {};

export default function Home() {
  // 伺服器端回傳空字串（不取時間），瀏覽器端才算出台北時間的「今天」
  const today = useSyncExternalStore(noopSubscribe, todayTaipei, () => "");
  const [tab, setTab] = useState<"record" | "stats" | "me">("record");
  // undefined：確認登入狀態中；null：未登入
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [logoutError, setLogoutError] = useState("");

  // 開啟頁面時用 cookie 確認是否仍在登入狀態
  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then(async (res) => {
        const data = res.ok ? await res.json() : null;
        if (!cancelled) setUser(data?.user ?? null);
      })
      .catch(() => !cancelled && setUser(null));
    const expired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED, expired);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_EXPIRED, expired);
    };
  }, []);

  if (!today || user === undefined) return <div className="min-h-dvh" />;
  if (user === null) {
    return (
      <AuthScreen
        onLogin={(u) => {
          setTab("record");
          setUser(u);
        }}
      />
    );
  }

  async function logout() {
    setLogoutError("");
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      setUser(null);
    } catch {
      setLogoutError("登出失敗，請再試一次");
    }
  }

  const tabs = [
    { key: "record", label: "記帳", icon: "📒" },
    { key: "stats", label: "統計", icon: "📊" },
    { key: "me", label: "我的", icon: "👤" },
  ] as const;

  return (
    <div
      // 換使用者時整個重新掛載，不殘留前一位的資料
      key={user.id}
      className="relative mx-auto min-h-dvh w-full max-w-md bg-background pb-[calc(10rem+env(safe-area-inset-bottom))] md:shadow-soft"
    >
      {/* 記帳頁保持掛載（切到其他頁再回來，選的日期不會跑掉）；統計頁每次進入重新讀取 */}
      <div className={tab === "record" ? "" : "hidden"}>
        <RecordTab today={today} currentUserId={user.id} />
      </div>
      {tab === "stats" && <StatsTab today={today} />}
      {tab === "me" && (
        <div className="px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <h1 className="mb-3 text-2xl font-bold">我的</h1>
          <div className="mb-4 rounded-3xl bg-card p-5 shadow-soft">
            <p className="text-lg font-semibold break-words">{user.name}</p>
            <p className="text-sm break-all text-subtle">{user.email}</p>
            <p className="mt-2 text-xs text-subtle">身分：{user.role === "admin" ? "管理者" : "一般使用者"}</p>
          </div>
          {logoutError && <p className="mb-2 text-sm text-expense">{logoutError}</p>}
          <button onClick={logout} className="min-h-12 w-full rounded-2xl bg-card font-semibold text-expense shadow-soft">
            登出
          </button>
        </div>
      )}

      <nav className="fixed bottom-0 left-1/2 flex h-[calc(4rem+env(safe-area-inset-bottom))] w-full max-w-md -translate-x-1/2 border-t border-line bg-card/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? "page" : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-xs ${
              tab === t.key ? "font-semibold text-accent" : "text-subtle"
            }`}
          >
            <span className="text-xl leading-none">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
