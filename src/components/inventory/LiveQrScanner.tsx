"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw } from "lucide-react";

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

type BarcodeDetectorCtor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorLike;

interface LiveQrScannerProps {
  onCodeDetected: (rawCode: string) => void;
  errorMessage?: string | null;
}

export function LiveQrScanner({
  onCodeDetected,
  errorMessage,
}: LiveQrScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraState, setCameraState] = useState<
    "starting" | "active" | "unavailable"
  >("starting");
  const [cameraNote, setCameraNote] = useState<string>("");
  const [manualQuery, setManualQuery] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let scanTimer: number | undefined;

    async function startCamera() {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraState("unavailable");
        setCameraNote(
          "Hindi available ang live camera sa browser na ito. Gamitin ang Search sa ibaba."
        );
        return;
      }

      setCameraState("starting");
      setCameraNote("");

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (cancelled) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraState("active");

        // Use native BarcodeDetector when available (Chrome / Brave / Edge / Android)
        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
        ).BarcodeDetector;

        if (DetectorCtor && videoRef.current) {
          const detector = new DetectorCtor({ formats: ["qr_code"] });
          scanTimer = window.setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const barcodes = await detector.detect(videoRef.current);
              const first = barcodes.find((b) => b.rawValue)?.rawValue;
              if (first) {
                onCodeDetected(first);
              }
            } catch {
              // Ignore transient frame detection errors
            }
          }, 450);
        }
      } catch {
        if (!cancelled) {
          setCameraState("unavailable");
          setCameraNote(
            "Walang camera access o webcam. I-allow ang camera o i-type ang code sa ibaba."
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (scanTimer !== undefined) {
        window.clearInterval(scanTimer);
      }
      stopCamera();
    };
  }, [onCodeDetected, retryCount, stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuery.trim()) return;
    onCodeDetected(manualQuery.trim());
  };

  return (
    <div className="space-y-3">
      {/* Dashed Teal Scanner Frame matching Ash-Ai mobile Scanner */}
      <div className="rounded-2xl border-2 border-dashed border-[var(--accent-teal)] bg-[var(--bg-card)] p-4">
        <div className="relative mx-auto aspect-[4/3] w-full max-w-md overflow-hidden rounded-2xl bg-[#0b1010]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`size-full object-cover ${
              cameraState === "active" ? "opacity-100" : "opacity-0"
            }`}
          />

          {/* Centered White Rounded Viewfinder Box */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="size-44 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.22)] sm:size-52" />
          </div>

          {cameraState !== "active" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-white">
              <Camera className="size-7 text-[var(--accent-teal)]" aria-hidden="true" />
              <p className="text-xs font-semibold">
                {cameraState === "starting"
                  ? "Binubuksan ang camera..."
                  : cameraNote || "Camera preview unavailable"}
              </p>
              {cameraState === "unavailable" ? (
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  <span>Retry camera</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <p className="mt-3.5 text-center text-sm font-bold text-[var(--text-primary)]">
          Point at a shelf label or an item sticker
        </p>

        <form
          onSubmit={handleManualSubmit}
          className="mt-3 flex items-center gap-2"
        >
          <label htmlFor="scanner-code-input" className="visually-hidden">
            Shelf label or item sticker code
          </label>
          <input
            id="scanner-code-input"
            type="text"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
            placeholder="OF4-S2D or INK-0001"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="ashai-control flex-1"
          />
          <button
            type="submit"
            className="ashai-tap-target shrink-0 rounded-xl border border-[var(--accent-teal)] bg-transparent px-4 py-2 text-sm font-bold text-[var(--accent-teal)] transition hover:bg-[var(--accent-teal-soft)]"
          >
            Search
          </button>
        </form>

        {errorMessage ? (
          <p
            role="alert"
            className="mt-2 text-center text-xs font-semibold text-[var(--accent-danger)]"
          >
            {errorMessage}
          </p>
        ) : null}
      </div>

      {/* Subtle Quick Demo Scan Chips for Presentation */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
        <span className="text-[0.7rem] font-medium text-[var(--text-muted)]">
          Quick scan demo:
        </span>
        {["OF3-L1A", "OF1", "OF4-S2D", "MSC-0012"].map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => onCodeDetected(code)}
            className="rounded-full border border-[var(--border-control)] bg-[var(--bg-card)] px-2.5 py-0.5 font-mono text-[0.7rem] font-bold text-[var(--accent-teal)] transition hover:border-[var(--accent-teal)] hover:bg-[var(--accent-teal-soft)]"
          >
            {code}
          </button>
        ))}
      </div>
    </div>
  );
}
