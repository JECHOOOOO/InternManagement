"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  Clock,
  Mail,
  QrCode,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { AccessibleModal } from "@/components/AccessibleModal";
import { QrCodeGraphic } from "@/components/inventory/QrCodeGraphic";
import { useInternApp } from "@/context/InternAppContext";
import {
  getCurrentInventoryReminderSlot,
  getNextInventoryReminderSlot,
  getReminderSlotLabel,
  getUnreturnedItemsForAccount,
  INVENTORY_REMINDER_SLOTS,
} from "@/lib/inventoryStore";
import type {
  InventoryBorrowRecord,
  InventoryEmailLog,
} from "@/types/intern";

interface InventoryReminderPanelProps {
  className?: string;
}

export function InventoryReminderPanel({
  className = "",
}: InventoryReminderPanelProps) {
  const {
    state,
    returnInventoryByQr,
    triggerInventoryReminderSlot,
    snoozeInventoryReminder,
    sendUnreportedInventoryEmail,
  } = useInternApp();

  const [returnRecord, setReturnRecord] =
    useState<InventoryBorrowRecord | null>(null);
  const [returnQrInput, setReturnQrInput] = useState("");
  const [returnPhotoUrl, setReturnPhotoUrl] = useState<string | null>(null);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<InventoryEmailLog | null>(
    null
  );

  const allBorrowed = useMemo(
    () => state.inventory.records.filter((rec) => rec.status === "borrowed"),
    [state.inventory.records]
  );

  const myUnreturned = useMemo(
    () => getUnreturnedItemsForAccount(state.inventory, state.accountId),
    [state.inventory, state.accountId]
  );

  const activeSlot = state.inventory.activeReminderSlot;
  const activeSlotLabel = activeSlot ? getReminderSlotLabel(activeSlot) : null;
  const nextSlot = activeSlot ? getNextInventoryReminderSlot(activeSlot) : null;
  const nextSlotLabel = nextSlot ? getReminderSlotLabel(nextSlot) : null;

  // Auto-trigger 4:00 PM, 4:15 PM, 4:30 PM, 4:45 PM reminder slots based on local clock
  useEffect(() => {
    if (myUnreturned.length === 0) return;
    const checkSchedule = () => {
      const dueSlot = getCurrentInventoryReminderSlot();
      if (!dueSlot) return;
      const slotOrder = INVENTORY_REMINDER_SLOTS.map((s) => s.id);
      const currentIdx = activeSlot ? slotOrder.indexOf(activeSlot) : -1;
      const dueIdx = slotOrder.indexOf(dueSlot);
      if (dueIdx > currentIdx) {
        triggerInventoryReminderSlot(dueSlot);
      }
    };
    checkSchedule();
    const intervalId = window.setInterval(checkSchedule, 30_000);
    return () => window.clearInterval(intervalId);
  }, [myUnreturned.length, activeSlot, triggerInventoryReminderSlot]);

  const openReturnForRecord = (record: InventoryBorrowRecord) => {
    setReturnRecord(record);
    setReturnQrInput("");
    setReturnPhotoUrl(null);
    setReturnError(null);
  };

  const handlePhotoUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onSuccess: (url: string) => void,
    onError: (msg: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onError("Pumili lamang ng image file (JPG, PNG, o WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onSuccess(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnRecord) return;
    if (!returnQrInput.trim()) {
      setReturnError(`I-scan muna ang QR code ng ${returnRecord.qrCode}.`);
      return;
    }
    if (!returnPhotoUrl) {
      setReturnError(
        "Kumuha muna ng picture ng storage para makumpirma na naibalik na ang item."
      );
      return;
    }
    const res = returnInventoryByQr(
      returnQrInput.trim(),
      returnPhotoUrl,
      returnRecord.id
    );
    if (!res.ok) {
      setReturnError(res.error ?? "Hindi ma-verify ang QR code.");
      return;
    }
    setReturnRecord(null);
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* ACTIVE 4:00 / 4:15 / 4:30 / 4:45 PM ASH-AI RETURN NOTIF */}
      {myUnreturned.length > 0 && activeSlot ? (
        <section
          role="alert"
          className="rounded-2xl border border-[var(--border-amber)] bg-[var(--callout-amber-bg)] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <BellRing
                className="mt-0.5 size-5 shrink-0 text-[var(--accent-amber)]"
                aria-hidden="true"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-[0.65rem] font-extrabold text-[var(--accent-amber)] uppercase">
                    {activeSlotLabel} Ash-Ai Notif
                  </span>
                  {activeSlot === "16:45" ? (
                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[0.65rem] font-bold text-red-400">
                      Final Reminder · Auto-Email Active
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-[var(--accent-amber)]">
                  Dapat nang ibalik ang item na kinuha mo!
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--callout-amber-text)]">
                  {activeSlot === "16:45"
                    ? `Final check-in (${activeSlotLabel}). Nag-send na rin ang Ash-Ai ng auto-email reminder sa ${state.profile.email}.`
                    : `Paalala ng Ash-Ai tuwing 4:00, 4:15, 4:30, at 4:45 PM hanggang maibalik ang item sa tamang QR storage.`}
                </p>
              </div>
            </div>

            {/* Quick Simulate Schedule Switcher inside Active Notif */}
            <div className="flex flex-wrap items-center gap-1.5">
              {INVENTORY_REMINDER_SLOTS.map((slot) => {
                const isActive = activeSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => triggerInventoryReminderSlot(slot.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[0.7rem] font-bold transition ${
                      isActive
                        ? "border-[var(--accent-amber)] bg-[var(--accent-amber)] text-[#07100e]"
                        : "border-[var(--border-amber)] bg-[var(--bg-card)] text-[var(--accent-amber)] hover:bg-[var(--accent-amber-soft)]"
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => triggerInventoryReminderSlot(null)}
                className="rounded-lg px-2 py-1 text-[0.68rem] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Hide
              </button>
            </div>
          </div>

          <ul className="mt-3 space-y-2.5">
            {myUnreturned.map((rec) => {
              const snoozedForSlot = (
                state.inventory.snoozedSlotsByRecord[rec.id] ?? []
              ).includes(activeSlot);

              return (
                <li
                  key={rec.id}
                  className="rounded-xl border border-[var(--border-amber)] bg-[var(--bg-card)] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rec.photoDataUrl}
                        alt={`Storage photo for ${rec.itemName}`}
                        className="size-11 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {rec.itemName}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {rec.storageName} · {rec.drawerLabel} ·{" "}
                          <span className="font-mono text-[var(--accent-teal)]">
                            {rec.qrCode}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {!snoozedForSlot ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3.5 py-2.5">
                      <p className="text-xs font-bold text-[var(--text-primary)]">
                        Tapos ka na bang gamitin ito?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openReturnForRecord(rec)}
                          className="ashai-tap-target inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent-teal)] px-4 py-1.5 text-xs font-extrabold text-[var(--accent-teal-ink)] transition hover:bg-[var(--accent-teal-hover)]"
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          <span>Oo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            snoozeInventoryReminder(rec.id, activeSlot)
                          }
                          className="ashai-tap-target inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-control)] bg-[var(--bg-card)] px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent-amber)] hover:text-[var(--accent-amber)]"
                        >
                          <Clock className="size-3.5" aria-hidden="true" />
                          <span>Hindi</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3.5 py-2 text-xs">
                      <span className="text-[var(--text-secondary)]">
                        Sagot sa {activeSlotLabel}:{" "}
                        <strong className="text-[var(--accent-amber)]">
                          Hindi pa tapos
                        </strong>
                        {nextSlotLabel
                          ? ` · Magno-notify ulit sa ${nextSlotLabel}.`
                          : " · Final check-in — ibalik agad bago mag-out."}
                      </span>
                      <button
                        type="button"
                        onClick={() => openReturnForRecord(rec)}
                        className="font-bold text-[var(--accent-teal)] hover:underline"
                      >
                        Ibalik ngayon
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* ACCOUNTABILITY, ESCALATION & ADMIN/EMAIL LOGS ROW */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          {/* Shared Borrowed Items Board (Visible to ALL interns) + 4:00–4:45 PM Simulation */}
          <section
            aria-labelledby="all-borrowed-heading"
            className="ashai-card rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-card)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="all-borrowed-heading"
                  className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--accent-teal)] uppercase"
                >
                  Mga Hiniram Ngayon (Lahat ng Interns) · {allBorrowed.length}
                </h2>
                <p className="mt-0.5 text-[0.7rem] text-[var(--text-muted)]">
                  Makikita ng lahat ng interns kung ano ang hiniram at kung sino ang may hawak.
                </p>
              </div>
              <Link
                href="/stock-count?tab=scanner"
                className="text-[0.7rem] font-semibold text-[var(--accent-teal)] hover:underline"
              >
                Open Scanner →
              </Link>
            </div>

            {/* Always-available Simulate 4:00, 4:15, 4:30, 4:45 PM controls */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-2">
              <span className="px-1.5 text-[0.65rem] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Simulate Notif:
              </span>
              {INVENTORY_REMINDER_SLOTS.map((slot) => {
                const isActive = activeSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => triggerInventoryReminderSlot(slot.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[0.7rem] font-bold transition ${
                      isActive
                        ? "border-[var(--border-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                        : "border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
              {activeSlot ? (
                <button
                  type="button"
                  onClick={() => triggerInventoryReminderSlot(null)}
                  className="rounded-lg px-2 py-1 text-[0.68rem] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Hide
                </button>
              ) : null}
            </div>

            {allBorrowed.length === 0 ? (
              <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3.5 py-4 text-center text-xs text-[var(--text-muted)]">
                Wala pang hiniram na item ngayon. Pumunta sa{" "}
                <Link
                  href="/stock-count?tab=locations"
                  className="font-semibold text-[var(--accent-teal)] hover:underline"
                >
                  Locations / Scanner
                </Link>{" "}
                para kumuha ng item, tapos i-click ang 4:00 / 4:15 / 4:30 / 4:45 PM simulate buttons.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {allBorrowed.map((rec) => {
                  const isMine = rec.borrowerAccountId === state.accountId;
                  return (
                    <li
                      key={rec.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={rec.photoDataUrl}
                          alt={`Storage photo for ${rec.itemName}`}
                          className="size-12 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                              {rec.itemName}
                            </p>
                            <span className="rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[0.62rem] font-bold text-[var(--accent-amber)]">
                              Hiram ni {rec.borrowerName}
                              {isMine ? " (Ikaw)" : ""}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                            {rec.storageName} · {rec.drawerLabel} ·{" "}
                            <span className="font-mono text-[var(--accent-teal)]">
                              {rec.qrCode}
                            </span>
                          </p>
                          <p className="text-[0.7rem] text-[var(--text-muted)]">
                            Kinuha: {rec.borrowedAtLabel}
                          </p>
                        </div>
                      </div>

                      {isMine ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => sendUnreportedInventoryEmail(rec.id)}
                            className="ashai-tap-target inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-amber)] transition hover:opacity-90"
                          >
                            <Mail className="size-3.5" aria-hidden="true" />
                            <span>Send Email Alert</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openReturnForRecord(rec)}
                            className="ashai-tap-target inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-teal)] px-3.5 py-2 text-xs font-extrabold text-[var(--accent-teal-ink)] transition hover:bg-[var(--accent-teal-hover)]"
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            <span>Ibalik (QR + Pic)</span>
                          </button>
                        </div>
                      ) : (
                        <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[0.7rem] font-semibold text-[var(--text-muted)]">
                          Nasa kay {rec.borrowerName}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="escalation-policy-heading"
            className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className="size-4 text-[var(--accent-amber)]"
                  aria-hidden="true"
                />
                <h2
                  id="escalation-policy-heading"
                  className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase"
                >
                  Kapag hindi na-report o naibalik ang kinuha
                </h2>
              </div>
              <Link
                href="/more"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-2.5 py-0.5 text-[0.7rem] font-medium text-[var(--text-secondary)] hover:border-[var(--border-teal)] hover:text-[var(--accent-teal)]"
              >
                <Mail
                  className="size-3 text-[var(--accent-teal)]"
                  aria-hidden="true"
                />
                <span>{state.profile.email}</span>
              </Link>
            </div>

            <ol className="mt-3 space-y-2 text-xs">
              <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3">
                <strong className="text-[var(--text-primary)]">
                  1. 4:00, 4:15, 4:30 &amp; 4:45 PM App Reminder
                </strong>{" "}
                — Magno-notify ang Ash-Ai na ibalik na ang item na may tanong na{" "}
                <em>&ldquo;Tapos ka na bang gamitin ito?&rdquo;</em> (
                <strong>Oo</strong> / <strong>Hindi</strong>).
              </li>
              <li className="rounded-xl border border-[var(--border-amber)] bg-[var(--callout-amber-bg)] p-3 text-[var(--callout-amber-text)]">
                <strong className="text-[var(--accent-amber)]">
                  2. Auto-Email sa Account Email
                </strong>{" "}
                — Kapag hindi pa rin naibalik pagsapit ng 4:45 PM, mag-e-email
                ang Ash-Ai system direkta sa email ng specific na account kasama
                ang item, QR, at storage photo.
              </li>
              <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3">
                <strong className="text-[var(--text-primary)]">
                  3. Admin Escalation Flag
                </strong>{" "}
                — Mare-record sa Ash-Ai Admin Log bilang Unreported / Overdue
                Stock.
              </li>
            </ol>
          </section>
        </div>

        <div className="space-y-4">
          <section
            aria-labelledby="email-alerts-heading"
            className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <h2
                id="email-alerts-heading"
                className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase"
              >
                System Email Alerts (Auto-Sent)
              </h2>
              <span className="rounded-full bg-[var(--accent-amber-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent-amber)]">
                {state.inventory.emailLogs.length}
              </span>
            </div>

            {state.inventory.emailLogs.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                Wala pang naipapadalang overdue email alert.
              </p>
            ) : (
              <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                {state.inventory.emailLogs.map((email) => (
                  <li
                    key={email.id}
                    className="rounded-xl border border-[var(--border-amber)] bg-[var(--bg-card-inner)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[0.65rem] font-bold text-[var(--accent-amber)] uppercase">
                        <Mail className="size-3" aria-hidden="true" />
                        Email Sent
                      </span>
                      <span className="text-[0.68rem] text-[var(--text-muted)]">
                        {email.sentAtLabel}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-[var(--text-primary)]">
                      To: {email.toEmail}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                      {email.subject}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedEmail(email)}
                      className="mt-1.5 text-xs font-bold text-[var(--accent-teal)] hover:underline"
                    >
                      View email details
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="admin-notif-heading"
            className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <h2
                id="admin-notif-heading"
                className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase"
              >
                Ash-Ai Admin Notifications
              </h2>
              <span className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-xs font-bold text-[var(--accent-teal)]">
                {state.inventory.adminNotifications.length}
              </span>
            </div>

            {state.inventory.adminNotifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                Wala pang inventory activity ngayon.
              </p>
            ) : (
              <ul className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {state.inventory.adminNotifications.map((notif) => (
                  <li
                    key={notif.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase ${
                          notif.type === "return"
                            ? "bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]"
                            : "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                        }`}
                      >
                        {notif.type === "return" ? (
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                        ) : (
                          <Bell className="size-3" aria-hidden="true" />
                        )}
                        {notif.type === "return"
                          ? "Naibalik"
                          : notif.type === "reminder"
                            ? "Reminder / Alert"
                            : "Kinuha"}
                      </span>
                      <span className="text-[0.68rem] text-[var(--text-muted)]">
                        {notif.timeLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                      {notif.message}
                    </p>
                    <p className="mt-0.5 font-mono text-[0.68rem] text-[var(--text-muted)]">
                      QR: {notif.qrCode}
                    </p>
                    {notif.photoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={notif.photoDataUrl}
                        alt="Storage proof photo"
                        className="mt-2 max-h-32 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* RETURN MODAL: Scan QR + Storage Picture */}
      <AccessibleModal
        open={Boolean(returnRecord)}
        onClose={() => setReturnRecord(null)}
        titleId="home-return-modal-title"
        title={
          returnRecord
            ? `Ibalik ang ${returnRecord.itemName}`
            : "Ibalik ang item"
        }
        subtitle={
          returnRecord
            ? `I-scan ulit ang QR (${returnRecord.qrCode}) at mag-picture ng storage.`
            : undefined
        }
      >
        {returnRecord ? (
          <form onSubmit={handleConfirmReturn} className="space-y-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                1. I-scan ulit ang QR code ng lalagyan
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <QrCodeGraphic
                  value={returnRecord.qrCode}
                  size={68}
                  className="shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Expected QR:{" "}
                    <span className="font-mono font-bold text-[var(--accent-teal)]">
                      {returnRecord.qrCode}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnQrInput(returnRecord.qrCode);
                      setReturnError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent-teal)] hover:opacity-90"
                  >
                    <QrCode className="size-3.5" aria-hidden="true" />
                    <span>Simulate QR Scan</span>
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={returnQrInput}
                onChange={(e) => {
                  setReturnQrInput(e.target.value);
                  setReturnError(null);
                }}
                placeholder={`I-type o i-scan: ${returnRecord.qrCode}`}
                className="ashai-control mt-3 font-mono text-xs uppercase"
              />
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                2. Picture ng storage (pagkabalik ng item)
              </p>
              <label className="ashai-tap-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent-teal)] px-4 py-2.5 text-xs font-extrabold tracking-wide text-[var(--accent-teal-ink)] uppercase transition hover:bg-[var(--accent-teal-hover)]">
                <Camera className="size-4" aria-hidden="true" />
                <span>
                  {returnPhotoUrl
                    ? "Retake return picture"
                    : "Take a picture ng storage"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) =>
                    handlePhotoUpload(
                      e,
                      (url) => {
                        setReturnPhotoUrl(url);
                        setReturnError(null);
                      },
                      setReturnError
                    )
                  }
                  className="sr-only"
                />
              </label>

              {returnPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={returnPhotoUrl}
                  alt="Storage return proof preview"
                  className="max-h-48 w-full rounded-xl border border-[var(--border-subtle)] object-cover"
                />
              ) : null}
            </div>

            {returnError ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-danger)]"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{returnError}</span>
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReturnRecord(null)}
                className="ashai-tap-target rounded-xl border border-[var(--border-control)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-sm font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
              >
                Confirm Return
              </button>
            </div>
          </form>
        ) : null}
      </AccessibleModal>

      {/* EMAIL PREVIEW MODAL */}
      <AccessibleModal
        open={Boolean(selectedEmail)}
        onClose={() => setSelectedEmail(null)}
        titleId="home-email-modal-title"
        title="System Auto-Email Alert"
        subtitle="Awtomatikong ipinadala ng Ash-Ai sa email ng specific na account"
      >
        {selectedEmail ? (
          <div className="space-y-3 text-xs">
            <div className="space-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3">
              <p>
                <span className="text-[var(--text-muted)]">From:</span>{" "}
                <strong className="text-[var(--text-primary)]">
                  Ash-Ai Inventory System &lt;no-reply@ashai-ph.com&gt;
                </strong>
              </p>
              <p>
                <span className="text-[var(--text-muted)]">To:</span>{" "}
                <strong className="text-[var(--accent-teal)]">
                  {selectedEmail.toEmail}
                </strong>
              </p>
              <p>
                <span className="text-[var(--text-muted)]">Subject:</span>{" "}
                <strong className="text-[var(--text-primary)]">
                  {selectedEmail.subject}
                </strong>
              </p>
              <p>
                <span className="text-[var(--text-muted)]">Sent:</span>{" "}
                <span className="text-[var(--text-secondary)]">
                  {selectedEmail.sentAtLabel}
                </span>
              </p>
            </div>

            <pre className="whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5 font-sans text-xs leading-relaxed text-[var(--text-primary)]">
              {selectedEmail.body}
            </pre>

            {selectedEmail.photoDataUrl ? (
              <div>
                <p className="mb-1.5 text-[0.7rem] font-semibold text-[var(--text-muted)]">
                  Attached Storage Photo:
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedEmail.photoDataUrl}
                  alt="Attached storage photo"
                  className="max-h-48 w-full rounded-xl border border-[var(--border-subtle)] object-cover"
                />
              </div>
            ) : null}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedEmail(null)}
                className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </AccessibleModal>
    </div>
  );
}
