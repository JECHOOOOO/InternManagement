"use client";

import { useState } from "react";
import { Check, Printer, RotateCw } from "lucide-react";

interface LabelCategoryConfig {
  id: string;
  label: string;
  count: number;
  bannerTitle: string;
  bannerDesc: string;
}

const LABEL_CATEGORIES: LabelCategoryConfig[] = [
  {
    id: "arrived-materials",
    label: "Arrived materials",
    count: 0,
    bannerTitle: "MATERYAL NA DUMATING · 0 item",
    bannerDesc:
      "Na-receive at na-transfer na ang mga ito. Isang QR sticker kada roll o kada pakete. Ito ang ii-scan ng gagamit ng materyal — SKU nito sa inventory ang code.",
  },
  {
    id: "rolls-arriving",
    label: "Rolls arriving",
    count: 0,
    bannerTitle: "ROLLS ARRIVING · 0 item",
    bannerDesc:
      "Mga tela o roll na parating pa lang. Kapag dumating na at na-receive, pwedeng i-print agad ang QR sticker bawat roll.",
  },
  {
    id: "rolls-on-shelf",
    label: "Rolls on shelf",
    count: 0,
    bannerTitle: "ROLLS ON SHELF · 0 item",
    bannerDesc:
      "Mga nakaimbak na roll sa istante. I-reprint ang QR sticker kung nasira o nabura ang label.",
  },
  {
    id: "item-sku",
    label: "Item SKU",
    count: 355,
    bannerTitle: "ITEM SKU · 355 items",
    bannerDesc:
      "Lahat ng active inventory items na may SKU. Piliin ang mga kailangang i-print na QR sticker.",
  },
  {
    id: "paint-cans",
    label: "Paint cans",
    count: 185,
    bannerTitle: "PAINT CANS · 185 items",
    bannerDesc:
      "QR labels para sa mga lata ng pintura sa shop at dark room (kasama ang kulay at batch code).",
  },
  {
    id: "paint-mix",
    label: "Paint mix (Timpla)",
    count: 0,
    bannerTitle: "PAINT MIX (TIMPLA) · 0 item",
    bannerDesc:
      "Custom mixed ink / timpla na may sariling QR code para madaling mahanap at ma-recheck ang formula.",
  },
  {
    id: "screen-frames",
    label: "Screen frames",
    count: 160,
    bannerTitle: "SCREEN FRAMES · 160 items",
    bannerDesc:
      "QR stickers para sa mga silkscreen frames upang ma-track kung saang rack nakalagay.",
  },
  {
    id: "frame-racks",
    label: "Frame racks",
    count: 40,
    bannerTitle: "FRAME RACKS · 40 items",
    bannerDesc:
      "Rack labels para sa mga lalagyan ng screen frames.",
  },
  {
    id: "locations",
    label: "Locations",
    count: 145,
    bannerTitle: "LOCATIONS · 145 items",
    bannerDesc:
      "QR labels para sa bawat section, locker, at shelf (hal. OF1, OF3-L1A, OF4-S2D).",
  },
];

export function LabelsPanel() {
  const [activeCategoryId, setActiveCategoryId] = useState("arrived-materials");
  const [printerSize, setPrinterSize] = useState("40 × 50 mm — sticker roll");
  const [orientation, setOrientation] = useState<"Patayo" | "Pahiga">("Patayo");
  const [selectAll, setSelectAll] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);

  const activeCategory =
    LABEL_CATEGORIES.find((c) => c.id === activeCategoryId) ??
    LABEL_CATEGORIES[0];

  return (
    <div className="space-y-4">
      {/* Top Row: 9 Category Pills (Left) + Printer Controls Box (Right) */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div
          role="tablist"
          aria-label="Label categories"
          className="flex flex-wrap items-center gap-2 xl:max-w-[33rem]"
        >
          {LABEL_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategoryId;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategoryId(cat.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-control)]"
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={
                    isActive
                      ? "font-semibold opacity-75"
                      : "font-semibold text-[var(--text-muted)]"
                  }
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Printer Settings Bar */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-[0.65rem] font-bold tracking-[0.12em] text-[var(--accent-teal)] uppercase">
            <Printer className="size-3.5" aria-hidden="true" />
            <span>Printer</span>
          </span>

          <label htmlFor="label-printer-size" className="visually-hidden">
            Printer paper size
          </label>
          <select
            id="label-printer-size"
            value={printerSize}
            onChange={(e) => setPrinterSize(e.target.value)}
            className="min-h-9 rounded-xl border border-[var(--border-control)] bg-[var(--bg-input)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent-teal)]"
          >
            <option value="40 × 50 mm — sticker roll">
              40 × 50 mm — sticker roll
            </option>
            <option value="50 × 30 mm — barcode roll">
              50 × 30 mm — barcode roll
            </option>
            <option value="A4 — label sheet">A4 — label sheet</option>
          </select>

          <button
            type="button"
            onClick={() =>
              setOrientation((prev) => (prev === "Patayo" ? "Pahiga" : "Patayo"))
            }
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-control)] bg-[var(--bg-input)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
          >
            <RotateCw className="size-3.5" aria-hidden="true" />
            <span>{orientation}</span>
          </button>
        </div>
      </div>

      {/* Category Info Banner with Teal Top Border */}
      <section className="rounded-2xl border border-[var(--border-subtle)] border-t-2 border-t-[var(--accent-teal)] bg-[var(--bg-card)] px-4 py-3.5">
        <h2 className="text-[0.7rem] font-bold tracking-[0.1em] text-[var(--accent-teal)] uppercase">
          {activeCategory.bannerTitle}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
          {activeCategory.bannerDesc}
        </p>
      </section>

      {/* Queue Table Header Card with Teal Bottom Border */}
      <div className="rounded-2xl border border-[var(--border-subtle)] border-b-2 border-b-[var(--accent-teal)] bg-[var(--bg-card)] px-4 py-3.5">
        <div className="flex items-center justify-between gap-4 text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-secondary)] uppercase">
          <div className="flex items-center gap-4">
            <input
              type="checkbox"
              checked={selectAll}
              onChange={(e) => setSelectAll(e.target.checked)}
              aria-label="Select all label rows"
              className="size-4 rounded border-[var(--border-control)] bg-transparent accent-[var(--accent-teal)]"
            />
            <span className="w-20">SKU</span>
            <span>ITEM</span>
          </div>
          <div className="flex items-center gap-4 pr-2">
            <span>DAMI</span>
            <span>PO AT SUPPLIER</span>
          </div>
        </div>
      </div>

      {/* Helper Footnote */}
      <p className="text-xs text-[var(--text-muted)]">
        Hindi kasama sa &ldquo;I-print lahat&rdquo; ang walang SKU. Sagutin mo
        ang tanong pagkasara ng print dialog — doon lang aalis ang linya sa
        pila.
      </p>

      {/* Completed Queue Card (Tapos na · 1) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5">
        <button
          type="button"
          aria-expanded={doneOpen}
          onClick={() => setDoneOpen((prev) => !prev)}
          className="flex w-full items-center gap-2 text-left text-sm font-bold text-[var(--accent-success)]"
        >
          <Check className="size-4 shrink-0" aria-hidden="true" />
          <span>Tapos na · 1</span>
        </button>

        {doneOpen ? (
          <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-[var(--text-primary)]">
                OF3-L1A
              </span>
              <span className="text-[var(--text-muted)]">
                Printed · 40 × 50 mm
              </span>
            </div>
            <p className="mt-0.5 text-[var(--text-muted)]">
              Office · Section 3 · Locker 1 · Pinakataas (A)
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
