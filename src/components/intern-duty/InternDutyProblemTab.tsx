"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FileWarning,
  SearchX,
} from "lucide-react";
import { useInternApp } from "@/context/InternAppContext";
import type {
  InventoryProblemStatus,
  InventoryProblemType,
} from "@/types/intern";

const PROBLEM_TYPES: {
  id: InventoryProblemType;
  label: string;
  subtitle: string;
  icon: typeof AlertTriangle;
}[] = [
  {
    id: "unreturned",
    label: "Hindi Naibalik",
    subtitle: "Overdue o nakalimutang i-return",
    icon: Clock,
  },
  {
    id: "damaged",
    label: "May Nasira",
    subtitle: "Sira o depektibong gamit",
    icon: FileWarning,
  },
  {
    id: "missing",
    label: "May Nawala",
    subtitle: "Kulang o nawawala sa locker",
    icon: SearchX,
  },
];

const STATUS_LABELS: Record<InventoryProblemStatus, string> = {
  open: "Open",
  under_review: "Under Review",
  resolved: "Resolved",
};

export function InternDutyProblemTab() {
  const { state, reportInventoryProblem, setInventoryProblemStatus } =
    useInternApp();

  const [problemType, setProblemType] =
    useState<InventoryProblemType>("unreturned");
  const [lockerCode, setLockerCode] = useState("OF3-L1A");
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Pumili lamang ng image file (JPG, PNG, o WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      setFormError("Ilagay ang pangalan ng apektadong item.");
      return;
    }
    if (!description.trim()) {
      setFormError("Maglagay ng maikling paliwanag kung ano ang nangyari.");
      return;
    }

    reportInventoryProblem({
      type: problemType,
      lockerCode,
      itemName,
      description,
      photoDataUrl,
    });

    setItemName("");
    setDescription("");
    setPhotoDataUrl(undefined);
    setFormError(null);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
      {/* LEFT: Report Problem Form */}
      <section
        aria-labelledby="report-problem-heading"
        className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="size-4 text-[var(--accent-amber)]"
            aria-hidden="true"
          />
          <h2
            id="report-problem-heading"
            className="text-sm font-extrabold text-[var(--text-primary)]"
          >
            Mag-report ng Problema
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          I-report agad kung may item na hindi naibalik, may nasira, o may
          nawala para maaksyunan ng admin.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Step 1: Problem Type */}
          <div>
            <p className="mb-2 text-xs font-bold text-[var(--text-primary)]">
              1. Uri ng Problema
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PROBLEM_TYPES.map((pt) => {
                const Icon = pt.icon;
                const active = problemType === pt.id;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setProblemType(pt.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[var(--border-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                        : "border-[var(--border-control)] bg-[var(--bg-card-inner)] text-[var(--text-secondary)] hover:border-[var(--accent-teal)]"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <p className="mt-1.5 text-xs font-extrabold">{pt.label}</p>
                    <p className="mt-0.5 text-[0.68rem] opacity-80">
                      {pt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Locker & Item */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="problem-locker"
                className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
              >
                2. Locker / Section
              </label>
              <select
                id="problem-locker"
                value={lockerCode}
                onChange={(e) => setLockerCode(e.target.value)}
                className="ashai-control"
              >
                {state.inventory.drawers.map((d) => (
                  <option key={d.id} value={d.qrCode}>
                    {d.qrCode} · {d.storageName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="problem-item"
                className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
              >
                Pangalan ng Item
              </label>
              <input
                id="problem-item"
                type="text"
                value={itemName}
                onChange={(e) => {
                  setItemName(e.target.value);
                  setFormError(null);
                }}
                placeholder="hal. Cable Reel Winder"
                className="ashai-control"
              />
            </div>
          </div>

          {/* Step 3: Details & Photo Proof */}
          <div>
            <label
              htmlFor="problem-desc"
              className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
            >
              3. Detalye ng Nangyari
            </label>
            <textarea
              id="problem-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setFormError(null);
              }}
              placeholder="Ilagay ang detalye (hal. naputol ang cord, kulang ng 1 pc sa locker, hindi naibalik kahapon)..."
              className="ashai-control"
            />
          </div>

          <div className="space-y-2">
            <label className="ashai-tap-target inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-control)] bg-[var(--bg-card-inner)] px-4 py-2.5 text-xs font-bold text-[var(--text-secondary)] transition hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)]">
              <Camera className="size-4" aria-hidden="true" />
              <span>
                {photoDataUrl
                  ? "Palitan ang Photo Proof"
                  : "Mag-upload ng Photo Proof (Optional)"}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>

            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoDataUrl}
                alt="Problem report proof"
                className="max-h-40 w-full rounded-xl border border-[var(--border-subtle)] object-cover"
              />
            ) : null}
          </div>

          {formError ? (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-danger)]"
            >
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          ) : null}

          <button
            type="submit"
            className="ashai-tap-target w-full rounded-xl bg-[var(--accent-teal)] px-4 py-2.5 text-xs font-extrabold tracking-wide text-[var(--accent-teal-ink)] uppercase transition hover:bg-[var(--accent-teal-hover)]"
          >
            Submit Problem Report
          </button>
        </form>
      </section>

      {/* RIGHT: Problem Log */}
      <section
        aria-labelledby="problem-log-heading"
        className="ashai-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <h2
            id="problem-log-heading"
            className="text-sm font-extrabold text-[var(--text-primary)]"
          >
            Problem Log
          </h2>
          <span className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-amber)]">
            {state.inventory.problemReports.length}
          </span>
        </div>

        {state.inventory.problemReports.length === 0 ? (
          <div className="py-10 text-center">
            <CheckCircle2
              className="mx-auto size-8 text-[var(--accent-teal)] opacity-70"
              aria-hidden="true"
            />
            <p className="mt-2 text-xs font-semibold text-[var(--text-secondary)]">
              Walang naka-report na problema ngayon.
            </p>
            <p className="mt-0.5 text-[0.7rem] text-[var(--text-muted)]">
              Lahat ng hindi naibalik, nasira, o nawalang item ay makikita rito.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {state.inventory.problemReports.map((rep) => {
              const typeLabel =
                rep.type === "unreturned"
                  ? "Hindi Naibalik"
                  : rep.type === "damaged"
                    ? "May Nasira"
                    : "May Nawala";

              return (
                <li
                  key={rep.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-inner)] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-[var(--border-amber)] bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[0.65rem] font-extrabold text-[var(--accent-amber)] uppercase">
                        {typeLabel}
                      </span>
                      <span className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[0.65rem] font-bold text-[var(--text-secondary)]">
                        {rep.lockerCode}
                      </span>
                    </div>

                    <select
                      aria-label={`Status for ${rep.itemName}`}
                      value={rep.status}
                      onChange={(e) =>
                        setInventoryProblemStatus(
                          rep.id,
                          e.target.value as InventoryProblemStatus
                        )
                      }
                      className="rounded-lg border border-[var(--border-control)] bg-[var(--bg-card)] px-2 py-1 text-[0.68rem] font-bold text-[var(--text-primary)]"
                    >
                      {(Object.keys(STATUS_LABELS) as InventoryProblemStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                    {rep.itemName}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {rep.description}
                  </p>

                  {rep.photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={rep.photoDataUrl}
                      alt={`Photo proof for ${rep.itemName}`}
                      className="mt-2.5 max-h-36 w-full rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                  ) : null}

                  <p className="mt-2 text-[0.68rem] text-[var(--text-muted)]">
                    Reported by{" "}
                    <strong className="text-[var(--text-secondary)]">
                      {rep.reportedByName}
                    </strong>{" "}
                    · {rep.reportedAtLabel}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
