import {
  CLEANERS_PER_DAY,
  DEMO_ACCOUNTS,
  getTodayIsoDate,
  INITIAL_CLEANING_ROSTER,
} from "@/data/demoData";
import type {
  CleaningProofRecord,
  SharedCleaningRosterState,
} from "@/types/intern";

/**
 * Pure domain module for the hidden 3-interns-per-day 2:00 PM locked cleaning roster.
 * Invariant: strict level-by-level fairness (1-1-1 across all interns before any 2,
 * 2-2-2 before any 3, etc.). Attendance is collected before 2:00 PM and locked at 2:00 PM.
 */

export type DailyDutyRole = "cleaner" | "inventory_checker";

export interface TodayCleanerEntry {
  id: string;
  name: string;
  initials: string;
  done: boolean;
  role: DailyDutyRole;
}

export function isAtOrPast2Pm(now: Date = new Date()): boolean {
  return now.getHours() >= 14;
}

/**
 * Public view of today's 4 assigned duty interns (3 Cleaners + 1 Inventory Checker).
 * Intentionally excludes rotation counts, 1-1-1/2-2-2 tiers, and future schedules.
 */
export function getTodayCleaners(
  roster: SharedCleaningRosterState
): TodayCleanerEntry[] {
  return roster.assignedAccountIds.map((accountId, index) => {
    const account = DEMO_ACCOUNTS.find((acc) => acc.id === accountId);
    return {
      id: accountId,
      name: account?.profile.fullName ?? accountId,
      initials: account?.profile.initials ?? "IN",
      done: Boolean(roster.completedTodayByAccount[accountId]),
      role: index < 3 ? "cleaner" : "inventory_checker",
    };
  });
}

export function getTodayDutySplit(roster: SharedCleaningRosterState): {
  cleaners: TodayCleanerEntry[];
  inventoryChecker: TodayCleanerEntry | null;
} {
  const all = getTodayCleaners(roster);
  return {
    cleaners: all.filter((entry) => entry.role === "cleaner"),
    inventoryChecker:
      all.find((entry) => entry.role === "inventory_checker") ?? null,
  };
}

export function areAllAssignedDone(roster: SharedCleaningRosterState): boolean {
  return (
    roster.assignedAccountIds.length > 0 &&
    roster.assignedAccountIds.every((id) =>
      Boolean(roster.completedTodayByAccount[id])
    )
  );
}

export function pickNextCleaners(
  totalCleaningsByAccount: Record<string, number>,
  previousAssignedIds: string[],
  eligibleAccountIds?: string[]
): string[] {
  const previousSet = new Set(previousAssignedIds);
  const eligibleSet =
    eligibleAccountIds && eligibleAccountIds.length > 0
      ? new Set(eligibleAccountIds)
      : null;

  const sourceAccounts = eligibleSet
    ? DEMO_ACCOUNTS.filter((acc) => eligibleSet.has(acc.id))
    : DEMO_ACCOUNTS;

  const candidates = sourceAccounts.map((acc, index) => ({
    id: acc.id,
    count: totalCleaningsByAccount[acc.id] ?? 0,
    wasYesterday: previousSet.has(acc.id),
    index,
  }));

  // Strict 1-1-1 before 2-2-2 fairness: lowest count first, avoid repeating yesterday's cleaners
  candidates.sort((a, b) => {
    if (a.count !== b.count) return a.count - b.count;
    if (a.wasYesterday !== b.wasYesterday) return a.wasYesterday ? 1 : -1;
    return a.index - b.index;
  });

  return candidates.slice(0, CLEANERS_PER_DAY).map((c) => c.id);
}

export function lockCleanersAt2Pm(
  roster: SharedCleaningRosterState,
  options?: { fillDemoAttendancePool?: boolean }
): SharedCleaningRosterState {
  if (roster.lockedAt2Pm) {
    return roster;
  }

  const pool = [...roster.timedInTodayAccountIds];
  if (options?.fillDemoAttendancePool) {
    const suggested = pickNextCleaners(
      roster.totalCleaningsByAccount,
      roster.previousAssignedAccountIds
    );
    for (const id of suggested) {
      if (!pool.includes(id)) {
        pool.push(id);
      }
    }
  }

  const assignedAccountIds = pickNextCleaners(
    roster.totalCleaningsByAccount,
    roster.previousAssignedAccountIds,
    pool
  );

  return {
    ...roster,
    timedInTodayAccountIds: pool,
    assignedAccountIds,
    lockedAt2Pm: true,
  };
}

export function assignOnTimeInIfEligible(
  roster: SharedCleaningRosterState,
  accountId: string
): SharedCleaningRosterState {
  const timedInTodayAccountIds = roster.timedInTodayAccountIds.includes(accountId)
    ? roster.timedInTodayAccountIds
    : [...roster.timedInTodayAccountIds, accountId];

  // Before 2:00 PM: collect attendance only; reveal & lock happens at 2:00 PM
  if (!roster.lockedAt2Pm) {
    return {
      ...roster,
      timedInTodayAccountIds,
    };
  }

  // After 2:00 PM: locked roster stays intact unless fewer than 3 cleaners were available
  if (
    roster.assignedAccountIds.includes(accountId) ||
    roster.assignedAccountIds.length >= CLEANERS_PER_DAY
  ) {
    return {
      ...roster,
      timedInTodayAccountIds,
    };
  }

  return {
    ...roster,
    timedInTodayAccountIds,
    assignedAccountIds: [...roster.assignedAccountIds, accountId],
  };
}

export function recordCleaningProof(
  roster: SharedCleaningRosterState,
  accountId: string,
  proof: CleaningProofRecord
): SharedCleaningRosterState {
  if (!roster.assignedAccountIds.includes(accountId)) {
    return roster;
  }
  const alreadyDoneToday = Boolean(roster.completedTodayByAccount[accountId]);
  const prevCount = roster.totalCleaningsByAccount[accountId] ?? 0;

  return {
    ...roster,
    completedTodayByAccount: {
      ...roster.completedTodayByAccount,
      [accountId]: proof,
    },
    totalCleaningsByAccount: {
      ...roster.totalCleaningsByAccount,
      [accountId]: alreadyDoneToday ? prevCount : prevCount + 1,
    },
  };
}

export function removeCleaningProof(
  roster: SharedCleaningRosterState,
  accountId: string
): SharedCleaningRosterState {
  if (!roster.assignedAccountIds.includes(accountId)) {
    return roster;
  }
  const wasDone = Boolean(roster.completedTodayByAccount[accountId]);
  const nextCompleted = { ...roster.completedTodayByAccount };
  delete nextCompleted[accountId];
  const prevCount = roster.totalCleaningsByAccount[accountId] ?? 0;

  return {
    ...roster,
    completedTodayByAccount: nextCompleted,
    totalCleaningsByAccount: {
      ...roster.totalCleaningsByAccount,
      [accountId]: wasDone ? Math.max(0, prevCount - 1) : prevCount,
    },
  };
}

export function rollRosterToNextDay(
  roster: SharedCleaningRosterState
): SharedCleaningRosterState {
  // Credit today's assigned cleaners who haven't been incremented yet so they rotate cleanly
  const nextCounts: Record<string, number> = {
    ...roster.totalCleaningsByAccount,
  };
  for (const id of roster.assignedAccountIds) {
    if (!roster.completedTodayByAccount[id]) {
      nextCounts[id] = (nextCounts[id] ?? 0) + 1;
    }
  }

  return {
    ...roster,
    dayNumber: roster.dayNumber + 1,
    lockedAt2Pm: false,
    previousAssignedAccountIds: [...roster.assignedAccountIds],
    timedInTodayAccountIds: [],
    assignedAccountIds: [],
    completedTodayByAccount: {},
    totalCleaningsByAccount: nextCounts,
  };
}

export function normalizeRoster(
  parsed?: Partial<SharedCleaningRosterState>,
  todayIso: string = getTodayIsoDate()
): SharedCleaningRosterState {
  const baseCounts: Record<string, number> = {
    ...INITIAL_CLEANING_ROSTER.totalCleaningsByAccount,
  };
  const base: SharedCleaningRosterState = {
    dayNumber: INITIAL_CLEANING_ROSTER.dayNumber,
    lastCalendarDate: todayIso,
    lockedAt2Pm: INITIAL_CLEANING_ROSTER.lockedAt2Pm,
    previousAssignedAccountIds: [],
    timedInTodayAccountIds: [...INITIAL_CLEANING_ROSTER.timedInTodayAccountIds],
    assignedAccountIds: [...INITIAL_CLEANING_ROSTER.assignedAccountIds],
    completedTodayByAccount: {},
    totalCleaningsByAccount: baseCounts,
  };
  if (!parsed) return base;

  const validCounts: Record<string, number> = { ...baseCounts };
  if (parsed.totalCleaningsByAccount) {
    for (const acc of DEMO_ACCOUNTS) {
      const val = parsed.totalCleaningsByAccount[acc.id];
      if (typeof val === "number" && val >= 0) {
        validCounts[acc.id] = val;
      }
    }
  }

  const validTimedIn = Array.isArray(parsed.timedInTodayAccountIds)
    ? parsed.timedInTodayAccountIds.filter((id) =>
        DEMO_ACCOUNTS.some((acc) => acc.id === id)
      )
    : [];

  const validAssigned = Array.isArray(parsed.assignedAccountIds)
    ? parsed.assignedAccountIds.filter((id) =>
        DEMO_ACCOUNTS.some((acc) => acc.id === id)
      )
    : [];

  const validPrevAssigned = Array.isArray(parsed.previousAssignedAccountIds)
    ? parsed.previousAssignedAccountIds.filter((id) =>
        DEMO_ACCOUNTS.some((acc) => acc.id === id)
      )
    : [];

  const merged: SharedCleaningRosterState = {
    dayNumber:
      typeof parsed.dayNumber === "number" ? parsed.dayNumber : base.dayNumber,
    lastCalendarDate:
      typeof parsed.lastCalendarDate === "string"
        ? parsed.lastCalendarDate
        : todayIso,
    lockedAt2Pm: Boolean(parsed.lockedAt2Pm),
    previousAssignedAccountIds: validPrevAssigned,
    timedInTodayAccountIds: validTimedIn,
    assignedAccountIds: validAssigned,
    completedTodayByAccount:
      parsed.completedTodayByAccount &&
      typeof parsed.completedTodayByAccount === "object"
        ? parsed.completedTodayByAccount
        : {},
    totalCleaningsByAccount: validCounts,
  };

  if (merged.lastCalendarDate !== todayIso) {
    if (merged.assignedAccountIds.length === 0 || areAllAssignedDone(merged)) {
      return {
        ...rollRosterToNextDay(merged),
        lastCalendarDate: todayIso,
      };
    }
    return {
      ...merged,
      lastCalendarDate: todayIso,
    };
  }

  return merged;
}
