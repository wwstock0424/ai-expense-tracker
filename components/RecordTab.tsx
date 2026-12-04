"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DateStrip from "@/components/DateStrip";
import EntrySheet from "@/components/EntrySheet";
import { addDays } from "@/lib/date";
import { categoryMeta, fmt } from "@/lib/categories";
import { apiFetch } from "@/lib/api";

type Entry = {
  id: string;
  userId: string;
  userName: string;
  analysis: string;
  amount: number | null;
  currency: string;
  category: string;
  date: string;
  note: string;
};
type Day = { date: string; entries: Entry[]; expense: number; income: number };

const PAST_DAYS = 120;
const FUTURE_DAYS = 7;

export default function RecordTab({ today, currentUserId }: { today: string; currentUserId: string }) {
  const [selected, setSelected] = useState(today);
  const [day, setDay] = useState<Day | null>(null);
  const [loadError, setLoadError] = useState("");
  const [dots, setDots] = useState<Set<string>>(new Set());
  const [refresh, setRefresh] = useState(0);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [editing, setEditing] = useState<Entry | null>(null);
  const closeSheet = useCallback(() => setEditing(null), []);

  const days = useMemo(() => {
    const first = addDays(today, -PAST_DAYS);
    return Array.from({ length: PAST_DAYS + FUTURE_DAYS + 1 }, (_, i) => addDays(first, i));
  }, [today]);

  // 讀取選中日期的記帳
  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/entries?date=${selected}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "讀取失敗");
        if (!cancelled) {
          setDay(data);
          setLoadError("");
        }
      })
      .catch((e) => !cancelled && setLoadError(e instanceof Error ? e.message : "讀取失敗"));
    return () => {
      cancelled = true;
    };
  }, [selected, refresh]);

  // 讀取哪些日期有記帳（日期列下方的小圓點）
  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/entries/dates?from=${days[0]}&to=${days[days.length - 1]}`)
      .then((res) => res.json())
      .then((data) => !cancelled && setDots(new Set<string>(data.dates ?? [])))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [days, refresh]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setMessage(null);
    try {
      const res = await apiFetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "發生錯誤");
      const added: Entry[] = data.entries;
      const dates = [...new Set(added.map((x) => x.date))];
      // 全部落在同一天且在日期列範圍內 → 直接跳到那天
      if (dates.length === 1 && days.includes(dates[0])) setSelected(dates[0]);
      setMessage({
        kind: "ok",
        text:
          dates.length === 1
            ? `已新增 ${added.length} 筆（${dates[0]}）`
            : `已新增 ${added.length} 筆，分布在 ${dates.length} 個日期`,
      });
      setText("");
      setRefresh((n) => n + 1);
    } catch (err) {
      setMessage({ kind: "err", text: err instanceof Error ? err.message : "發生錯誤" });
    } finally {
      setSending(false);
    }
  }

  function afterChange(text: string) {
    setEditing(null);
    setMessage({ kind: "ok", text });
    setRefresh((n) => n + 1);
  }

  // day 與目前選中日期不同 → 還在載入
  const loading = !loadError && day?.date !== selected;
  const [y, m] = selected.split("-");

  return (
    <>
      <header className="px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">
            {y} 年 {Number(m)} 月
          </h1>
          <button
            onClick={() => setSelected(today)}
            disabled={selected === today}
            className="rounded-full bg-card px-4 py-1.5 text-sm font-medium text-accent shadow-soft disabled:opacity-40"
          >
            回到今天
          </button>
        </div>
      </header>
      <DateStrip days={days} selected={selected} today={today} dots={dots} onSelect={setSelected} />

      <div className="px-4 pt-4">
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-card p-4 shadow-soft">
            <p className="text-xs text-subtle">當日支出</p>
            <p className="mt-1 text-xl font-bold text-expense">{loading ? "—" : fmt(day?.expense ?? 0)}</p>
          </div>
          <div className="rounded-3xl bg-card p-4 shadow-soft">
            <p className="text-xs text-subtle">當日收入</p>
            <p className="mt-1 text-xl font-bold text-income">{loading ? "—" : fmt(day?.income ?? 0)}</p>
          </div>
        </div>
        <p className="mb-2 text-right text-[11px] text-subtle">幣別：TWD</p>

        {loadError && <p className="py-6 text-center text-expense">{loadError}</p>}
        {!loadError && !loading && day?.entries.length === 0 && (
          <div className="py-12 text-center text-subtle">
            <p className="mb-1 text-3xl">📝</p>
            <p className="text-sm">這天還沒有記帳</p>
            <p className="text-xs">在下方輸入，例如「午餐拉麵 180」</p>
          </div>
        )}
        {!loading && day && day.entries.length > 0 && (
          <ul className="flex flex-col gap-2">
            {day.entries.map((en) => {
              const meta = categoryMeta(en.category);
              const income = en.category === "收入";
              const mine = en.userId === currentUserId;
              const row = (
                <>
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
                    style={{ backgroundColor: `${meta.color}26` }}
                  >
                    {meta.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{en.note || en.analysis}</span>
                    <span className="block truncate text-xs text-subtle">
                      {en.category} · 👤 {en.userName}
                      {mine && "（我）"}
                    </span>
                  </span>
                  <span className={`shrink-0 font-semibold ${income ? "text-income" : "text-foreground"}`}>
                    {en.amount === null ? "—" : `${income ? "+" : "-"}${fmt(en.amount)}`}
                  </span>
                </>
              );
              const box = "flex w-full items-center gap-3 rounded-2xl bg-card p-3.5 text-left shadow-soft";
              // 只有自己記的帳可以點開修改
              return (
                <li key={en.id}>
                  {mine ? (
                    <button type="button" onClick={() => setEditing(en)} className={box}>
                      {row}
                      <span aria-hidden className="shrink-0 text-subtle">›</span>
                    </button>
                  ) : (
                    <div className={box}>{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 固定在底部分頁列上方的輸入列 */}
      <div className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-1/2 w-full max-w-md -translate-x-1/2 bg-gradient-to-t from-background via-background to-transparent px-4 pt-4 pb-2">
        {message && (
          <p className={`mb-1 px-1 text-xs ${message.kind === "ok" ? "text-income" : "text-expense"}`}>
            {message.text}
          </p>
        )}
        <form onSubmit={submit} className="flex items-end gap-2 rounded-3xl bg-card p-2 shadow-soft ring-1 ring-line">
          {/* text-base(16px)：避免 iPhone 聚焦輸入框時自動放大畫面 */}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            rows={1}
            placeholder="輸入記帳，例如：午餐拉麵 180"
            className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-base outline-none placeholder:text-subtle"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="送出"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-lg text-white disabled:opacity-40"
          >
            {sending ? "…" : "↑"}
          </button>
        </form>
      </div>

      {editing && (
        <EntrySheet
          entry={editing}
          onClose={closeSheet}
          onSaved={(date) => {
            if (days.includes(date)) setSelected(date);
            afterChange(`已更新（${date}）`);
          }}
          onDeleted={() => afterChange("已刪除")}
        />
      )}
    </>
  );
}
