"use client";

import { CheckCircle2, Sparkles } from "lucide-react";
import { getTodayCleaners } from "@/lib/cleaningRoster";
import type { SharedCleaningRosterState } from "@/types/intern";

interface TodayCleanersCardProps {
  roster: SharedCleaningRosterState;
  currentAccountId: string;
  className?: string;
}

export function TodayCleanersCard({
  roster,
  currentAccountId,
  className = "",
}: TodayCleanersCardProps) {
  const cleaners = getTodayCleaners(roster);

  return (
    <section
      aria-labelledby="today-cleaners-heading"
      className={`ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles
            className="size-3.5 text-[var(--accent-teal)]"
            aria-hidden="true"
          />
          <h2
            id="today-cleaners-heading"
            className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase"
          >
            Nakatakdang cleaners ngayon
          </h2>
        </div>
        <span className="text-[0.68rem] font-medium text-[var(--text-muted)]">
          4:30 PM
        </span>
      </div>

      {cleaners.length === 0 ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Wala pang nakatakdang cleaners ngayong araw.
        </p>
      ) : (
        <ul className="mt-2.5 flex flex-wrap items-center gap-2">
          {cleaners.map((cleaner) => {
            const isMe = cleaner.id === currentAccountId;
            return (
              <li
                key={cleaner.id}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  isMe
                    ? "border-[var(--border-teal)] bg-[var(--accent-teal-soft)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card-inner)] text-[var(--text-secondary)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[0.58rem] font-bold ${
                    isMe
                      ? "bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                      : "bg-[var(--bg-pill)] text-[var(--text-muted)]"
                  }`}
                >
                  {cleaner.initials}
                </span>
                <span className={isMe ? "font-semibold" : ""}>
                  {cleaner.name}
                </span>
                {isMe ? (
                  <span className="text-[0.65rem] font-semibold text-[var(--accent-teal)]">
                    (Ikaw)
                  </span>
                ) : null}
                {cleaner.done ? (
                  <CheckCircle2
                    className="size-3 text-[var(--accent-teal)]"
                    aria-label="Tapos na"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
