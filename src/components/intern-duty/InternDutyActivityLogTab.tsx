"use client";

import { useMemo, useState } from "react";
import { AccessibleModal } from "@/components/AccessibleModal";
import { useInternApp } from "@/context/InternAppContext";
import { DEMO_ACCOUNTS } from "@/data/demoData";
import type { InventoryBorrowRecord } from "@/types/intern";

interface InternActivityRow {
  accountId: string;
  fullName: string;
  cleaned: number;
  lastCleaned: string;
  borrowed: number;
  returned: number;
  restocked: number;
  currentlyHolding: InventoryBorrowRecord[];
  lastActivity: string;
}

export function InternDutyActivityLogTab() {
  const { state } = useInternApp();
  const [selectedHoldingRow, setSelectedHoldingRow] =
    useState<InternActivityRow | null>(null);

  const rows = useMemo<InternActivityRow[]>(() => {
    return DEMO_ACCOUNTS.map((acc) => {
      const cleanedCount =
        (state.cleaningRoster.totalCleaningsByAccount[acc.id] ?? 0) +
        (state.cleaningRoster.completedTodayByAccount[acc.id] ? 1 : 0);

      const completedToday = state.cleaningRoster.completedTodayByAccount[acc.id];
      const lastCleaned = completedToday
        ? `Today · ${completedToday.completedAtLabel}`
        : cleanedCount > 0
          ? `Day ${Math.max(1, state.cleaningRoster.dayNumber - 1)}`
          : "—";

      const accBorrows = state.inventory.records.filter(
        (rec) => rec.borrowerAccountId === acc.id
      );
      const borrowedCount = accBorrows.length;
      const returnedCount = accBorrows.filter(
        (rec) => rec.status === "returned"
      ).length;
      const holding = accBorrows.filter((rec) => rec.status === "borrowed");

      const accRestocks = state.inventory.restockRecords.filter(
        (rec) => rec.restockedByAccountId === acc.id
      );
      const restockedCount = accRestocks.length;

      // Latest activity time label from borrow, return, or restock
      const latestBorrowOrReturn = accBorrows[0];
      const latestRestock = accRestocks[0];
      let lastActivity = "—";
      if (latestBorrowOrReturn && latestRestock) {
        lastActivity =
          latestBorrowOrReturn.returnedAtLabel ??
          latestBorrowOrReturn.borrowedAtLabel;
      } else if (latestBorrowOrReturn) {
        lastActivity =
          latestBorrowOrReturn.returnedAtLabel ??
          latestBorrowOrReturn.borrowedAtLabel;
      } else if (latestRestock) {
        lastActivity = latestRestock.restockedAtLabel;
      }

      return {
        accountId: acc.id,
        fullName: acc.profile.fullName,
        cleaned: cleanedCount,
        lastCleaned,
        borrowed: borrowedCount,
        returned: returnedCount,
        restocked: restockedCount,
        currentlyHolding: holding,
        lastActivity,
      };
    });
  }, [state.cleaningRoster, state.inventory]);

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="activity-log-heading"
        className="ashai-card overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
      >
        <div className="border-b border-[var(--border-subtle)] px-5 py-4">
          <h2
            id="activity-log-heading"
            className="text-sm font-extrabold text-[var(--text-primary)]"
          >
            Turns per Intern
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Kumpletong tala ng cleaning, borrow, return, at restock ng bawat
            intern. Pindutin ang naka-highlight na numero sa{" "}
            <strong>Currently holding</strong> para makita ang eksaktong item at
            locker.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-card-inner)] text-[0.7rem] font-bold text-[var(--text-secondary)]">
                <th className="px-4 py-3">Intern</th>
                <th className="px-3 py-3 text-center">Cleaned</th>
                <th className="px-3 py-3">Last cleaned</th>
                <th className="px-3 py-3 text-center">Borrowed</th>
                <th className="px-3 py-3 text-center">Returned</th>
                <th className="px-3 py-3 text-center">Restocked</th>
                <th className="px-3 py-3 text-center">Currently holding</th>
                <th className="px-4 py-3">Last activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((row) => {
                const holdingCount = row.currentlyHolding.length;
                const isCurrentUser = row.accountId === state.accountId;

                return (
                  <tr
                    key={row.accountId}
                    className={`transition hover:bg-[var(--bg-card-hover)] ${
                      isCurrentUser ? "bg-[var(--accent-teal-soft)]/30" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                      <span>{row.fullName}</span>
                      {isCurrentUser ? (
                        <span className="ml-1.5 rounded-full bg-[var(--accent-teal-soft)] px-2 py-0.5 text-[0.62rem] font-bold text-[var(--accent-teal)]">
                          Ikaw
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-[var(--text-primary)]">
                      {row.cleaned}
                    </td>
                    <td className="px-3 py-3 text-[var(--text-muted)]">
                      {row.lastCleaned}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-[var(--text-primary)]">
                      {row.borrowed}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-[var(--text-primary)]">
                      {row.returned}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-[var(--text-primary)]">
                      {row.restocked}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {holdingCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedHoldingRow(row)}
                          className="inline-flex min-w-8 items-center justify-center rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--accent-amber)] transition hover:opacity-85"
                        >
                          {holdingCount}
                        </button>
                      ) : (
                        <span className="text-[var(--text-muted)]">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {row.lastActivity}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* CURRENTLY HOLDING DETAILS MODAL */}
      <AccessibleModal
        open={Boolean(selectedHoldingRow)}
        onClose={() => setSelectedHoldingRow(null)}
        titleId="holding-details-title"
        title={
          selectedHoldingRow
            ? `Currently holding · ${selectedHoldingRow.fullName}`
            : "Currently holding"
        }
        subtitle="Mga eksaktong item at locker na hawak pa ng intern ngayon."
      >
        {selectedHoldingRow ? (
          <ul className="space-y-2.5">
            {selectedHoldingRow.currentlyHolding.map((rec) => (
              <li
                key={rec.id}
                className="rounded-xl border border-[var(--border-amber)] bg-[var(--bg-card-inner)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {rec.itemName}
                    {rec.quantity && rec.quantity > 1
                      ? ` (×${rec.quantity})`
                      : ""}
                  </p>
                  <span className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 font-mono text-[0.68rem] font-bold text-[var(--accent-amber)]">
                    {rec.qrCode}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {rec.storageName} · {rec.drawerLabel}
                </p>
                <p className="mt-0.5 text-[0.7rem] text-[var(--text-muted)]">
                  Hiniram noong: {rec.borrowedAtLabel}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </AccessibleModal>
    </div>
  );
}
