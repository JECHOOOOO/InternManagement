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
  Search,
  X,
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

  // Read-only preview selection (null by default — click a locker/section to preview, click again to hide)
  const [previewSelection, setPreviewSelection] =
    useState<ActiveSelection | null>(null);

  // Item search bar right below SCAN QR
  const [itemSearch, setItemSearch] = useState("");

  // Top Big QR Scan button -> opens modal containing Scanner + Borrow / Return / Restock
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

  const searchableItems = useMemo(() => {
    const entries: {
      item: InventoryItemEntry;
      drawerId: string;
      locationLabel: string;
      selection: ActiveSelection;
    }[] = [];

    for (const sec of OFFICE_SECTIONS) {
      for (const item of sec.directItems) {
        const drawer =
          state.inventory.drawers.find((d) => d.qrCode === sec.qrCode) ??
          state.inventory.drawers.find((d) =>
            d.storageName.startsWith(sec.id)
          );
        entries.push({
          item,
          drawerId: drawer?.id ?? sec.id,
          locationLabel: `${sec.id} · ${sec.subtitle}`,
          selection: {
            kind: "section",
            section: sec,
            matchedItemCode: item.code,
          },
        });
      }
      for (const unit of sec.units) {
        for (const comp of unit.compartments) {
          for (const item of comp.items) {
            entries.push({
              item,
              drawerId: comp.id,
              locationLabel: `${comp.qrCode} · ${unit.name} · ${comp.label}`,
              selection: {
                kind: "compartment",
                section: sec,
                unitName: unit.name,
                compartment: comp,
                matchedItemCode: item.code,
              },
            });
          }
        }
      }
    }
    return entries;
  }, [state.inventory.drawers]);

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

  const itemSearchResults = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    const compactQ = q.replace(/[^a-z0-9]/g, "");
    if (!q) return [];

    // Check if query matches a locker/section QR code directly
    const directQrMatch = findOfficeLocationByCode(q);
    const matchedItems = searchableItems
      .filter(({ item, locationLabel }) => {
        const compactCodeStr = item.code.toLowerCase().replace(/[^a-z0-9]/g, "");
        const compactLocStr = item.locationCode
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.locationCode.toLowerCase().includes(q) ||
          locationLabel.toLowerCase().includes(q) ||
          (compactQ.length >= 2 &&
            (compactCodeStr.includes(compactQ) ||
              compactLocStr.includes(compactQ)))
        );
      })
      .slice(0, 12);

    if (matchedItems.length === 0 && directQrMatch) {
      const panel = resolvePanel(directQrMatch);
      return [
        {
          item: {
            code: panel.qrCode,
            name: panel.subheading,
            locationCode: panel.qrCode,
            qtyLabel: `${panel.totalCount} items`,
          },
          drawerId: panel.drawer?.id ?? panel.qrCode,
          locationLabel: `Locker / Section · ${panel.heading}`,
          selection: directQrMatch,
        },
      ];
    }

    return matchedItems;
  }, [itemSearch, searchableItems, resolvePanel]);

  const previewPanel = useMemo(
    () => (previewSelection ? resolvePanel(previewSelection) : null),
    [resolvePanel, previewSelection]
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
        `Hindi nakita ang locker code "${cleaned}". Subukan ang OF3-L1A, OF4-S2D, OF1, o OF2.`
      );
      return;
    }
    setScanError(null);
    setPreviewSelection(match);
    setScannedTarget(match);
    setLockerAction("choose");
    setActionFeedback(null);
  }, []);

  const openScanModal = () => {
    setScanError(null);
    setScannedTarget(null);
    setLockerAction("choose");
    setActionFeedback(null);
    setScanModalOpen(true);
  };

  const clearScannedLocker = () => {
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
    clearScannedLocker();
  };

  const handleConfirmReturn = (recordId: string) => {
    returnInventoryAfterScan(recordId);
    clearScannedLocker();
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
    clearScannedLocker();
  };

  return (
    <div className="space-y-6">
      {/* 1. BIG PROMINENT QR SCAN BUTTON + ITEM SEARCH BAR */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={openScanModal}
          className="ashai-tap-target group flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-[var(--accent-teal)] bg-[var(--accent-teal)] px-6 py-4 text-[var(--accent-teal-ink)] shadow-sm transition hover:bg-[var(--accent-teal-hover)]"
        >
          <ScanLine className="size-6 shrink-0" aria-hidden="true" />
          <span className="text-lg font-extrabold tracking-wide uppercase">
            SCAN QR
          </span>
        </button>

        {/* Item Search Bar */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
            placeholder="Mag-search ng item (hal. Ribbon, Cable, Keyboard, MSC-0012)..."
            aria-label="Mag-search ng item"
            className="ashai-control w-full pr-10 pl-10 text-sm"
          />
          {itemSearch ? (
            <button
              type="button"
              onClick={() => setItemSearch("")}
              aria-label="Clear item search"
              className="absolute top-1/2 right-2.5 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Item Search Results */}
        {itemSearch.trim() ? (
          <section
            aria-label="Item search results"
            className="ashai-card rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-card)] p-3.5"
          >
            <p className="mb-2 text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase">
              Search Results · {itemSearchResults.length}
            </p>
            {itemSearchResults.length === 0 ? (
              <p className="py-3 text-center text-xs text-[var(--text-muted)]">
                Walang nakitang item para sa &ldquo;{itemSearch.trim()}&rdquo;.
              </p>
            ) : (
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
                {itemSearchResults.map((entry) => {
                  const activeBorrow = getActiveBorrowForItem(
                    state.inventory,
                    entry.drawerId,
                    entry.item.name
                  );
                  return (
                    <li
                      key={`${entry.drawerId}-${entry.item.code}-${entry.item.name}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewSelection(entry.selection);
                          setItemSearch("");
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3 py-2 text-left transition hover:border-[var(--accent-teal)] hover:bg-[var(--bg-card-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-[4.5rem] shrink-0 font-mono text-xs font-bold text-[var(--accent-teal)]">
                            {entry.item.code}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                              {entry.item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                              <span>{entry.locationLabel}</span>
                              {activeBorrow ? (
                                <span className="rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[0.62rem] font-extrabold text-[var(--accent-amber)]">
                                  Hiniram ni {activeBorrow.borrowerName}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-[var(--text-primary)]">
                          {entry.item.qtyLabel}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}
      </div>

      {/* SCANNER + POST-SCAN (BORROW / RETURN / RESTOCK) MODAL */}
      <AccessibleModal
        open={scanModalOpen}
        onClose={clearScannedLocker}
        titleId="tools-scan-modal-title"
        title={
          scannedPanel
            ? `Na-scan: ${scannedPanel.heading}`
            : "Scan QR ng Locker"
        }
        subtitle={
          scannedPanel
            ? scannedPanel.subheading
            : "Itutok ang camera sa QR code ng locker o i-type ang code sa ibaba."
        }
      >
        <div className="space-y-4">
          {!scannedPanel ? (
            <>
              <LiveQrScanner onCodeDetected={handleCodeDetected} />

              {scanError ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 rounded-xl border border-[var(--accent-danger)]/40 bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-danger)]"
                >
                  <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                  <span>{scanError}</span>
                </p>
              ) : null}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3.5 py-2">
                <span className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--accent-teal)] uppercase">
                  Na-scan na Locker · {scannedPanel.qrCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setScannedTarget(null);
                    setLockerAction("choose");
                    setActionFeedback(null);
                  }}
                  className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--accent-teal)]"
                >
                  Scan ulit
                </button>
              </div>

            {/* 3 Options: Borrow | Return | Restock */}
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
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5 text-center text-xs text-[var(--text-muted)]">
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
                    onClick={clearScannedLocker}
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

            {/* RETURN LIST */}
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
                    onClick={clearScannedLocker}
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
        </div>
      </AccessibleModal>

      {/* 2. READ-ONLY PREVIEW: OFFICE SECTIONS (OF1–OF4) & OFFICE LOCATION MAP */}
      <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--text-primary)] bg-[var(--text-primary)] px-3.5 py-1 text-xs font-extrabold text-[var(--bg-card)]">
              <span>Office</span>
              <span className="opacity-75">{officeTotalCount}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
              <Eye
                className="size-3.5 text-[var(--accent-teal)]"
                aria-hidden="true"
              />
              <span>
                Pindutin ang locker (A, B, C) o section para makita ang mapa at
                laman — pindutin ulit para itago
              </span>
            </span>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-5 ${
            previewPanel
              ? "lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start"
              : ""
          }`}
        >
          {/* LEFT: OF1–OF4 Sections & Lockers Preview */}
          <div
            className={
              previewPanel
                ? "space-y-3"
                : "grid grid-cols-1 gap-3 md:grid-cols-2 md:items-start"
            }
          >
            {OFFICE_SECTIONS.map((sec) => {
              const isSectionSelected =
                previewSelection?.kind === "section" &&
                previewSelection.section.id === sec.id;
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
                    onClick={() =>
                      setPreviewSelection((prev) =>
                        prev?.kind === "section" && prev.section.id === sec.id
                          ? null
                          : { kind: "section", section: sec }
                      )
                    }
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
                                previewSelection?.kind === "compartment" &&
                                previewSelection.compartment.id === comp.id;
                              return (
                                <button
                                  key={comp.id}
                                  type="button"
                                  onClick={() =>
                                    setPreviewSelection((prev) =>
                                      prev?.kind === "compartment" &&
                                      prev.compartment.id === comp.id
                                        ? null
                                        : {
                                            kind: "compartment",
                                            section: sec,
                                            unitName: unit.name,
                                            compartment: comp,
                                          }
                                    )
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

          {/* RIGHT: Toggleable Office Location Map + Read-Only WHAT IS HERE Preview */}
          {previewPanel ? (
            <section className="ashai-card space-y-4 rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-card)] p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                    {previewPanel.heading}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                    {previewPanel.subheading}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-2.5 py-1 text-[0.68rem] font-semibold text-[var(--text-muted)]">
                    <QrCode
                      className="size-3 text-[var(--accent-teal)]"
                      aria-hidden="true"
                    />
                    <span>{previewPanel.qrCode} · Preview</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewSelection(null)}
                    aria-label="Itago ang preview"
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border-control)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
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
                  aria-label={`Selected location ${previewPanel.pinLabel}`}
                  style={{
                    left: `${previewPanel.pinX}%`,
                    top: `${previewPanel.pinY}%`,
                  }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
                >
                  <span className="relative mx-auto flex size-6 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/50" />
                    <span className="relative inline-flex size-4 rounded-full border-2 border-red-600 bg-white/80 shadow" />
                  </span>
                  <span className="mt-1 block whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-center text-[0.65rem] font-extrabold text-white shadow">
                    {previewPanel.pinLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* WHAT IS HERE (Read-Only Preview + Live Borrow Highlights) */}
            <div>
              <h3 className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase">
                WHAT IS HERE · {previewPanel.totalCount} (READ-ONLY PREVIEW)
              </h3>

              {previewPanel.items.length === 0 ? (
                <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-4 py-4 text-xs text-[var(--text-muted)]">
                  Walang nakalistang item sa locker na ito.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {previewPanel.items.map((item) => {
                    const activeBorrow = previewPanel.drawer
                      ? getActiveBorrowForItem(
                          state.inventory,
                          previewPanel.drawer.id,
                          item.name
                        )
                      : undefined;
                    const addedQty = previewPanel.drawer
                      ? restockAddedByKey.get(
                          `${previewPanel.drawer.id}::${item.name.toLowerCase()}`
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
                                  Hiniram ni {activeBorrow.borrowerName} ·
                                  Borrowed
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
          ) : null}
        </div>
      </div>
    </div>
  );
}
