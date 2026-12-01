"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  Mail,
  Package,
  Printer,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldAlert,
} from "lucide-react";
import { AccessibleModal } from "@/components/AccessibleModal";
import { QrCodeGraphic } from "@/components/inventory/QrCodeGraphic";
import { useInternApp } from "@/context/InternAppContext";
import {
  findDrawerByQrCode,
  getActiveBorrowForItem,
  getUnreturnedItemsForAccount,
  isAtOrPast445Pm,
} from "@/lib/inventoryStore";
import type {
  InventoryBorrowRecord,
  InventoryEmailLog,
  StorageDrawer,
} from "@/types/intern";

export default function InventoryPage() {
  const {
    state,
    checkoutInventory,
    returnInventoryByQr,
    triggerInventoryReminder445,
    sendUnreportedInventoryEmail,
  } = useInternApp();

  // Borrow modal state
  const [borrowDrawer, setBorrowDrawer] = useState<StorageDrawer | null>(null);
  const [borrowQrInput, setBorrowQrInput] = useState("");
  const [borrowQrVerified, setBorrowQrVerified] = useState(false);
  const [selectedItem, setSelectedItem] = useState("");
  const [customItem, setCustomItem] = useState("");
  const [borrowPhotoUrl, setBorrowPhotoUrl] = useState<string | null>(null);
  const [borrowError, setBorrowError] = useState<string | null>(null);

  // Return modal state
  const [returnRecord, setReturnRecord] =
    useState<InventoryBorrowRecord | null>(null);
  const [returnQrInput, setReturnQrInput] = useState("");
  const [returnPhotoUrl, setReturnPhotoUrl] = useState<string | null>(null);
  const [returnError, setReturnError] = useState<string | null>(null);

  // Quick QR lookup modal (when clicking top "Scan QR")
  const [quickScanOpen, setQuickScanOpen] = useState(false);
  const [quickScanInput, setQuickScanInput] = useState("");
  const [quickScanError, setQuickScanError] = useState<string | null>(null);

  // Printable QR sticker preview modal
  const [qrPreviewDrawer, setQrPreviewDrawer] = useState<StorageDrawer | null>(
    null
  );

  // Sent email detail preview modal
  const [selectedEmail, setSelectedEmail] = useState<InventoryEmailLog | null>(
    null
  );

  const myUnreturned = useMemo(
    () => getUnreturnedItemsForAccount(state.inventory, state.accountId),
    [state.inventory, state.accountId]
  );

  // Auto-trigger 4:45 PM reminder if the logged-in intern still has unreturned items
  useEffect(() => {
    if (myUnreturned.length === 0) return;
    const checkTime = () => {
      if (isAtOrPast445Pm() && !state.inventory.reminderTriggeredAt445) {
        triggerInventoryReminder445(true);
      }
    };
    checkTime();
    const intervalId = window.setInterval(checkTime, 30_000);
    return () => window.clearInterval(intervalId);
  }, [
    myUnreturned.length,
    state.inventory.reminderTriggeredAt445,
    triggerInventoryReminder445,
  ]);

  const show445Banner =
    myUnreturned.length > 0 && state.inventory.reminderTriggeredAt445;

  // Group sliding storages by parent Durabox
  const storageGroups = useMemo(() => {
    const map = new Map<string, StorageDrawer[]>();
    for (const drawer of state.inventory.drawers) {
      const existing = map.get(drawer.storageName) ?? [];
      existing.push(drawer);
      map.set(drawer.storageName, existing);
    }
    return Array.from(map.entries());
  }, [state.inventory.drawers]);

  const openBorrowForDrawer = (drawer: StorageDrawer, preVerified = false) => {
    setBorrowDrawer(drawer);
    setBorrowQrInput(preVerified ? drawer.qrCode : "");
    setBorrowQrVerified(preVerified);
    const firstAvailable =
      drawer.items.find(
        (item) => !getActiveBorrowForItem(state.inventory, drawer.id, item)
      ) ?? drawer.items[0] ?? "";
    setSelectedItem(firstAvailable);
    setCustomItem("");
    setBorrowPhotoUrl(null);
    setBorrowError(null);
  };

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

  const handleConfirmBorrow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowDrawer) return;
    if (!borrowQrVerified) {
      setBorrowError(
        `I-scan muna ang QR code ng ${borrowDrawer.storageName} · ${borrowDrawer.drawerLabel} (${borrowDrawer.qrCode}).`
      );
      return;
    }
    const finalItem =
      selectedItem === "__other__" ? customItem.trim() : selectedItem.trim();
    if (!finalItem) {
      setBorrowError("Pumili o mag-type ng item na kukunin.");
      return;
    }
    if (!borrowPhotoUrl) {
      setBorrowError(
        "Kumuha muna ng picture ng storage bago kumuha ng item."
      );
      return;
    }
    checkoutInventory(borrowDrawer.id, finalItem, borrowPhotoUrl);
    setBorrowDrawer(null);
  };

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnRecord) return;
    if (!returnQrInput.trim()) {
      setReturnError(
        `I-scan muna ang QR code ng ${returnRecord.storageName} · ${returnRecord.drawerLabel}.`
      );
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

  const handleQuickScanSubmit = (codeToCheck: string) => {
    const matched = findDrawerByQrCode(state.inventory, codeToCheck);
    if (!matched) {
      setQuickScanError(
        "Hindi nakita ang QR code. Halimbawa: ASHAI-DB1-S1 hanggang ASHAI-DB2-S3."
      );
      return;
    }
    setQuickScanError(null);
    setQuickScanOpen(false);
    setQuickScanInput("");

    // If the logged-in intern has an unreturned item from this drawer, open Return directly!
    const myBorrowedHere = myUnreturned.find(
      (rec) => rec.drawerId === matched.id
    );
    if (myBorrowedHere) {
      setReturnRecord(myBorrowedHere);
      setReturnQrInput(matched.qrCode);
      setReturnPhotoUrl(null);
      setReturnError(null);
      return;
    }
    openBorrowForDrawer(matched, true);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.45rem] font-bold tracking-tight text-[var(--text-primary)]">
            Inventory Checking
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Bawat sliding storage ay may sariling QR code. I-scan ang QR +
            picture ng storage sa pagkuha at pagbabalik bago mag-4:45 PM.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerInventoryReminder445(
                !state.inventory.reminderTriggeredAt445
              )
            }
            className="ashai-tap-target inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-control)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
          >
            <Bell className="size-3.5" aria-hidden="true" />
            <span>
              {state.inventory.reminderTriggeredAt445
                ? "Itago 4:45 PM Notif"
                : "Preview 4:45 PM Notif"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickScanInput("");
              setQuickScanError(null);
              setQuickScanOpen(true);
            }}
            className="ashai-tap-target inline-flex items-center gap-2 rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-sm font-bold text-[var(--accent-teal-ink)] transition hover:bg-[var(--accent-teal-hover)]"
          >
            <ScanLine className="size-4" aria-hidden="true" />
            <span>Scan Storage QR</span>
          </button>
        </div>
      </div>

      {/* 4:45 PM Unreturned Item Reminder Banner */}
      {show445Banner ? (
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
                <p className="text-sm font-extrabold text-[var(--accent-amber)]">
                  4:45 PM Reminder — May item ka pang hindi naibabalik!
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--callout-amber-text)]">
                  Ibalik ang item sa tamang sliding storage, mag-scan ulit ng QR
                  code, at kumuha ng picture ng storage bago matapos ang araw.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openReturnForRecord(myUnreturned[0])}
              className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
            >
              Ibalik na (QR + Picture)
            </button>
          </div>
        </section>
      ) : null}

      {/* Escalation Policy: What happens if stock is not reported / returned */}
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
            <Mail className="size-3 text-[var(--accent-teal)]" aria-hidden="true" />
            <span>Account email: {state.profile.email}</span>
          </Link>
        </div>

        <ol className="mt-3 grid grid-cols-1 gap-2.5 text-xs md:grid-cols-3">
          <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3">
            <p className="font-bold text-[var(--text-primary)]">
              1. 4:45 PM App Reminder
            </p>
            <p className="mt-1 leading-relaxed text-[var(--text-muted)]">
              Magno-notify ang Ash-Ai sa intern na naunang nag-scan ng QR at
              kumuha ng item.
            </p>
          </li>
          <li className="rounded-xl border border-[var(--border-amber)] bg-[var(--callout-amber-bg)] p-3">
            <p className="font-bold text-[var(--accent-amber)]">
              2. Auto-Email sa Account Email
            </p>
            <p className="mt-1 leading-relaxed text-[var(--callout-amber-text)]">
              Kapag hindi naibalik o hindi nakapag-report, mag-e-email ang
              system sa nakalagay na email ng account kasama ang item, QR, at
              storage photo.
            </p>
          </li>
          <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3">
            <p className="font-bold text-[var(--text-primary)]">
              3. Admin Escalation Flag
            </p>
            <p className="mt-1 leading-relaxed text-[var(--text-muted)]">
              Mare-record sa Ash-Ai Admin Log bilang{" "}
              <strong className="text-[var(--text-secondary)]">
                Unreported / Overdue Stock
              </strong>{" "}
              para sa supervisor follow-up.
            </p>
          </li>
        </ol>
      </section>

      {/* Main 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        {/* LEFT: My Active Borrows + Durabox Sliding Storages */}
        <div className="space-y-4">
          {/* Active Borrowed Items by Logged-In Intern */}
          {myUnreturned.length > 0 ? (
            <section
              aria-labelledby="my-borrowed-heading"
              className="ashai-card rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-card)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="my-borrowed-heading"
                  className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--accent-teal)] uppercase"
                >
                  Hiram mo ngayon · {myUnreturned.length} (Ibalik before 4:45 PM)
                </h2>
              </div>

              <ul className="mt-3 space-y-2.5">
                {myUnreturned.map((rec) => (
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
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {rec.itemName}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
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
                        <span>Ibalik (QR + Picture)</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Duraboxes & Sliding Storages */}
          {storageGroups.map(([storageName, drawers]) => (
            <section
              key={storageName}
              aria-label={storageName}
              className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-2">
                  <Package
                    className="size-4 text-[var(--accent-teal)]"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
                    {storageName}
                  </h2>
                </div>
                <span className="rounded-full bg-[var(--bg-pill)] px-2.5 py-0.5 text-[0.7rem] font-semibold text-[var(--text-muted)]">
                  {drawers.length} sliding storages · may QR bawat isa
                </span>
              </div>

              <div className="mt-3.5 space-y-3">
                {drawers.map((drawer) => {
                  const activeBorrowsInDrawer = state.inventory.records.filter(
                    (rec) =>
                      rec.status === "borrowed" && rec.drawerId === drawer.id
                  );

                  return (
                    <div
                      key={drawer.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <button
                            type="button"
                            onClick={() => setQrPreviewDrawer(drawer)}
                            title={`Tingnan ang QR ng ${drawer.storageName} ${drawer.drawerLabel}`}
                            className="shrink-0 rounded-lg border border-[var(--border-control)] p-0.5 transition hover:border-[var(--accent-teal)]"
                          >
                            <QrCodeGraphic value={drawer.qrCode} size={52} />
                          </button>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-[var(--text-primary)]">
                                {drawer.drawerLabel}
                              </p>
                              <span className="rounded-md bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[0.68rem] font-bold text-[var(--accent-teal)]">
                                {drawer.qrCode}
                              </span>
                            </div>

                            {/* Items inside this sliding storage */}
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {drawer.items.map((item) => {
                                const activeBorrow = getActiveBorrowForItem(
                                  state.inventory,
                                  drawer.id,
                                  item
                                );
                                return (
                                  <span
                                    key={item}
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${
                                      activeBorrow
                                        ? "border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                                        : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
                                    }`}
                                  >
                                    <span>{item}</span>
                                    {activeBorrow ? (
                                      <span className="text-[0.64rem] opacity-90">
                                        · {activeBorrow.borrowerName}
                                      </span>
                                    ) : null}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setQrPreviewDrawer(drawer)}
                            className="min-h-9 rounded-lg border border-[var(--border-control)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
                          >
                            <span className="inline-flex items-center gap-1">
                              <QrCode className="size-3.5" aria-hidden="true" />
                              QR
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openBorrowForDrawer(drawer, false)}
                            className="min-h-9 rounded-lg bg-[var(--accent-teal)] px-3 py-1.5 text-xs font-extrabold text-[var(--accent-teal-ink)] transition hover:bg-[var(--accent-teal-hover)]"
                          >
                            Kunin (QR + Pic)
                          </button>

                          {activeBorrowsInDrawer.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openReturnForRecord(activeBorrowsInDrawer[0])
                              }
                              className="min-h-9 rounded-lg border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent-teal)] hover:bg-[rgba(86,203,185,0.22)]"
                            >
                              Ibalik
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* RIGHT: System Email Alerts + Ash-Ai Admin Notification Feed */}
        <div className="space-y-4 lg:sticky lg:top-16">
          {/* Automated System Email Alerts Log */}
          <section
            aria-labelledby="email-alerts-heading"
            className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2
                  id="email-alerts-heading"
                  className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase"
                >
                  System Email Alerts (Auto-Sent)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Mga email na ipinadala sa specific account email kapag hindi
                  naibalik o naire-report ang stock.
                </p>
              </div>
              <span className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-amber)]">
                {state.inventory.emailLogs.length}
              </span>
            </div>

            {state.inventory.emailLogs.length === 0 ? (
              <p className="py-5 text-center text-xs leading-relaxed text-[var(--text-muted)]">
                Wala pang naipapadalang overdue email alert. Mag-borrow ng item
                at pindutin ang <strong>Preview 4:45 PM Notif</strong> o{" "}
                <strong>Send Email Alert</strong> para makita ang auto-email sa{" "}
                <span className="text-[var(--text-secondary)]">
                  {state.profile.email}
                </span>
                .
              </p>
            ) : (
              <ul className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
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
                    <p className="mt-1.5 truncate text-xs font-bold text-[var(--text-primary)]">
                      To: {email.toEmail}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                      {email.subject}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedEmail(email)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-teal)] hover:underline"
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
            className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
          >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h2
                id="admin-notif-heading"
                className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase"
              >
                Ash-Ai Admin Notifications
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Live log ng mga kinuha at ibinalik na item (may QR + storage
                picture).
              </p>
            </div>
            <span className="rounded-full bg-[var(--bg-pill)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-teal)]">
              {state.inventory.adminNotifications.length}
            </span>
          </div>

          {state.inventory.adminNotifications.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                Wala pang inventory activity ngayon.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                Pindutin ang <strong>Kunin (QR + Pic)</strong> sa anumang
                sliding storage para makita ang automatic notification sa Admin.
              </p>
            </div>
          ) : (
            <ul className="mt-3.5 max-h-[34rem] space-y-3 overflow-y-auto pr-1">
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
                          ? "Email Alert"
                          : "Kinuha"}
                    </span>
                    <span className="text-[0.68rem] text-[var(--text-muted)]">
                      {notif.timeLabel}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                    {notif.message}
                  </p>
                  <p className="mt-1 font-mono text-[0.68rem] text-[var(--text-muted)]">
                    QR: {notif.qrCode}
                  </p>

                  {notif.photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={notif.photoDataUrl}
                      alt="Storage proof photo"
                      className="mt-2 max-h-36 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
        </div>
      </div>

      {/* BORROW MODAL: Scan QR + Take Storage Picture */}
      <AccessibleModal
        open={Boolean(borrowDrawer)}
        onClose={() => setBorrowDrawer(null)}
        titleId="borrow-modal-title"
        title={
          borrowDrawer
            ? `Kunin sa ${borrowDrawer.storageName} · ${borrowDrawer.drawerLabel}`
            : "Kunin ang item"
        }
        subtitle="I-scan ang QR code ng sliding storage at mag-picture bago kunin ang item."
      >
        {borrowDrawer ? (
          <form onSubmit={handleConfirmBorrow} className="space-y-4">
            {/* Step 1: QR Scan Verification */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  1. I-scan ang QR ng storage
                </p>
                {borrowQrVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-teal-soft)] px-2 py-0.5 text-[0.68rem] font-bold text-[var(--accent-teal)]">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    QR Verified
                  </span>
                ) : null}
              </div>

              <div className="mt-2.5 flex items-center gap-3">
                <QrCodeGraphic value={borrowDrawer.qrCode} size={56} />
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="text"
                    value={borrowQrInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBorrowQrInput(val);
                      setBorrowQrVerified(
                        val.trim().toUpperCase() ===
                          borrowDrawer.qrCode.toUpperCase()
                      );
                      setBorrowError(null);
                    }}
                    placeholder={`I-scan o i-type: ${borrowDrawer.qrCode}`}
                    className="ashai-control"
                  />
                  {!borrowQrVerified ? (
                    <button
                      type="button"
                      onClick={() => {
                        setBorrowQrInput(borrowDrawer.qrCode);
                        setBorrowQrVerified(true);
                        setBorrowError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-teal)] hover:bg-[rgba(86,203,185,0.22)]"
                    >
                      <ScanLine className="size-3.5" aria-hidden="true" />
                      <span>Simulate QR Scan ({borrowDrawer.qrCode})</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Step 2: Choose Item */}
            <div>
              <label
                htmlFor="borrow-item-select"
                className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
              >
                2. Anong item ang kukunin?
              </label>
              <select
                id="borrow-item-select"
                value={selectedItem}
                onChange={(e) => setSelectedItem(e.target.value)}
                className="ashai-control"
              >
                {borrowDrawer.items.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
                <option value="__other__">Iba pa (i-type)...</option>
              </select>

              {selectedItem === "__other__" ? (
                <input
                  type="text"
                  value={customItem}
                  onChange={(e) => setCustomItem(e.target.value)}
                  placeholder="Ilagay ang pangalan ng item..."
                  className="ashai-control mt-2"
                />
              ) : null}
            </div>

            {/* Step 3: Take Picture of Storage */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                3. Picture ng storage (bago kunin)
              </p>
              <label className="ashai-tap-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent-teal)] px-4 py-2.5 text-xs font-extrabold tracking-wide text-[var(--accent-teal-ink)] uppercase transition hover:bg-[var(--accent-teal-hover)]">
                <Camera className="size-4" aria-hidden="true" />
                <span>
                  {borrowPhotoUrl
                    ? "Retake storage picture"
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
                        setBorrowPhotoUrl(url);
                        setBorrowError(null);
                      },
                      setBorrowError
                    )
                  }
                  className="sr-only"
                />
              </label>

              {borrowPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={borrowPhotoUrl}
                  alt="Storage checkout preview"
                  className="max-h-48 w-full rounded-xl border border-[var(--border-subtle)] object-cover"
                />
              ) : null}
            </div>

            {borrowError ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-danger)]"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{borrowError}</span>
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBorrowDrawer(null)}
                className="ashai-tap-target rounded-xl border border-[var(--border-control)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-sm font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
              >
                Confirm &amp; Notify Admin
              </button>
            </div>
          </form>
        ) : null}
      </AccessibleModal>

      {/* RETURN MODAL: Scan QR + Storage Picture */}
      <AccessibleModal
        open={Boolean(returnRecord)}
        onClose={() => setReturnRecord(null)}
        titleId="return-modal-title"
        title={
          returnRecord
            ? `Ibalik ang ${returnRecord.itemName}`
            : "Ibalik ang item"
        }
        subtitle={
          returnRecord
            ? `I-scan ang QR ng ${returnRecord.storageName} · ${returnRecord.drawerLabel} at mag-picture ng storage.`
            : undefined
        }
      >
        {returnRecord ? (
          <form onSubmit={handleConfirmReturn} className="space-y-4">
            {/* Step 1: Scan Storage QR */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                1. I-scan ulit ang QR code ng lalagyan
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <QrCodeGraphic value={returnRecord.qrCode} size={56} />
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="text"
                    value={returnQrInput}
                    onChange={(e) => {
                      setReturnQrInput(e.target.value);
                      setReturnError(null);
                    }}
                    placeholder={`Expected QR: ${returnRecord.qrCode}`}
                    className="ashai-control"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setReturnQrInput(returnRecord.qrCode);
                      setReturnError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-teal)] hover:bg-[rgba(86,203,185,0.22)]"
                  >
                    <ScanLine className="size-3.5" aria-hidden="true" />
                    <span>Simulate QR Scan ({returnRecord.qrCode})</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Take Picture of Storage (Returned) */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                2. Picture ng storage (naibalik na ang item)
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
                  alt="Storage return preview"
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

      {/* QUICK SCAN QR MODAL */}
      <AccessibleModal
        open={quickScanOpen}
        onClose={() => setQuickScanOpen(false)}
        titleId="quick-scan-title"
        title="Scan Storage QR Code"
        subtitle="I-scan ang QR code sa Durabox sliding storage para kumuha o magbalik ng item."
      >
        <div className="space-y-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleQuickScanSubmit(quickScanInput);
            }}
            className="space-y-2.5"
          >
            <input
              type="text"
              autoFocus
              value={quickScanInput}
              onChange={(e) => {
                setQuickScanInput(e.target.value);
                setQuickScanError(null);
              }}
              placeholder="e.g. ASHAI-DB1-S1"
              className="ashai-control font-mono uppercase"
            />
            {quickScanError ? (
              <p className="text-xs font-semibold text-[var(--accent-danger)]">
                {quickScanError}
              </p>
            ) : null}
            <button
              type="submit"
              className="ashai-tap-target w-full rounded-xl bg-[var(--accent-teal)] px-4 py-2.5 text-sm font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
            >
              Open Storage
            </button>
          </form>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <p className="mb-2 text-[0.7rem] font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Quick Demo Scan (Durabox QR Codes)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {state.inventory.drawers.map((drawer) => (
                <button
                  key={drawer.id}
                  type="button"
                  onClick={() => handleQuickScanSubmit(drawer.qrCode)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-2.5 text-left transition hover:border-[var(--border-teal)]"
                >
                  <p className="font-mono text-xs font-bold text-[var(--accent-teal)]">
                    {drawer.qrCode}
                  </p>
                  <p className="truncate text-[0.7rem] text-[var(--text-secondary)]">
                    {drawer.storageName} · {drawer.drawerLabel}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </AccessibleModal>

      {/* SENT EMAIL PREVIEW MODAL */}
      <AccessibleModal
        open={Boolean(selectedEmail)}
        onClose={() => setSelectedEmail(null)}
        titleId="email-preview-title"
        title="Ash-Ai Automated System Email"
        subtitle="Demo preview ng email na ipinadala sa registered account email."
      >
        {selectedEmail ? (
          <div className="space-y-3 text-xs">
            <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5">
              <p className="text-[var(--text-muted)]">
                <strong className="text-[var(--text-primary)]">From:</strong>{" "}
                Ash-Ai Inventory System &lt;no-reply@ashai-ph.com&gt;
              </p>
              <p className="text-[var(--text-muted)]">
                <strong className="text-[var(--text-primary)]">To:</strong>{" "}
                {selectedEmail.recipientName} &lt;{selectedEmail.toEmail}&gt;
              </p>
              <p className="text-[var(--text-muted)]">
                <strong className="text-[var(--text-primary)]">Subject:</strong>{" "}
                <span className="text-[var(--text-primary)]">
                  {selectedEmail.subject}
                </span>
              </p>
              <p className="text-[var(--text-muted)]">
                <strong className="text-[var(--text-primary)]">Sent:</strong>{" "}
                {selectedEmail.sentAtLabel}
              </p>
            </div>

            <pre className="whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5 font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
              {selectedEmail.body}
            </pre>

            {selectedEmail.photoDataUrl ? (
              <div className="space-y-1.5">
                <p className="font-bold text-[var(--text-primary)]">
                  Attached Storage Checkout Photo ({selectedEmail.qrCode})
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedEmail.photoDataUrl}
                  alt="Attached checkout storage photo"
                  className="max-h-48 w-full rounded-xl border border-[var(--border-subtle)] object-cover"
                />
              </div>
            ) : null}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedEmail(null)}
                className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-sm font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </AccessibleModal>

      {/* PRINTABLE QR STICKER MODAL */}
      <AccessibleModal
        open={Boolean(qrPreviewDrawer)}
        onClose={() => setQrPreviewDrawer(null)}
        titleId="qr-sticker-title"
        title={
          qrPreviewDrawer
            ? `${qrPreviewDrawer.storageName} · ${qrPreviewDrawer.drawerLabel}`
            : "Storage QR Sticker"
        }
        subtitle="Idikit ang QR sticker na ito sa harap ng sliding storage drawer."
      >
        {qrPreviewDrawer ? (
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-[#07100e]">
              <QrCodeGraphic value={qrPreviewDrawer.qrCode} size={180} />
              <p className="mt-2 font-mono text-sm font-extrabold">
                {qrPreviewDrawer.qrCode}
              </p>
              <p className="text-xs font-semibold text-[#475955]">
                {qrPreviewDrawer.storageName} · {qrPreviewDrawer.drawerLabel}
              </p>
              <p className="mt-1 text-[0.7rem] text-[#5e726d]">
                {qrPreviewDrawer.items.join(" · ")}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="ashai-tap-target inline-flex items-center gap-2 rounded-xl border border-[var(--border-control)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]"
              >
                <Printer className="size-4" aria-hidden="true" />
                <span>Print QR Sticker</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = qrPreviewDrawer;
                  setQrPreviewDrawer(null);
                  openBorrowForDrawer(target, true);
                }}
                className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-sm font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
              >
                Kunin ang Item dito
              </button>
            </div>
          </div>
        ) : null}
      </AccessibleModal>
    </div>
  );
}
