"use client";

import { useEffect, useState } from "react";
import { addMonths } from "@/lib/date";
import { categoryMeta, fmt } from "@/lib/categories";
import { apiFetch } from "@/lib/api";

type Row = { name: string; total: number; count: number; ratio: number };
type Stats = {
  key: string;
  expenseTotal: number;
  incomeTotal: number;
  categories: { category: string; total: number; count: number; ratio: number }[];
  incomeItems: Row[];
  months?: { month: number; expense: number; income: number }[];
};

// 收入明細（依備註分組）沒有固定類別顏色，輪流使用
const INCOME_COLORS = ["#12a594", "#0ea5e9", "#8b5cf6", "#f59e0b", "#ec4899", "#94a3b8"];

export default function StatsTab({ today }: { today: string }) {
  const thisMonth = today.slice(0, 7);
  const [mode, setMode] = useState<"month" | "year">("month");
  const [month, setMonth] = useState(thisMonth); // YYYY-MM
  const [year, setYear] = useState(Number(thisMonth.slice(0, 4)));
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"family" | "personal">("family");

  const period = mode === "month" ? `month=${month}` : `year=${year}`;
  const query = scope === "personal" ? `${period}&scope=me` : period;

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/stats?${query}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "讀取失敗");
        if (!cancelled) {
          setStats({ ...data, key: query });
          setError("");
        }
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "讀取失敗"));
    return () => {
      cancelled = true;
    };
  }, [query]);

  const loading = !error && stats?.key !== query;
  const canNext = mode === "month" ? month < thisMonth : year < Number(thisMonth.slice(0, 4));
  const label = mode === "month" ? `${month.slice(0, 4)} 年 ${Number(month.slice(5))} 月` : `${year} 年`;
  const isCurrent = mode === "month" ? month === thisMonth : year === Number(thisMonth.slice(0, 4));

  function shift(n: number) {
    if (mode === "month") setMonth((m) => addMonths(m, n));
    else setYear((y) => y + n);
  }

  const maxMonth = Math.max(1, ...(stats?.months ?? []).flatMap((x) => [x.expense, x.income]));

  // 明細列：支出用類別、收入用備註來源，統一成同一種格式
  const rows: (Row & { icon: string; color: string })[] = stats
    ? kind === "expense"
      ? stats.categories.map((c) => {
          const meta = categoryMeta(c.category);
          return { name: c.category, total: c.total, count: c.count, ratio: c.ratio, icon: meta.icon, color: meta.color };
        })
      : stats.incomeItems.map((r, i) => ({
          ...r,
          icon: "💰",
          color: INCOME_COLORS[i % INCOME_COLORS.length],
        }))
    : [];

  const balance = stats ? stats.incomeTotal - stats.expenseTotal : 0;

  return (
    <div className="px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 className="mb-3 text-2xl font-bold tracking-tight">統計</h1>

      <div className="mb-3 grid grid-cols-2 gap-6 border-b border-line">
        {(["family", "personal"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setScope(k)}
            aria-pressed={scope === k}
            className={`-mb-px border-b-2 py-2 text-base font-semibold ${
              scope === k ? "border-accent text-accent" : "border-transparent text-subtle"
            }`}
          >
            {k === "family" ? "全家" : "個人"}
          </button>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-2 rounded-full bg-card p-1 shadow-soft">
        {(["month", "year"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setMode(k)}
            className={`rounded-full py-2 text-sm font-medium transition-colors ${
              mode === k ? "bg-accent text-white" : "text-subtle"
            }`}
          >
            {k === "month" ? "月統計" : "年統計"}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => shift(-1)}
          aria-label="上一期"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-lg shadow-soft"
        >
          ‹
        </button>
        <div className="text-center">
          <p className="font-semibold">{label}</p>
          {isCurrent && <p className="text-[11px] text-subtle">{mode === "month" ? "本月至今" : "本年至今"}</p>}
        </div>
        <button
          onClick={() => shift(1)}
          disabled={!canNext}
          aria-label="下一期"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-lg shadow-soft disabled:opacity-30"
        >
          ›
        </button>
      </div>

      {error && <p className="py-6 text-center text-expense">{error}</p>}
      {loading && <p className="py-10 text-center text-sm text-subtle">載入中…</p>}

      {!loading && stats && (
        <>
          <div className="mb-4 rounded-3xl bg-accent p-5 text-white">
            <p className="text-sm text-white/80">結餘（收入 − 支出）</p>
            <p className="mt-1 text-3xl font-bold">
              {balance < 0 ? "-" : ""}
              {fmt(Math.abs(balance))}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/25 pt-3">
              <div>
                <p className="text-xs text-white/80">支出</p>
                <p className="text-lg font-semibold">{fmt(stats.expenseTotal)}</p>
              </div>
              <div>
                <p className="text-xs text-white/80">收入</p>
                <p className="text-lg font-semibold">{fmt(stats.incomeTotal)}</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-white/70">金額皆為 TWD</p>
          </div>

          {mode === "year" && stats.months && (
            <div className="mb-4 rounded-3xl bg-card p-4 shadow-soft">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold">每月收支</p>
                <div className="flex gap-3 text-[11px] text-subtle">
                  <span className="flex items-center gap-1">
                    <i className="inline-block h-2 w-2 rounded-sm bg-expense" />
                    支出
                  </span>
                  <span className="flex items-center gap-1">
                    <i className="inline-block h-2 w-2 rounded-sm bg-income" />
                    收入
                  </span>
                </div>
              </div>
              <div className="flex h-32 items-end gap-1">
                {stats.months.map((x) => (
                  <div key={x.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className="flex h-full w-full items-end justify-center gap-0.5">
                      <div
                        className="w-1/2 rounded-t bg-expense"
                        style={{ height: `${(x.expense / maxMonth) * 100}%`, minHeight: x.expense > 0 ? 3 : 0 }}
                        title={`${x.month} 月支出 ${fmt(x.expense)}`}
                      />
                      <div
                        className="w-1/2 rounded-t bg-income"
                        style={{ height: `${(x.income / maxMonth) * 100}%`, minHeight: x.income > 0 ? 3 : 0 }}
                        title={`${x.month} 月收入 ${fmt(x.income)}`}
                      />
                    </div>
                    <span className="text-[10px] text-subtle">{x.month}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-3xl bg-card p-4 shadow-soft">
            <div className="mb-4 grid grid-cols-2 rounded-full bg-background p-1">
              {(["expense", "income"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={`rounded-full py-1.5 text-sm font-medium transition-colors ${
                    kind === k ? "bg-card text-foreground shadow-sm" : "text-subtle"
                  }`}
                >
                  {k === "expense" ? "支出明細" : "收入明細"}
                </button>
              ))}
            </div>

            {rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-subtle">
                這段期間沒有{kind === "expense" ? "支出" : "收入"}記錄
              </p>
            ) : (
              <ul className="flex flex-col gap-4">
                {rows.map((c) => (
                  <li key={c.name}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span>{c.icon}</span>
                        <span className="truncate font-medium">{c.name}</span>
                        <span className="shrink-0 text-xs text-subtle">{c.count} 筆</span>
                      </span>
                      <span className="shrink-0">
                        <span className="font-semibold">{fmt(c.total)}</span>
                        <span className="ml-2 text-xs text-subtle">{c.ratio > 0 && c.ratio < 0.01 ? "<1" : Math.round(c.ratio * 100)}%</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-background">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(c.ratio * 100, 2)}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
