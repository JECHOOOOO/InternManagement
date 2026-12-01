"use client";

import { useState } from "react";
import { Camera, CheckCircle2, Trash2 } from "lucide-react";

interface CountCategory {
  id: string;
  label: string;
  dotColor: string;
}

const COUNT_CATEGORIES: CountCategory[] = [
  { id: "screen-frame", label: "Screen frame", dotColor: "bg-[#4dc4b2]" },
  { id: "tela", label: "Tela", dotColor: "bg-[#2dd4bf]" },
  { id: "thread", label: "Thread", dotColor: "bg-[#38bdf8]" },
  { id: "printer-ink", label: "Printer ink", dotColor: "bg-[#f87171]" },
  { id: "3d-filament", label: "3D Filament", dotColor: "bg-[#a78bfa]" },
  { id: "tape-glue", label: "Tape & glue", dotColor: "bg-[#f59e0b]" },
  { id: "ribbon-label", label: "Ribbon & label", dotColor: "bg-[#f472b6]" },
  { id: "paper-forms", label: "Paper & forms", dotColor: "bg-[#60a5fa]" },
  { id: "office-supplies", label: "Office supplies", dotColor: "bg-[#4ade80]" },
  { id: "iba-pa", label: "Iba pa", dotColor: "bg-[#94a3b8]" },
];

const FRAME_SIZES = [
  "21x29",
  "19x25",
  "21x25",
  "27x21",
  "29x21",
  "30x40",
  "22x17",
  "25x19",
  "25x21",
  "29x20.625",
  "28x20.714",
  "21x24",
  "24x18",
  "27x20.625",
  "28.625x20.714",
  "Iba",
];

const MESH_COUNTS = ["100", "110", "120", "140", "160", "200", "230", "305"];

const RACK_ADDRESSES = [
  "S1A",
  "S1B",
  "S2A",
  "S2B",
  "S3A",
  "S3B",
  "R1A",
  "R1B",
  "OF1",
  "OF3-L1A",
  "OF4-S2D",
];

const LOCATIONS = [
  "Office",
  "1st Floor prod area",
  "2nd Floor prod area",
  "Warehouse Raw",
  "Warehouse Reefer",
  "Dark Room",
];

type FrameCondition = "Ayos" | "May butas" | "Sira";

interface SavedCountEntry {
  id: string;
  category: string;
  frameCode: string;
  meshCount: string;
  frameSize: string;
  rackAddress: string;
  hasDesign: "Wala" | "May design";
  condition: FrameCondition;
  location: string;
  subLocation: string;
  photoDataUrl?: string;
  countedBy: string;
  timeLabel: string;
}

export function StockCountPanel({
  counterName,
  onAnnounce,
}: {
  counterName: string;
  onAnnounce: (msg: string) => void;
}) {
  const [categoryId, setCategoryId] = useState("screen-frame");
  const [frameCode, setFrameCode] = useState("");
  const [meshCount, setMeshCount] = useState("");
  const [frameSize, setFrameSize] = useState("");
  const [rackAddress, setRackAddress] = useState("");
  const [hasDesign, setHasDesign] = useState<"Wala" | "May design">("Wala");
  const [condition, setCondition] = useState<FrameCondition>("Ayos");
  const [location, setLocation] = useState("Office");
  const [subLocation, setSubLocation] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );
  const [entries, setEntries] = useState<SavedCountEntry[]>([]);

  const activeCategoryLabel =
    COUNT_CATEGORIES.find((c) => c.id === categoryId)?.label ?? "Screen frame";

  const canSave = frameCode.trim().length > 0;

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const nowLabel = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());

    const created: SavedCountEntry = {
      id: `cnt-${Date.now()}`,
      category: activeCategoryLabel,
      frameCode: frameCode.trim(),
      meshCount: meshCount || "—",
      frameSize: frameSize || "—",
      rackAddress: rackAddress || "—",
      hasDesign,
      condition,
      location,
      subLocation: subLocation.trim(),
      photoDataUrl,
      countedBy: counterName,
      timeLabel: nowLabel,
    };

    setEntries((prev) => [created, ...prev]);
    // Keep location & rack for the next frame per banner copy!
    setFrameCode("");
    setPhotoDataUrl(undefined);
    onAnnounce(`Saved count: ${created.frameCode} (${created.location}).`);
  };

  const handleClearAll = () => {
    setFrameCode("");
    setMeshCount("");
    setFrameSize("");
    setRackAddress("");
    setHasDesign("Wala");
    setCondition("Ayos");
    setLocation("Office");
    setSubLocation("");
    setPhotoDataUrl(undefined);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] xl:items-start">
      {/* LEFT: Exact Stock Count Form from Video */}
      <form
        onSubmit={handleSave}
        className="ashai-card space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
      >
        {/* Category Pills with Colored Dots */}
        <div
          role="group"
          aria-label="Stock count categories"
          className="flex flex-wrap gap-2"
        >
          {COUNT_CATEGORIES.map((cat) => {
            const selected = cat.id === categoryId;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setCategoryId(cat.id)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  selected
                    ? "border-[var(--border-teal)] bg-[var(--accent-teal-soft)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card-inner)] text-[var(--text-secondary)] hover:border-[var(--border-control)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${cat.dotColor}`}
                />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Teal Hint Banner */}
        <div className="rounded-xl border border-[var(--border-teal)] bg-[var(--accent-teal-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-teal)]">
          Isang frame, isang save. Mananatili ang lugar para sa susunod na
          frame.
        </div>

        {/* Frame Number / Code + Mesh Count */}
        <div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sc-frame-code"
                className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
              >
                Frame number / code
              </label>
              <input
                id="sc-frame-code"
                type="text"
                value={frameCode}
                onChange={(e) => setFrameCode(e.target.value)}
                placeholder="hal. 120-1003"
                className="ashai-control"
              />
            </div>

            <div>
              <label
                htmlFor="sc-mesh-count"
                className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
              >
                Mesh count
              </label>
              <select
                id="sc-mesh-count"
                value={meshCount}
                onChange={(e) => setMeshCount(e.target.value)}
                className="ashai-control"
              >
                <option value="">— piliin —</option>
                {MESH_COUNTS.map((mesh) => (
                  <option key={mesh} value={mesh}>
                    {mesh}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-1.5 text-[0.7rem] text-[var(--text-muted)]">
            Number ito sa asul na sticker (mesh-serial). Ang laki ay nasa pulang
            sticker.
          </p>
        </div>

        {/* Laki ng frame */}
        <div>
          <p className="mb-2 text-xs font-bold text-[var(--text-primary)]">
            Laki ng frame
          </p>
          <div className="flex flex-wrap gap-2">
            {FRAME_SIZES.map((size) => {
              const selected = frameSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFrameSize(selected ? "" : size)}
                  className={`min-h-8 rounded-full border px-3 py-1 text-xs font-bold transition ${
                    selected
                      ? "border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-ink)]"
                      : "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-secondary)] hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {/* Address ng frame */}
        <div>
          <label
            htmlFor="sc-rack-address"
            className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
          >
            Address ng frame{" "}
            <span className="font-normal text-[var(--text-muted)]">
              — kung nasaaang rack, hal. S3A
            </span>
          </label>
          <select
            id="sc-rack-address"
            value={rackAddress}
            onChange={(e) => setRackAddress(e.target.value)}
            className="ashai-control"
          >
            <option value="">— piliin ang rack —</option>
            {RACK_ADDRESSES.map((rack) => (
              <option key={rack} value={rack}>
                {rack}
              </option>
            ))}
          </select>
        </div>

        {/* May design pa ba (naka-burn)? */}
        <div>
          <p className="mb-2 text-xs font-bold text-[var(--text-primary)]">
            May design pa ba (naka-burn)?
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {(["Wala", "May design"] as const).map((opt) => {
              const selected = hasDesign === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setHasDesign(opt)}
                  className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    selected
                      ? "border-[var(--border-teal)] bg-[var(--accent-teal-soft)] text-[var(--text-primary)]"
                      : "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Condition */}
        <div>
          <p className="mb-2 text-xs font-bold text-[var(--text-primary)]">
            Condition
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                {
                  value: "Ayos",
                  active:
                    "border-[var(--border-teal)] bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]",
                  idle: "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--accent-teal)]/80",
                },
                {
                  value: "May butas",
                  active:
                    "border-[var(--border-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]",
                  idle: "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--accent-amber)]/80",
                },
                {
                  value: "Sira",
                  active:
                    "border-[var(--accent-danger)] bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]",
                  idle: "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--accent-danger)]/80",
                },
              ] as const
            ).map((item) => {
              const selected = condition === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCondition(item.value)}
                  className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    selected ? item.active : item.idle
                  }`}
                >
                  {item.value}
                </button>
              );
            })}
          </div>
        </div>

        {/* Nasaang lugar? */}
        <div>
          <label
            htmlFor="sc-location"
            className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
          >
            Nasaang lugar?
          </label>
          <select
            id="sc-location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="ashai-control"
          >
            {LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        {/* Saan doon? */}
        <div>
          <label
            htmlFor="sc-sub-location"
            className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
          >
            Saan doon?{" "}
            <span className="font-normal text-[var(--text-muted)]">
              — optional, pero ito ang nagtuturo
            </span>
          </label>
          <input
            id="sc-sub-location"
            type="text"
            value={subLocation}
            onChange={(e) => setSubLocation(e.target.value)}
            placeholder="hal. Rack 2, pangatlong patong"
            className="ashai-control"
          />
        </div>

        {/* Picture */}
        <div>
          <p className="mb-1.5 text-xs font-bold text-[var(--text-primary)]">
            Picture{" "}
            <span className="font-normal text-[var(--text-muted)]">
              — optional, but it settles arguments
            </span>
          </p>

          {photoDataUrl ? (
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--accent-teal)]">
                  Frame photo attached
                </span>
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(undefined)}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent-danger)] hover:underline"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoDataUrl}
                alt="Frame count preview"
                className="max-h-48 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
              />
            </div>
          ) : (
            <label className="flex min-h-24 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-control)] bg-[var(--bg-card-inner)] px-4 py-6 text-xs font-bold text-[var(--text-secondary)] transition hover:border-[var(--accent-teal)] hover:text-[var(--text-primary)]">
              <Camera className="size-4" aria-hidden="true" />
              <span>Kunan ang frame</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {/* Submit & Clear Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            disabled={!canSave}
            className={`ashai-tap-target w-full rounded-xl px-4 py-3 text-xs font-extrabold tracking-wide uppercase transition ${
              canSave
                ? "bg-[var(--accent-teal)] text-[var(--accent-teal-ink)] hover:bg-[var(--accent-teal-hover)]"
                : "border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] text-[var(--text-muted)] opacity-75"
            }`}
          >
            I-SAVE AT SUSUNOD NA FRAME
          </button>

          {!canSave ? (
            <p className="text-center text-[0.72rem] font-medium text-[var(--accent-danger)]">
              I-type ang number ng frame (asul na sticker, hal. 120-1003).
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleClearAll}
            className="ashai-tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-control)] hover:text-[var(--text-primary)]"
          >
            Clear all
          </button>

          <p className="text-center text-[0.7rem] text-[var(--text-muted)]">
            Hindi ito nagbabago ng stock. Ang inilalagay mo dito ay para i-check
            ng iba.
          </p>
        </div>
      </form>

      {/* RIGHT: Count Log & Duplicate Check Notice */}
      <aside className="ashai-card space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <h2 className="text-[0.68rem] font-bold tracking-[0.12em] text-[var(--text-muted)] uppercase">
            Mga na-count ngayon · {entries.length}
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          Bawat count ay may pangalan at oras. Kapag dalawa ang nag-count sa
          same rack, makikita ito sa taas para ma-check.
        </p>

        {entries.length === 0 ? (
          <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">
            Wala pang na-save na frame count sa session na ito.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--text-primary)]">
                    <CheckCircle2
                      className="size-3.5 text-[var(--accent-teal)]"
                      aria-hidden="true"
                    />
                    {entry.frameCode}
                  </span>
                  <span className="text-[0.68rem] text-[var(--text-muted)]">
                    {entry.timeLabel}
                  </span>
                </div>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {entry.category} · Mesh {entry.meshCount} · {entry.frameSize}{" "}
                  · {entry.condition}
                </p>
                <p className="mt-0.5 text-[0.7rem] text-[var(--text-muted)]">
                  {entry.location}
                  {entry.rackAddress !== "—" ? ` · ${entry.rackAddress}` : ""}
                  {entry.subLocation ? ` (${entry.subLocation})` : ""} ·{" "}
                  {entry.countedBy}
                </p>
                {entry.photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={entry.photoDataUrl}
                    alt={`Frame ${entry.frameCode}`}
                    className="mt-2 max-h-32 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
