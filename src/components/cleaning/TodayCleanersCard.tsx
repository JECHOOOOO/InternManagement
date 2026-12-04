"use client";

import { useEffect, useState } from "react";
import {
  BellRing,
  Camera,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
} from "lucide-react";
import { getTodayCleaners, isAtOrPast2Pm } from "@/lib/cleaningRoster";
import type {
  CleaningDutyState,
  SharedCleaningRosterState,
} from "@/types/intern";

function isAtOrPast430Pm(): boolean {
  const now = new Date();
  return now.getHours() > 16 || (now.getHours() === 16 && now.getMinutes() >= 30);
}

interface TodayCleanersCardProps {
  timedIn: boolean;
  roster: SharedCleaningRosterState;
  cleaningDuty: CleaningDutyState;
  currentAccountId: string;
  onSimulate2PmLock: () => void;
  onTriggerReminder430: (active: boolean) => void;
  onSubmitProof: (
    photoDataUrl: string,
    photoFileName: string,
    note: string
  ) => void;
  onClearProof: () => void;
  className?: string;
}

export function TodayCleanersCard({
  timedIn,
  roster,
  cleaningDuty,
  currentAccountId,
  onSimulate2PmLock,
  onTriggerReminder430,
  onSubmitProof,
  onClearProof,
  className = "",
}: TodayCleanersCardProps) {
  const [photoError, setPhotoError] = useState<string | null>(null);

  const dutyEntries = getTodayCleaners(roster);
  const myEntryToday = dutyEntries.find(
    (entry) => entry.id === currentAccountId
  );
  const isAssignedToMeToday = Boolean(myEntryToday);
  const myProofToday = roster.completedTodayByAccount[currentAccountId];

  // Automatically lock & reveal at 2:00 PM if timed in and not yet locked
  useEffect(() => {
    if (!timedIn || roster.lockedAt2Pm) return;
    const check2Pm = () => {
      if (isAtOrPast2Pm() && !roster.lockedAt2Pm) {
        onSimulate2PmLock();
      }
    };
    check2Pm();
    const intervalId = window.setInterval(check2Pm, 30_000);
    return () => window.clearInterval(intervalId);
  }, [timedIn, roster.lockedAt2Pm, onSimulate2PmLock]);

  // Automatically trigger the 4:30 PM notification ONLY for timed-in interns assigned today
  useEffect(() => {
    if (!timedIn || !roster.lockedAt2Pm || !isAssignedToMeToday) return;
    const checkTime = () => {
      if (isAtOrPast430Pm() && !cleaningDuty.reminderTriggeredAt430) {
        onTriggerReminder430(true);
      }
    };
    checkTime();
    const intervalId = window.setInterval(checkTime, 30_000);
    return () => window.clearInterval(intervalId);
  }, [
    timedIn,
    roster.lockedAt2Pm,
    isAssignedToMeToday,
    cleaningDuty.reminderTriggeredAt430,
    onTriggerReminder430,
  ]);

  // Only reveal cleaner card right after the intern has timed in
  if (!timedIn) {
    return null;
  }

  const showNotifAndCamera =
    roster.lockedAt2Pm &&
    isAssignedToMeToday &&
    (cleaningDuty.reminderTriggeredAt430 || Boolean(myProofToday));

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Pumili lamang ng image file (JPG, PNG, o WebP).");
      return;
    }
    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onSubmitProof(reader.result, file.name || "cleaning-output.jpg", "");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <section
      id="paglilinis"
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
            Nakatakdang duty ngayon · 3 Cleaners &amp; 1 Checker
          </h2>
        </div>

        {!roster.lockedAt2Pm ? (
          <button
            type="button"
            onClick={onSimulate2PmLock}
            className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-2.5 py-0.5 text-[0.68rem] font-bold text-[var(--accent-teal)] transition hover:bg-[rgba(86,203,185,0.22)]"
          >
            <Clock className="size-3" aria-hidden="true" />
            <span>Simulate 2:00 PM</span>
          </button>
        ) : isAssignedToMeToday ? (
          <button
            type="button"
            onClick={() => onTriggerReminder430(!showNotifAndCamera)}
            className="min-h-7 rounded-lg border border-[var(--border-control)] bg-[var(--bg-card-inner)] px-2 py-0.5 text-[0.68rem] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
          >
            {showNotifAndCamera ? "Itago 4:30 PM" : "Simulate 4:30 PM"}
          </button>
        ) : null}
      </div>

      {!roster.lockedAt2Pm ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
          Kinokolekta pa ang attendance — magno-notify sa lahat ng interns
          pagsapit ng 2:00 PM kung sino ang 3 cleaners at 1 checker.
        </p>
      ) : dutyEntries.length === 0 ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Wala pang nakatakdang duty ngayong araw.
        </p>
      ) : (
        <div className="mt-2.5 space-y-2.5">
          {/* 2:00 PM Broadcast Notification to ALL interns */}
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-3 py-2 text-xs"
          >
            <BellRing
              className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-teal)]"
              aria-hidden="true"
            />
            <p className="leading-relaxed text-[var(--text-primary)]">
              <strong className="text-[var(--accent-teal)]">
                2:00 PM Notif (Para sa Lahat):
              </strong>{" "}
              Ito ang napiling <strong>3 Cleaners</strong> at{" "}
              <strong>1 Checker</strong> ngayong araw.
            </p>
          </div>

          <ul className="flex flex-wrap items-center gap-2">
            {dutyEntries.map((entry) => {
              const isMe = entry.id === currentAccountId;
              const isChecker = entry.role === "inventory_checker";
              return (
                <li
                  key={entry.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                    isMe
                      ? "border-[var(--border-teal)] bg-[var(--accent-teal-soft)] text-[var(--text-primary)]"
                      : isChecker
                        ? "border-[var(--border-amber)] bg-[var(--callout-amber-bg)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-card-inner)] text-[var(--text-secondary)]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[0.58rem] font-bold ${
                      isMe
                        ? "bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                        : isChecker
                          ? "bg-[var(--accent-amber)] text-[#07100e]"
                          : "bg-[var(--bg-pill)] text-[var(--text-muted)]"
                    }`}
                  >
                    {entry.initials}
                  </span>
                  <span className={isMe ? "font-semibold" : ""}>
                    {entry.name}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[0.6rem] font-bold ${
                      isChecker
                        ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                        : "bg-[var(--bg-pill)] text-[var(--text-muted)]"
                    }`}
                  >
                    {isChecker ? "Checker" : "Cleaner"}
                  </span>
                  {isMe ? (
                    <span className="text-[0.65rem] font-semibold text-[var(--accent-teal)]">
                      (Ikaw)
                    </span>
                  ) : null}
                  {entry.done ? (
                    <CheckCircle2
                      className="size-3 text-[var(--accent-teal)]"
                      aria-label="Tapos na"
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* 4:30 PM Notification + Take a Picture Verification (only when triggered at 4:30 PM or previewed) */}
      {showNotifAndCamera ? (
        <div className="mt-3 space-y-3 rounded-xl border border-[var(--border-amber)] bg-[var(--bg-card-inner)] p-3.5">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] p-2.5"
          >
            <BellRing
              className="mt-0.5 size-4 shrink-0 text-[var(--accent-amber)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--accent-amber)]">
                {myEntryToday?.role === "inventory_checker"
                  ? "Simulan na ang inventory check"
                  : "Simulan na maglinis"}
              </p>
              <p className="mt-0.5 text-[0.72rem] leading-relaxed text-[var(--text-secondary)]">
                {myEntryToday?.role === "inventory_checker"
                  ? "I-check ang mga gamit sa office lockers/shelves at kumuha ng picture pagkatapos."
                  : "Pagkatapos maglinis, kumuha ng picture para ma-check kung nakapaglinis na."}
              </p>
            </div>
          </div>

          {myProofToday ? (
            <div className="space-y-2.5 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-card)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-teal)]">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  Tapos na maglinis · {myProofToday.completedAtLabel}
                </span>
                <button
                  type="button"
                  onClick={onClearProof}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border-control)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Palitan
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={myProofToday.photoDataUrl}
                alt="Submitted cleaning output photo"
                className="max-h-56 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="ashai-tap-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent-teal)] px-4 py-2.5 text-xs font-extrabold tracking-wide text-[var(--accent-teal-ink)] uppercase transition hover:bg-[var(--accent-teal-hover)]">
                <Camera className="size-4" aria-hidden="true" />
                <span>Take a picture</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelect}
                  className="sr-only"
                />
              </label>

              {photoError ? (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[var(--accent-danger)]"
                >
                  {photoError}
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
