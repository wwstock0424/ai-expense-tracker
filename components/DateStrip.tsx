"use client";

import { useEffect, useRef } from "react";
import { weekdayZh } from "@/lib/date";

type Props = {
  days: string[]; // 由舊到新
  selected: string;
  today: string;
  dots: Set<string>; // 有記帳的日期
  onSelect: (date: string) => void;
};

export default function DateStrip({ days, selected, today, dots, onSelect }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // 選中的日期自動捲到中間
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`[data-date="${selected}"]`);
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [selected]);

  return (
    <div ref={ref} className="no-scrollbar flex snap-x gap-2 overflow-x-auto px-4 pt-1 pb-2">
      {days.map((d) => {
        const active = d === selected;
        const isToday = d === today;
        return (
          <button
            key={d}
            data-date={d}
            onClick={() => onSelect(d)}
            aria-pressed={active}
            aria-label={d}
            className={`flex h-[4.5rem] w-12 shrink-0 snap-center flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
              active ? "bg-accent text-white" : "bg-card text-foreground"
            }`}
          >
            <span className={`text-[11px] ${active ? "text-white/80" : "text-subtle"}`}>
              {isToday ? "今天" : `週${weekdayZh(d)}`}
            </span>
            <span className="text-lg font-semibold leading-none">{Number(d.slice(8))}</span>
            <span
              className={`h-1 w-1 rounded-full ${
                dots.has(d) ? (active ? "bg-white" : "bg-accent") : "bg-transparent"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
