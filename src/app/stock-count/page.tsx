"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Printer, QrCode, Settings } from "lucide-react";
import { AccessibleModal } from "@/components/AccessibleModal";
import { QrCodeGraphic } from "@/components/inventory/QrCodeGraphic";
import {
  FLOOR_CATEGORIES,
  OFFICE_SECTIONS,
  type CompartmentOption,
  type InventoryItemEntry,
  type OfficeSection,
} from "@/lib/officeLocations";

type ActiveSelection =
  | { kind: "section"; section: OfficeSection }
  | {
      kind: "compartment";
      section: OfficeSection;
      unitName: string;
      compartment: CompartmentOption;
    };

export default function StockCountPage() {
  const [activeCategory, setActiveCategory] = useState<string>("office");
  const [selection, setSelection] = useState<ActiveSelection>({
    kind: "section",
    section: OFFICE_SECTIONS[0],
  });
  const [shelfModalOpen, setShelfModalOpen] = useState(false);

  const activePanel = useMemo(() => {
    if (selection.kind === "section") {
      const sec = selection.section;
      const items: InventoryItemEntry[] =
        sec.directItems.length > 0
          ? sec.directItems
          : sec.units.flatMap((u) => u.compartments.flatMap((c) => c.items));
      return {
        heading: sec.id,
        subheading: sec.subtitle,
        qrCode: sec.qrCode,
        pinX: sec.pinX,
        pinY: sec.pinY,
        pinLabel: sec.id,
        totalCount: sec.totalCount,
        items,
      };
    }

    const { section, unitName, compartment } = selection;
    return {
      heading: `${section.id} · ${unitName} ${compartment.letter}`,
      subheading: `${section.subtitle} · ${compartment.label}`,
      qrCode: compartment.qrCode,
      pinX: compartment.pinX,
      pinY: compartment.pinY,
      pinLabel: `${section.id}-${compartment.letter}`,
      totalCount: compartment.count,
      items: compartment.items,
    };
  }, [selection]);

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
          <Link
            href="/inventory"
            className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            Scanner
          </Link>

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

            <button
              type="button"
              onClick={() => setShelfModalOpen(true)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border-control)] bg-[var(--bg-card-inner)] px-2.5 py-1 text-[0.7rem] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
            >
              <QrCode className="size-3.5" aria-hidden="true" />
              <span>QR</span>
            </button>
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

          {/* WHAT IS HERE · 20 */}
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
                {activePanel.items.map((item) => (
                  <li
                    key={`${item.code}-${item.name}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="w-[4.75rem] shrink-0 font-mono text-xs font-bold text-[var(--text-secondary)]">
                        {item.code}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {item.locationCode}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 text-xs font-bold text-[var(--text-primary)]">
                      {item.qtyLabel}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3.5 pt-1">
              <button
                type="button"
                onClick={() => setShelfModalOpen(true)}
                className="text-xs font-semibold text-[var(--accent-teal)] hover:underline"
              >
                Open shelf page
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Shelf QR Modal */}
      <AccessibleModal
        open={shelfModalOpen}
        onClose={() => setShelfModalOpen(false)}
        titleId="shelf-qr-title"
        title={activePanel.heading}
        subtitle={`${activePanel.subheading} · ${activePanel.qrCode}`}
      >
        <div className="flex flex-col items-center space-y-4 text-center">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-[#07100e]">
            <QrCodeGraphic value={activePanel.qrCode} size={180} />
            <p className="mt-2 font-mono text-sm font-extrabold">
              {activePanel.qrCode}
            </p>
            <p className="text-xs font-semibold text-[#475955]">
              {activePanel.subheading}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="ashai-tap-target inline-flex items-center gap-2 rounded-xl border border-[var(--border-control)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]"
            >
              <Printer className="size-4" aria-hidden="true" />
              <span>Print QR</span>
            </button>
            <button
              type="button"
              onClick={() => setShelfModalOpen(false)}
              className="ashai-tap-target rounded-xl bg-[var(--accent-teal)] px-4 py-2 text-sm font-extrabold text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
            >
              Close
            </button>
          </div>
        </div>
      </AccessibleModal>
    </div>
  );
}
