"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  AlertTriangle,
  ClipboardCheck,
  History,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { TodayCleanersCard } from "@/components/cleaning/TodayCleanersCard";
import { InternDutyActivityLogTab } from "@/components/intern-duty/InternDutyActivityLogTab";
import { InternDutyProblemTab } from "@/components/intern-duty/InternDutyProblemTab";
import { InternDutyToolsTab } from "@/components/intern-duty/InternDutyToolsTab";
import { useInternApp } from "@/context/InternAppContext";
import { DEMO_ACCOUNTS } from "@/data/demoData";

type InternDutyTab = "today" | "tools" | "activity-log" | "report-problem";

const DUTY_TABS: {
  id: InternDutyTab;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { id: "today", label: "Today", icon: Sparkles },
  { id: "tools", label: "Tools", icon: Wrench },
  { id: "activity-log", label: "Activity Log", icon: History },
  { id: "report-problem", label: "Report Problem", icon: AlertTriangle },
];

function InternDutyContent({ initialTab }: { initialTab: InternDutyTab }) {
  const {
    state,
    simulate2PmLock,
    triggerCleaningReminder430,
    submitCleaningProof,
    clearCleaningProof,
  } = useInternApp();

  const [activeTab, setActiveTab] = useState<InternDutyTab>(initialTab);

  // Pick Today's Checker (someone who is NOT in today's 3 assigned cleaners)
  const todaysChecker = useMemo(() => {
    const cleanerIds = new Set(state.cleaningRoster.assignedAccountIds);
    const eligible = DEMO_ACCOUNTS.filter((acc) => !cleanerIds.has(acc.id));
    if (eligible.length === 0) return DEMO_ACCOUNTS[0];
    const index = (state.cleaningRoster.dayNumber - 1) % eligible.length;
    return eligible[index];
  }, [state.cleaningRoster.assignedAccountIds, state.cleaningRoster.dayNumber]);

  const openProblemCount = useMemo(
    () =>
      state.inventory.problemReports.filter((r) => r.status !== "resolved")
        .length,
    [state.inventory.problemReports]
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <p className="text-[0.68rem] font-bold tracking-[0.16em] text-[var(--accent-teal)] uppercase">
          People
        </p>
        <h1 className="mt-0.5 text-[1.75rem] font-extrabold leading-tight tracking-tight text-[var(--text-primary)]">
          Intern Duty
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {activeTab === "today"
            ? "Para lang sa duty ngayong araw — Today's cleaners at Today's checker. Walang borrow, return, o restock dito."
            : activeTab === "tools"
              ? "Office tools (OF1–OF4) — read-only view hangga't hindi nakaka-scan ng QR ng locker."
              : activeTab === "activity-log"
                ? "Turns per intern table — kumpletong tala ng paglilinis, borrow, return, at restock."
                : "I-report kung may hindi naibalik, may nasira, o may nawalang gamit sa office."}
        </p>
      </div>

      {/* 4 Tabs: Today | Tools | Activity Log | Report Problem */}
      <div
        role="tablist"
        aria-label="Intern Duty tabs"
        className="flex flex-wrap items-center gap-2"
      >
        {DUTY_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                isActive
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
              }`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.id === "report-problem" && openProblemCount > 0 ? (
                <span className="rounded-full bg-[var(--accent-amber)] px-1.5 py-0.2 text-[0.62rem] font-extrabold text-[#07100e]">
                  {openProblemCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TODAY (Cleaners + Checker only — NO borrow/return/restock) */}
      {activeTab === "today" ? (
        <div className="space-y-4">
          {state.timedIn ? (
            <TodayCleanersCard
              timedIn={state.timedIn}
              roster={state.cleaningRoster}
              cleaningDuty={state.cleaningDuty}
              currentAccountId={state.accountId}
              onSimulate2PmLock={simulate2PmLock}
              onTriggerReminder430={triggerCleaningReminder430}
              onSubmitProof={submitCleaningProof}
              onClearProof={clearCleaningProof}
            />
          ) : (
            <section className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="size-4 text-[var(--accent-teal)]"
                  aria-hidden="true"
                />
                <h2 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  Today&apos;s Cleaners
                </h2>
              </div>
              <p className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                Hindi ka pa naka-time in ngayon.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                Mag-time in muna sa Oras para makasama sa 2:00 PM attendance
                pool at makita ang Today&apos;s Cleaners.
              </p>
              <Link
                href="/oras"
                className="ashai-tap-target mt-3 inline-flex items-center justify-center rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold tracking-wide text-[var(--accent-teal-ink)] uppercase transition hover:bg-[var(--accent-teal-hover)]"
              >
                Pumunta sa Oras para mag-Time In
              </Link>
            </section>
          )}

          {/* Today's Checker Card */}
          <section
            aria-labelledby="todays-checker-heading"
            className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="size-4 text-[var(--accent-teal)]"
                  aria-hidden="true"
                />
                <h2
                  id="todays-checker-heading"
                  className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase"
                >
                  Today&apos;s Checker
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal-soft)] px-2.5 py-0.5 text-[0.65rem] font-bold text-[var(--accent-teal)]">
                <ClipboardCheck className="size-3" aria-hidden="true" />
                <span>Cleanliness Checker</span>
              </span>
            </div>

            {state.cleaningRoster.lockedAt2Pm ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5">
                <div
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] text-xs font-extrabold text-[var(--accent-teal)]"
                >
                  {todaysChecker.profile.initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {todaysChecker.profile.fullName}
                    {todaysChecker.id === state.accountId ? (
                      <span className="ml-1.5 rounded-full bg-[var(--accent-teal-soft)] px-2 py-0.5 text-[0.62rem] font-bold text-[var(--accent-teal)]">
                        Ikaw
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Nakatakdang mag-check ng kalinisan pagkatapos maglinis ng
                    Today&apos;s Cleaners.
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-4 py-3 text-xs text-[var(--text-muted)]">
                Ilalabas ang Today&apos;s Checker kasabay ng 2:00 PM cleaners
                finalization.
              </p>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 2: TOOLS */}
      {activeTab === "tools" ? <InternDutyToolsTab /> : null}

      {/* TAB 3: ACTIVITY LOG */}
      {activeTab === "activity-log" ? <InternDutyActivityLogTab /> : null}

      {/* TAB 4: REPORT PROBLEM */}
      {activeTab === "report-problem" ? <InternDutyProblemTab /> : null}
    </div>
  );
}

function InternDutyWithParams() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const initialTab: InternDutyTab =
    tabParam === "tools"
      ? "tools"
      : tabParam === "activity-log"
        ? "activity-log"
        : tabParam === "report-problem"
          ? "report-problem"
          : "today";

  return <InternDutyContent key={initialTab} initialTab={initialTab} />;
}

export default function InternDutyPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-sm text-[var(--text-muted)]">
          Loading Intern Duty...
        </div>
      }
    >
      <InternDutyWithParams />
    </Suspense>
  );
}
