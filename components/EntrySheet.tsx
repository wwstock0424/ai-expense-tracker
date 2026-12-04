"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/categories";

export type EditableEntry = {
  id: string;
  amount: number | null;
  category: string;
  date: string;
  note: string;
  analysis: string;
};

const field = "w-full min-w-0 rounded-2xl bg-background px-4 py-3 text-base outline-none ring-1 ring-line focus:ring-accent";

// 從畫面下方彈出的編輯面板
export default function EntrySheet({
  entry,
  onClose,
  onSaved,
  onDeleted,
}: {
  entry: EditableEntry;
  onClose: () => void;
  onSaved: (date: string) => void;
  onDeleted: () => void;
}) {
  const [amount, setAmount] = useState(entry.amount === null ? "" : String(entry.amount));
  const [category, setCategory] = useState(Object.hasOwn(CATEGORIES, entry.category) ? entry.category : "其他");
  const [date, setDate] = useState(entry.date);
  const [note, setNote] = useState((entry.note || entry.analysis).slice(0, 100));
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function send(method: "PATCH" | "DELETE", done: () => void) {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/api/entries/${entry.id}`, {
        method,
        ...(method === "PATCH" && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: Number(amount), category, date, note }),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "發生錯誤");
      done();
    } catch (err) {
      setError(err instanceof Error ? err.message : "發生錯誤");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label="編輯記帳"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) send("PATCH", () => onSaved(date));
        }}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">編輯記帳</h2>
          <button type="button" onClick={onClose} disabled={busy} className="px-2 py-1 text-sm text-subtle">
            取消
          </button>
        </div>

        <label className="mb-3 block">
          <span className="mb-1 block text-xs text-subtle">金額（TWD）</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={field}
          />
        </label>
        <label className="mb-3 block">
          <span className="mb-1 block text-xs text-subtle">項目名稱</span>
          <input required maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
        </label>
        <label className="mb-3 block">
          <span className="mb-1 block text-xs text-subtle">日期</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>

        <p className="mb-1 text-xs text-subtle">類別</p>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {Object.entries(CATEGORIES).map(([name, meta]) => (
            <button
              key={name}
              type="button"
              onClick={() => setCategory(name)}
              aria-pressed={category === name}
              className={`min-h-11 rounded-2xl text-sm ring-1 ${
                category === name ? "bg-accent font-semibold text-white ring-accent" : "bg-background ring-line"
              }`}
            >
              {meta.icon} {name}
            </button>
          ))}
        </div>

        {error && <p className="mb-2 text-sm text-expense">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mb-2 min-h-12 w-full rounded-2xl bg-accent font-semibold text-white disabled:opacity-40"
        >
          儲存
        </button>

        {confirming ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="min-h-12 rounded-2xl bg-background font-semibold ring-1 ring-line"
            >
              保留
            </button>
            <button
              type="button"
              onClick={() => send("DELETE", onDeleted)}
              disabled={busy}
              className="min-h-12 rounded-2xl bg-expense font-semibold text-white disabled:opacity-40"
            >
              確定刪除
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy}
            className="min-h-12 w-full rounded-2xl font-semibold text-expense"
          >
            刪除這筆
          </button>
        )}
      </form>
    </div>
  );
}
