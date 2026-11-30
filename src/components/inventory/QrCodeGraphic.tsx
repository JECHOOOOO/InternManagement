"use client";

/**
 * Deterministic crisp SVG QR code visual per storage drawer QR code string.
 * Renders authentic 3-corner finder patterns + deterministic data modules.
 */
export function QrCodeGraphic({
  value,
  size = 64,
  className = "",
}: {
  value: string;
  size?: number;
  className?: string;
}) {
  const grid = 21;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r: number, c: number) => {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= grid - 7;
    const inBottomLeft = r >= grid - 7 && c < 7;
    if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

    const lr = inBottomLeft ? r - (grid - 7) : r;
    const lc = inTopRight ? c - (grid - 7) : c;
    const onOuter = lr === 0 || lr === 6 || lc === 0 || lc === 6;
    const onInner = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
    return onOuter || onInner;
  };

  const cells: { r: number; c: number }[] = [];
  for (let r = 0; r < grid; r += 1) {
    for (let c = 0; c < grid; c += 1) {
      const finder = isFinder(r, c);
      if (finder !== null) {
        if (finder) cells.push({ r, c });
        continue;
      }
      // Keep quiet separator around finder patterns
      if (
        (r === 7 && c <= 7) ||
        (c === 7 && r <= 7) ||
        (r === 7 && c >= grid - 8) ||
        (c === grid - 8 && r <= 7) ||
        (r === grid - 8 && c <= 7) ||
        (c === 7 && r >= grid - 8)
      ) {
        continue;
      }
      const seed = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
      if ((seed & 1) === 1 || (r === 6 && c % 2 === 0) || (c === 6 && r % 2 === 0)) {
        cells.push({ r, c });
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid + 2} ${grid + 2}`}
      role="img"
      aria-label={`QR code ${value}`}
      className={`rounded-lg bg-white p-1 ${className}`}
    >
      <rect width={grid + 2} height={grid + 2} fill="#ffffff" />
      {cells.map((cell) => (
        <rect
          key={`${cell.r}-${cell.c}`}
          x={cell.c + 1}
          y={cell.r + 1}
          width={1}
          height={1}
          fill="#07100e"
        />
      ))}
    </svg>
  );
}
