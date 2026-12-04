"use client";

import Image from "next/image";
import { useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Eye,
  PackagePlus,
  QrCode,
  ScanLine,
} from "lucide-react";
import { AccessibleModal } from "@/components/AccessibleModal";
import { LiveQrScanner } from "@/components/inventory/LiveQrScanner";
import { useInternApp } from "@/context/InternAppContext";
import {
  getActiveBorrowForItem,
  getUnreturnedItemsForAccount,
} from "@/lib/inventoryStore";
import {
  findOfficeLocationByCode,
  OFFICE_SECTIONS,
  type CompartmentOption,
  type InventoryItemEntry,
  type OfficeSection,
} from "@/lib/officeLocations";

type ActiveSelection =
  | { kind: "section"; section: OfficeSection; matchedItemCode?: string }
  | {
      kind: "compartment";
      section: OfficeSection;
      unitName: string;
      compartment: CompartmentOption;
      matchedItemCode?: string;
    };

type LockerAction = "choose" | "borrow" | "return" | "restock";

export function InternDutyToolsTab() {
  const {
    state,
    checkoutInventory,
    returnInventoryAfterScan,
    restockInventory,
  } = useInternApp();

  const [selection, setSelection] = useState<ActiveSelection>({
    kind: "section",
    section: OFFICE_SECTIONS[0], // Start on OF1 overview; scanner appears after picking locker A/B/C
  });
  const [hasPickedCompartment, setHasPickedCompartment] = useState(false);

  // Single unified Scan -> (Borrow | Return | Restock) modal
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedTarget, setScannedTarget] = useState<ActiveSelection | null>(
    null
  );
  const [lockerAction, setLockerAction] = useState<LockerAction>("choose");

  // Borrow form state
  const [borrowItem, setBorrowItem] = useState("");
  const [borrowCustomItem, setBorrowCustomItem] = useState("");
  const [borrowQty, setBorrowQty] = useState(1);

  // Restock form state
  const [restockItem, setRestockItem] = useState("");
  const [restockCustomItem, setRestockCustomItem] = useState("");
  const [restockQty, setRestockQty] = useState(1);

  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const officeTotalCount = useMemo(
    () => OFFICE_SECTIONS.reduce((sum, sec) => sum + sec.totalCount, 0),
    []
  );

  const resolvePanel = useCallback(
    (target: ActiveSelection) => {
      if (target.kind === "section") {
        const sec = target.section;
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

      const { section, compartment } = target;
      const drawer =
        state.inventory.drawers.find((d) => d.id === compartment.id) ?? null;
      return {
        heading: compartment.qrCode,
        subheading: `${section.subtitle} · ${compartment.label}`,
        qrCode: compartment.qrCode,
        pinX: compartment.pinX,
        pinY: compartment.pinY,
        pinLabel: compartment.pinLabel,
        totalCount: compartment.count,
        items: compartment.items,
        drawer,
      };
    },
    [state.inventory.drawers]
  );

  const viewPanel = useMemo(
    () => resolvePanel(selection),
    [resolvePanel, selection]
  );

  const scannedPanel = useMemo(
    () => (scannedTarget ? resolvePanel(scannedTarget) : null),
    [resolvePanel, scannedTarget]
  );

  const myUnreturned = useMemo(
    () => getUnreturnedItemsForAccount(state.inventory, state.accountId),
    [state.inventory, state.accountId]
  );

  const myUnreturnedForScannedLocker = useMemo(() => {
    if (!scannedPanel?.drawer) return myUnreturned;
    const exact = myUnreturned.filter(
      (rec) => rec.drawerId === scannedPanel.drawer?.id
    );
    return exact.length > 0 ? exact : myUnreturned;
  }, [myUnreturned, scannedPanel]);

  const restockAddedByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of state.inventory.restockRecords) {
      const key = `${r.drawerId}::${r.itemName.toLowerCase()}`;
      map.set(key, (map.get(key) ?? 0) + r.addedQty);
    }
    return map;
  }, [state.inventory.restockRecords]);

  const handleCodeDetected = useCallback((rawCode: string) => {
    const cleaned = rawCode.includes("/")
      ? rawCode.split("/").filter(Boolean).pop() ?? rawCode
      : rawCode;
    const match = findOfficeLocationByCode(cleaned);
    if (!match) {
      setScanError(
        `Hindi nakita ang locker code "${cleaned}". Subukan ang OF3-L1A, OF1, OF4-S2D, o OF2.`
      );
      return;
    }
    setScanError(null);
    setSelection(match);
    setHasPickedCompartment(true);
    setScannedTarget(match);
    setLockerAction("choose");
    setActionFeedback(null);
  }, []);

  const openUnifiedScanModal = () => {
    setScanError(null);
    setScannedTarget(null);
    setLockerAction("choose");
    setActionFeedback(null);
    setScanModalOpen(true);
  };

  const closeUnifiedScanModal = () => {
    setScanModalOpen(false);
    setScannedTarget(null);
    setLockerAction("choose");
    setActionFeedback(null);
    setScanError(null);
  };

  const openBorrowStep = () => {
    if (!scannedPanel) return;
    const firstItem = scannedPanel.items[0]?.name ?? "__other__";
    setBorrowItem(firstItem);
    setBorrowCustomItem("");
    setBorrowQty(1);
    setActionFeedback(null);
    setLockerAction("borrow");
  };

  const openRestockStep = () => {
    if (!scannedPanel) return;
    const firstItem = scannedPanel.items[0]?.name ?? "__other__";
    setRestockItem(firstItem);
    setRestockCustomItem("");
    setRestockQty(1);
    setActionFeedback(null);
    setLockerAction("restock");
  };

  const handleConfirmBorrow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedPanel?.drawer) return;
    const finalItem =
      borrowItem === "__other__" ? borrowCustomItem.trim() : borrowItem.trim();
    if (!finalItem) {
      setActionFeedback("Pumili o mag-type ng item na hihiramin.");
      return;
    }
    checkoutInventory(scannedPanel.drawer.id, finalItem, "", borrowQty);
    closeUnifiedScanModal();
  };

  const handleConfirmReturn = (recordId: string) => {
    returnInventoryAfterScan(recordId);
    closeUnifiedScanModal();
  };

  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedPanel?.drawer) return;
    const finalItem =
      restockItem === "__other__"
        ? restockCustomItem.trim()
        : restockItem.trim();
    if (!finalItem) {
      setActionFeedback("Pumili o mag-type ng item na ire-restock.");
      return;
    }
    restockInventory(scannedPanel.drawer.id, finalItem, restockQty);
    closeUnifiedScanModal();
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Office Only Badge + Read-Only Hint */}
      <div className="ashai-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--text-primary)] bg-[var(--text-primary)] px-3.5 py-1 text-xs font-extrabold text-[var(--bg-card)]">
            <span>Office</span>
            <span className="opacity-75">{officeTotalCount}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
            <Eye className="size-3.5 text-[var(--accent-teal)]" aria-hidden="true" />
            <span>
              Read-only · Pumili muna ng locker at A, B, C para lumabas ang Scan
            </span>
          </span>
        </div>
      </div>

      {/* Main 2-Column Layout: Sections & Lockers (Left) + Map & Read-Only Items (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        {/* LEFT: OF1–OF4 Sections & Lockers */}
        <div className="space-y-3">
          {OFFICE_SECTIONS.map((sec) => {
            const isSectionSelected =
              selection.kind === "section" && selection.section.id === sec.id;
            return (
              <section
                key={sec.id}
                className={`ashai-card rounded-2xl border bg-[var(--bg-card)] p-4 transition ${
                  isSectionSelected
                    ? "border-[var(--border-teal)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelection({ kind: "section", section: sec });
                    setHasPickedCompartment(sec.units.length === 0);
                  }}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[var(--text-primary)]">
                      {sec.title}
                    </span>
                    <span className="text-xs font-bold text-[var(--text-muted)]">
                      {sec.totalCount}
                    </span>
                  </div>
                </button>

                {sec.units.length === 0 ? (
                  <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                    No shelves, lockers or tables in this section.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {sec.units.map((unit) => (
                      <div
                        key={unit.name}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span className="w-[4.5rem] shrink-0 text-xs font-semibold text-[var(--text-secondary)]">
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
                                onClick={() => {
                                  setSelection({
                                    kind: "compartment",
                                    section: sec,
                                    unitName: unit.name,
                                    compartment: comp,
                                  });
                                  setHasPickedCompartment(true);
                                }}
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

        {/* RIGHT: Office Location Map + Read-Only WHAT IS HERE */}
        <section className="ashai-card space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                {viewPanel.heading}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                {viewPanel.subheading}
              </p>
            </div>
            {hasPickedCompartment ? (
              <button
                type="button"
                onClick={openUnifiedScanModal}
                className="ashai-tap-target inline-flex items-center gap-2 rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold tracking-wide text-[var(--accent-teal-ink)] uppercase shadow-sm transition hover:bg-[var(--accent-teal-hover)]"
              >
                <ScanLine className="size-4" aria-hidden="true" />
                <span>Scan {viewPanel.qrCode}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-2.5 py-1 text-[0.68rem] font-semibold text-[var(--text-muted)]">
                <QrCode className="size-3 text-[var(--accent-teal)]" aria-hidden="true" />
                <span>Pumili ng locker (A, B, C)</span>
              </span>
            )}
          </div>

          {/* Office Location Map with Red Pin */}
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
                aria-label={`Selected location ${viewPanel.pinLabel}`}
                style={{
                  left: `${viewPanel.pinX}%`,
                  top: `${viewPanel.pinY}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              >
                <span className="relative mx-auto flex size-6 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/50" />
                  <span className="relative inline-flex size-4 rounded-full border-2 border-red-600 bg-white/80 shadow" />
                </span>
                <span className="mt-1 block whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-center text-[0.65rem] font-extrabold text-white shadow">
                  {viewPanel.pinLabel}
                </span>
              </div>
            </div>
          </div>

          {/* WHAT IS HERE (Read-Only + Live Borrow Highlights) */}
          <div>
            <h3 className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase">
              WHAT IS HERE · {viewPanel.totalCount} (READ-ONLY)
            </h3>

            {viewPanel.items.length === 0 ? (
              <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-4 py-4 text-xs text-[var(--text-muted)]">
                Walang nakalistang item sa locker na ito. Mag-scan ng QR kung may
                ire-restock o hihiramin na ibang item.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {viewPanel.items.map((item) => {
                  const activeBorrow = viewPanel.drawer
                    ? getActiveBorrowForItem(
                        state.inventory,
                        viewPanel.drawer.id,
                        item.name
                      )
                    : undefined;
                  const addedQty = viewPanel.drawer
                    ? restockAddedByKey.get(
                        `${viewPanel.drawer.id}::${item.name.toLowerCase()}`
                      ) ?? 0
                    : 0;

                  return (
                    <li
                      key={`${item.code}-${item.name}`}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                        activeBorrow
                          ? "border-[var(--border-amber)] bg-[var(--callout-amber-bg)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-card-inner)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="w-[4.75rem] shrink-0 font-mono text-xs font-bold text-[var(--text-secondary)]">
                          {item.code}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold leading-snug text-[var(--text-primary)]">
                            {item.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                            <span>{item.locationCode}</span>
                            {activeBorrow ? (
                              <span className="rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[0.65rem] font-extrabold text-[var(--accent-amber)]">
                                Hiniram ni {activeBorrow.borrowerName} · Borrowed
                              </span>
                            ) : (
                              <span className="rounded-full bg-[var(--accent-teal-soft)] px-2 py-0.5 text-[0.62rem] font-bold text-[var(--accent-teal)]">
                                Available
                              </span>
                            )}
                            {addedQty > 0 ? (
                              <span className="rounded-full border border-[var(--border-teal)] px-2 py-0.5 text-[0.62rem] font-bold text-[var(--accent-teal)]">
                                +{addedQty} restocked
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <span className="shrink-0 text-xs font-bold text-[var(--text-primary)]">
                        {item.qtyLabel}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* UNIFIED SCAN -> (BORROW | RETURN | RESTOCK) MODAL */}
      <AccessibleModal
        open={scanModalOpen}
        onClose={closeUnifiedScanModal}
        titleId="tools-unified-scan-title"
        title={
          scannedPanel
            ? `Na-scan: ${scannedPanel.heading}`
            : `Scan QR · ${viewPanel.qrCode}`
        }
        subtitle={
          scannedPanel
            ? scannedPanel.subheading
            : "I-scan ang QR code ng locker para lumabas ang Borrow, Return, at Restock options."
        }
      >
        {!scannedPanel ? (
          <div className="space-y-3">
            <LiveQrScanner onCodeDetected={handleCodeDetected} />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3.5 py-2.5 text-xs">
              <span className="text-[var(--text-muted)]">
                Selected locker:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {viewPanel.qrCode}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => handleCodeDetected(viewPanel.qrCode)}
                className="rounded-lg bg-[var(--accent-teal)] px-3 py-1.5 text-xs font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
              >
                Simulate Scan ({viewPanel.qrCode})
              </button>
            </div>
            {scanError ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-danger)]"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{scanError}</span>
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Step 2: Action Switcher (Borrow | Return | Restock) */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={openBorrowStep}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-extrabold transition ${
                  lockerAction === "borrow"
                    ? "border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                    : "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
                }`}
              >
                <ArrowUpFromLine className="size-4" aria-hidden="true" />
                <span>Borrow</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActionFeedback(null);
                  setLockerAction("return");
                }}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-extrabold transition ${
                  lockerAction === "return"
                    ? "border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                    : "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
                }`}
              >
                <ArrowDownToLine className="size-4" aria-hidden="true" />
                <span>Return</span>
              </button>

              <button
                type="button"
                onClick={openRestockStep}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-extrabold transition ${
                  lockerAction === "restock"
                    ? "border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                    : "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-primary)] hover:border-[var(--accent-teal)]"
                }`}
              >
                <PackagePlus className="size-4" aria-hidden="true" />
                <span>Restock</span>
              </button>
            </div>

            {lockerAction === "choose" ? (
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-4 text-center text-xs text-[var(--text-muted)]">
                Pumili ng aksyon sa itaas: <strong>Borrow</strong> (humiram),{" "}
                <strong>Return</strong> (magbalik), o <strong>Restock</strong>{" "}
                (magdagdag ng stock).
              </p>
            ) : null}

            {/* BORROW FORM */}
            {lockerAction === "borrow" ? (
              <form onSubmit={handleConfirmBorrow} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="duty-borrow-item"
                    className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                  >
                    Piliin ang item sa {scannedPanel.heading}
                  </label>
                  <select
                    id="duty-borrow-item"
                    value={borrowItem}
                    onChange={(e) => setBorrowItem(e.target.value)}
                    className="ashai-control"
                  >
                    {scannedPanel.items.map((item) => (
                      <option key={`${item.code}-${item.name}`} value={item.name}>
                        {item.code} · {item.name} ({item.qtyLabel})
                      </option>
                    ))}
                    <option value="__other__">Others (i-type)...</option>
                  </select>

                  {borrowItem === "__other__" ? (
                    <input
                      type="text"
                      value={borrowCustomItem}
                      onChange={(e) => setBorrowCustomItem(e.target.value)}
                      placeholder="Ilagay ang pangalan ng item..."
                      className="ashai-control mt-2"
                    />
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="duty-borrow-qty"
                    className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                  >
                    Dami (Quantity)
                  </label>
                  <input
                    id="duty-borrow-qty"
                    type="number"
                    min={1}
                    max={99}
                    value={borrowQty}
                    onChange={(e) =>
                      setBorrowQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="ashai-control w-28"
                  />
                </div>

                <p className="rounded-xl border border-[var(--border-amber)] bg-[var(--callout-amber-bg)] px-3 py-2 text-xs text-[var(--callout-amber-text)]">
                  Pagkakumpirma, magkakaroon ito ng highlight na{" "}
                  <strong className="text-[var(--accent-amber)]">
                    &ldquo;Hiniram ni {state.profile.fullName}&rdquo;
                  </strong>{" "}
                  na makikita ng lahat ng interns at super admin.
                </p>

                {actionFeedback ? (
                  <p className="text-xs font-semibold text-[var(--accent-danger)]">
                    {actionFeedback}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeUnifiedScanModal}
                    className="ashai-tap-target rounded-xl border border-[var(--border-control)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
                  >
                    Confirm Borrow
                  </button>
                </div>
              </form>
            ) : null}

            {/* RETURN LIST (Only items borrowed by logged-in intern) */}
            {lockerAction === "return" ? (
              <div className="space-y-3">
                {myUnreturnedForScannedLocker.length === 0 ? (
                  <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-4 text-center text-xs text-[var(--text-muted)]">
                    Wala kang hiniram na item na kailangang ibalik ngayon.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {myUnreturnedForScannedLocker.map((rec) => (
                      <li
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-amber)] bg-[var(--callout-amber-bg)] p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--text-primary)]">
                            {rec.itemName}
                            {rec.quantity && rec.quantity > 1
                              ? ` (×${rec.quantity})`
                              : ""}
                          </p>
                          <p className="text-xs text-[var(--accent-amber)]">
                            Hiniram ni {rec.borrowerName} · {rec.qrCode} ·{" "}
                            {rec.borrowedAtLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleConfirmReturn(rec.id)}
                          className="ashai-tap-target inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-teal)] px-3.5 py-2 text-xs font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          <span>Confirm Return</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {/* RESTOCK FORM */}
            {lockerAction === "restock" ? (
              <form onSubmit={handleConfirmRestock} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="duty-restock-item"
                    className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                  >
                    Piliin ang item na ire-restock sa {scannedPanel.heading}
                  </label>
                  <select
                    id="duty-restock-item"
                    value={restockItem}
                    onChange={(e) => setRestockItem(e.target.value)}
                    className="ashai-control"
                  >
                    {scannedPanel.items.map((item) => (
                      <option key={`${item.code}-${item.name}`} value={item.name}>
                        {item.code} · {item.name} ({item.qtyLabel})
                      </option>
                    ))}
                    <option value="__other__">Others (i-type)...</option>
                  </select>

                  {restockItem === "__other__" ? (
                    <input
                      type="text"
                      value={restockCustomItem}
                      onChange={(e) => setRestockCustomItem(e.target.value)}
                      placeholder="Ilagay ang pangalan ng item..."
                      className="ashai-control mt-2"
                    />
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="duty-restock-qty"
                    className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                  >
                    Dagdag na bilang (+Quantity)
                  </label>
                  <input
                    id="duty-restock-qty"
                    type="number"
                    min={1}
                    max={999}
                    value={restockQty}
                    onChange={(e) =>
                      setRestockQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="ashai-control w-28"
                  />
                </div>

                {actionFeedback ? (
                  <p className="text-xs font-semibold text-[var(--accent-danger)]">
                    {actionFeedback}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeUnifiedScanModal}
                    className="ashai-tap-target rounded-xl border border-[var(--border-control)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-xs font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
                  >
                    Confirm Restock
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        )}
      </AccessibleModal>
    </div>
  );
}
