"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  Mail,
  Printer,
  QrCode,
  RotateCcw,
  ScanLine,
  Settings,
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
import {
  FLOOR_CATEGORIES,
  OFFICE_SECTIONS,
  type CompartmentOption,
  type InventoryItemEntry,
  type OfficeSection,
} from "@/lib/officeLocations";
import type {
  InventoryBorrowRecord,
  InventoryEmailLog,
  StorageDrawer,
} from "@/types/intern";

type ActiveSelection =
  | { kind: "section"; section: OfficeSection }
  | {
      kind: "compartment";
      section: OfficeSection;
      unitName: string;
      compartment: CompartmentOption;
    };

export default function InventoryPage() {
  const {
    state,
    checkoutInventory,
    returnInventoryByQr,
    triggerInventoryReminder445,
    sendUnreportedInventoryEmail,
  } = useInternApp();

  const [activeCategory, setActiveCategory] = useState<string>("office");
  const [selection, setSelection] = useState<ActiveSelection>({
    kind: "section",
    section: OFFICE_SECTIONS[0],
  });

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

  // Quick QR lookup modal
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

  const activePanel = useMemo(() => {
    if (selection.kind === "section") {
      const sec = selection.section;
      const items: InventoryItemEntry[] =
        sec.directItems.length > 0
          ? sec.directItems
          : sec.units.flatMap((u) => u.compartments.flatMap((c) => c.items));
      const drawer =
        state.inventory.drawers.find((d) => d.qrCode === sec.qrCode) ??
        state.inventory.drawers.find((d) =>
          d.storageName.startsWith(sec.id)
        ) ??
        null;
      return {
        heading: sec.id,
        subheading: sec.subtitle,
        qrCode: drawer?.qrCode ?? sec.qrCode,
        pinX: sec.pinX,
        pinY: sec.pinY,
        pinLabel: sec.id,
        totalCount: sec.totalCount,
        items,
        drawer,
      };
    }

    const { section, unitName, compartment } = selection;
    const drawer =
      state.inventory.drawers.find((d) => d.id === compartment.id) ?? null;
    return {
      heading: `${section.id} · ${unitName} ${compartment.letter}`,
      subheading: `${section.subtitle} · ${compartment.label}`,
      qrCode: compartment.qrCode,
      pinX: compartment.pinX,
      pinY: compartment.pinY,
      pinLabel: `${section.id}-${compartment.letter}`,
      totalCount: compartment.count,
      items: compartment.items,
      drawer,
    };
  }, [selection, state.inventory.drawers]);

  const openBorrowForDrawer = (
    drawer: StorageDrawer,
    preVerified = false,
    presetItemName?: string
  ) => {
    setBorrowDrawer(drawer);
    setBorrowQrInput(preVerified ? drawer.qrCode : "");
    setBorrowQrVerified(preVerified);
    const defaultItem =
      presetItemName ??
      drawer.items.find(
        (item) => !getActiveBorrowForItem(state.inventory, drawer.id, item)
      ) ??
      drawer.items[0] ??
      "__other__";
    setSelectedItem(
      drawer.items.includes(defaultItem) ? defaultItem : "__other__"
    );
    setCustomItem(
      drawer.items.includes(defaultItem) ? "" : presetItemName ?? ""
    );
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
        "Hindi nakita ang QR code. Halimbawa: ASHAI-OF1, ASHAI-OF2, ASHAI-OF3-L1-A, ASHAI-OF4-S1-B."
      );
      return;
    }
    setQuickScanError(null);
    setQuickScanOpen(false);
    setQuickScanInput("");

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
    <div className="space-y-5">
      {/* Top Page Heading matching reference video */}
      <div>
        <p className="text-[0.68rem] font-bold tracking-[0.16em] text-[var(--accent-teal)] uppercase">
          Count &amp; Labels
        </p>
        <h1 className="mt-0.5 text-[1.75rem] font-extrabold leading-tight tracking-tight text-[var(--text-primary)]">
          Locations
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Pick a shelf, locker or table to see what is in it — no scan needed.
        </p>
      </div>

      {/* 4:45 PM Unreturned Item Reminder Banner (when active) */}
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
                  Ibalik ang item sa tamang section/locker, mag-scan ulit ng QR
                  code, at kumuha ng picture ng storage. Nag-send din ang system
                  ng email alert sa <strong>{state.profile.email}</strong>.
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

      {/* EXACT 3-COLUMN LOCATIONS LAYOUT MATCHING REFERENCE VIDEO */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[10.5rem_minmax(0,1fr)] xl:grid-cols-[10.5rem_19.5rem_minmax(0,1fr)] xl:items-start">
        {/* COLUMN 1: Left COUNT & LABELS Sub-Navigation */}
        <aside
          aria-label="Count and Labels navigation"
          className="flex flex-row flex-wrap items-center gap-1.5 lg:sticky lg:top-16 lg:flex-col lg:items-stretch lg:gap-1"
        >
          <p className="hidden px-3 pb-1.5 text-[0.65rem] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase lg:block">
            Count &amp; Labels
          </p>

          <Link
            href="/more?q=Stock%20Count"
            className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            Stock Count
          </Link>
          <Link
            href="/more?q=Labels"
            className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            Labels
          </Link>
          <span
            aria-current="page"
            className="rounded-xl bg-[var(--accent-teal-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-teal)]"
          >
            Locations
          </span>
          <button
            type="button"
            onClick={() => {
              setQuickScanInput("");
              setQuickScanError(null);
              setQuickScanOpen(true);
            }}
            className="rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            Scanner
          </button>

          <div className="my-2 hidden border-t border-[var(--border-subtle)] lg:block" />

          <Link
            href="/more?q=Stock%20Count"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            <Settings className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Stock count settings</span>
          </Link>
        </aside>

        {/* COLUMN 2: Category Pills + Office Sections (OF1, OF2, OF3, OF4) */}
        <div className="space-y-3">
          {/* Floor Plan Category Filter Pills */}
          <div
            role="tablist"
            aria-label="Floor plan categories"
            className="flex flex-wrap items-center gap-1.5"
          >
            {FLOOR_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                    isActive
                      ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-[var(--border-control)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="opacity-70">{cat.count}</span>
                </button>
              );
            })}
          </div>

          {activeCategory === "office" ? (
            <div className="space-y-3">
              {OFFICE_SECTIONS.map((sec) => {
                const isSectionSelected =
                  selection.kind === "section" &&
                  selection.section.id === sec.id;

                return (
                  <section
                    key={sec.id}
                    aria-label={sec.title}
                    className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelection({ kind: "section", section: sec })
                      }
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                        isSectionSelected
                          ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-card-inner)] text-[var(--text-primary)] hover:border-[var(--border-control)]"
                      }`}
                    >
                      <span>{sec.title}</span>
                      <span className="opacity-70">{sec.totalCount}</span>
                    </button>

                    {sec.units.length === 0 ? (
                      <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                        {sec.emptySubNote}
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2.5">
                        {sec.units.map((unit) => (
                          <div
                            key={unit.id}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
                          >
                            <span className="w-16 shrink-0 text-xs font-medium text-[var(--text-muted)]">
                              {unit.name}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {unit.compartments.map((comp) => {
                                const isCompSelected =
                                  selection.kind === "compartment" &&
                                  selection.compartment.id === comp.id;
                                return (
                                  <button
                                    key={comp.id}
                                    type="button"
                                    onClick={() =>
                                      setSelection({
                                        kind: "compartment",
                                        section: sec,
                                        unitName: unit.name,
                                        compartment: comp,
                                      })
                                    }
                                    className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold transition ${
                                      isCompSelected
                                        ? "border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                                        : comp.count > 0
                                          ? "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
                                          : "border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] hover:border-[var(--border-control)]"
                                    }`}
                                  >
                                    <span>{comp.letter}</span>
                                    <span className="font-normal opacity-75">
                                      {comp.count}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <section className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 text-center">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                {FLOOR_CATEGORIES.find((c) => c.id === activeCategory)?.label}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Office (OF1–OF4) ang aktibo ngayon. I-upload ang floor plan ng
                category na ito para maidagdag sunod.
              </p>
            </section>
          )}
        </div>

        {/* COLUMN 3: Right Detail Panel (OF1 Map + WHAT IS HERE · 20 + Open shelf page) */}
        <section className="ashai-card space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 lg:col-span-2 xl:col-span-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {activePanel.heading}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {activePanel.subheading}
              </p>
            </div>

            {activePanel.drawer ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQrPreviewDrawer(activePanel.drawer)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border-control)] bg-[var(--bg-card-inner)] px-2.5 py-1 text-[0.7rem] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
                >
                  <QrCode className="size-3.5" aria-hidden="true" />
                  <span>QR</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    activePanel.drawer &&
                    openBorrowForDrawer(activePanel.drawer, false)
                  }
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[var(--accent-teal)] px-3 py-1 text-[0.7rem] font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
                >
                  <Camera className="size-3.5" aria-hidden="true" />
                  <span>Kunin (QR + Pic)</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* Office Location Map with exact Red Pin Marker */}
          <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white p-2">
            <div className="relative mx-auto w-full">
              <Image
                src="/office-location-map.jpg"
                alt="Ash-Ai Office Location Map (OF1, OF2, OF3, OF4)"
                width={1024}
                height={640}
                priority
                className="block h-auto w-full rounded-lg select-none"
              />
              <div
                aria-label={`Selected location ${activePanel.pinLabel}`}
                style={{
                  left: `${activePanel.pinX}%`,
                  top: `${activePanel.pinY}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              >
                <span className="relative mx-auto flex size-6 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/50" />
                  <span className="relative inline-flex size-4 rounded-full border-2 border-red-600 bg-white/80 shadow" />
                </span>
                <span className="mt-1 block rounded-full bg-red-600 px-2 py-0.5 text-center text-[0.65rem] font-extrabold text-white shadow">
                  {activePanel.pinLabel}
                </span>
              </div>
            </div>
          </div>

          {/* WHAT IS HERE · 20 (Exact clean row design from video) */}
          <div>
            <h3 className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase">
              WHAT IS HERE · {activePanel.totalCount}
            </h3>

            {activePanel.items.length === 0 ? (
              <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-4 py-4 text-xs text-[var(--text-muted)]">
                Walang nakalistang item sa compartment na ito.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {activePanel.items.map((item) => {
                  const activeBorrow = activePanel.drawer
                    ? getActiveBorrowForItem(
                        state.inventory,
                        activePanel.drawer.id,
                        item.name
                      )
                    : undefined;

                  return (
                    <li key={`${item.code}-${item.name}`}>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeBorrow) {
                            openReturnForRecord(activeBorrow);
                          } else if (activePanel.drawer) {
                            openBorrowForDrawer(
                              activePanel.drawer,
                              false,
                              item.name
                            );
                          }
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-left transition hover:border-[var(--border-control)] hover:bg-[var(--bg-card-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="w-[4.75rem] shrink-0 font-mono text-xs font-bold text-[var(--text-secondary)]">
                            {item.code}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                              <span>{item.locationCode}</span>
                              {activeBorrow ? (
                                <span className="rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[0.62rem] font-bold text-[var(--accent-amber)]">
                                  Hiram ni {activeBorrow.borrowerName}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <span className="shrink-0 text-xs font-bold text-[var(--text-primary)]">
                          {item.qtyLabel}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Exact bottom link from reference video */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (activePanel.drawer) {
                    setQrPreviewDrawer(activePanel.drawer);
                  }
                }}
                className="text-xs font-semibold text-[var(--accent-teal)] hover:underline"
              >
                Open shelf page
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerInventoryReminder445(
                    !state.inventory.reminderTriggeredAt445
                  )
                }
                className="inline-flex items-center gap-1 text-[0.7rem] font-semibold text-[var(--text-muted)] hover:text-[var(--accent-teal)]"
              >
                <Bell className="size-3" aria-hidden="true" />
                <span>
                  {state.inventory.reminderTriggeredAt445
                    ? "Itago 4:45 PM Notif"
                    : "Preview 4:45 PM Notif"}
                </span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* ACCOUNTABILITY, ESCALATION & ADMIN/EMAIL LOGS ROW */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          {myUnreturned.length > 0 ? (
            <section
              aria-labelledby="my-borrowed-heading"
              className="ashai-card rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-card)] p-4"
            >
              <h2
                id="my-borrowed-heading"
                className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--accent-teal)] uppercase"
              >
                Hiram mo ngayon · {myUnreturned.length} (Ibalik before 4:45 PM)
              </h2>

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
                        <span>Ibalik (QR + Pic)</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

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
                  1. 4:45 PM App Reminder
                </strong>{" "}
                — Magno-notify sa intern na nag-scan ng QR at kumuha ng item.
              </li>
              <li className="rounded-xl border border-[var(--border-amber)] bg-[var(--callout-amber-bg)] p-3 text-[var(--callout-amber-text)]">
                <strong className="text-[var(--accent-amber)]">
                  2. Auto-Email sa Account Email
                </strong>{" "}
                — Mag-e-email ang Ash-Ai system direkta sa email ng specific na
                account kasama ang item, QR, at storage photo.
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
        subtitle="I-scan ang QR code ng location/locker at mag-picture ng storage bago kunin ang item."
      >
        {borrowDrawer ? (
          <form onSubmit={handleConfirmBorrow} className="space-y-4">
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
        subtitle="I-scan ang QR code sa Office section, locker, o shelf para kumuha o magbalik ng item."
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
              placeholder="e.g. ASHAI-OF1 o ASHAI-OF3-L1-A"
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
              Quick Demo Scan (Office QR Codes)
            </p>
            <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {state.inventory.drawers.slice(0, 12).map((drawer) => (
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

      {/* PRINTABLE QR STICKER / SHELF PAGE MODAL */}
      <AccessibleModal
        open={Boolean(qrPreviewDrawer)}
        onClose={() => setQrPreviewDrawer(null)}
        titleId="qr-sticker-title"
        title={
          qrPreviewDrawer
            ? `${qrPreviewDrawer.storageName} · ${qrPreviewDrawer.drawerLabel}`
            : "Storage QR Sticker"
        }
        subtitle="Idikit ang QR sticker na ito sa eksaktong section, locker, o shelf."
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
              {qrPreviewDrawer.items.length > 0 ? (
                <p className="mt-1 max-w-xs text-[0.7rem] text-[#5e726d]">
                  {qrPreviewDrawer.items.slice(0, 5).join(" · ")}
                </p>
              ) : null}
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
