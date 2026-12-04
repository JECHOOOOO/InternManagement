import type { StorageDrawer } from "@/types/intern";

export interface InventoryItemEntry {
  code: string;
  name: string;
  locationCode: string;
  qtyLabel: string;
}

export interface CompartmentOption {
  id: string;
  letter: string;
  levelLabel: string;
  count: number;
  qrCode: string;
  label: string;
  pinX: number;
  pinY: number;
  pinLabel: string;
  items: InventoryItemEntry[];
}

export interface StorageUnitGroup {
  id: string;
  name: string;
  compartments: CompartmentOption[];
}

export interface OfficeSection {
  id: "OF1" | "OF2" | "OF3" | "OF4";
  title: string;
  subtitle: string;
  totalCount: number;
  qrCode: string;
  pinX: number;
  pinY: number;
  emptySubNote?: string;
  units: StorageUnitGroup[];
  directItems: InventoryItemEntry[];
}

export const FLOOR_CATEGORIES = [
  { id: "office", label: "Office", count: 199, activeReady: true },
  { id: "1st-floor", label: "1st Floor prod area", count: 0, activeReady: false },
  { id: "2nd-floor", label: "2nd Floor prod area", count: 31, activeReady: false },
  { id: "warehouse-raw", label: "Warehouse Raw", count: 0, activeReady: false },
  { id: "warehouse-reefer", label: "Warehouse Reefer", count: 0, activeReady: false },
  { id: "dark-room", label: "Dark Room", count: 0, activeReady: false },
] as const;

export const OF1_ITEMS: InventoryItemEntry[] = [
  { code: "CBL-0002", name: "Cable Reel Winder", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "EQX-0001", name: "Remote Controller", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "FAN-0001", name: "Xiaomi Air Purifier", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "FUR-0002", name: "Infinity Shape chairs", locationCode: "OF1", qtyLabel: "3 pcs" },
  { code: "FUR-0015", name: "Cloting Rack", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "FUR-0016", name: "Hanger", locationCode: "OF1", qtyLabel: "149 pcs" },
  { code: "FUR-0017", name: "white plastic chair", locationCode: "OF1", qtyLabel: "2 pcs" },
  { code: "FUR-0018", name: "Chair (Orange)", locationCode: "OF1", qtyLabel: "2 pcs" },
  { code: "LGT-0003", name: "Ceiling Light", locationCode: "OF1", qtyLabel: "2 pcs" },
  { code: "MSC-0007", name: "Clothes", locationCode: "OF1", qtyLabel: "94 pcs" },
  { code: "OFT-0002", name: "paper cutter", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "SAF-0004", name: "Fire Extinguisher", locationCode: "OF1", qtyLabel: "2 pcs" },
  { code: "STU-0002", name: "Torso Mannequin", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "STU-0004", name: "Projector screen", locationCode: "OF1", qtyLabel: "1 pcs" },
  { code: "STU-0005", name: "Studio backdrop", locationCode: "OF1", qtyLabel: "3 pcs" },
  { code: "STU-0006", name: "Studio flash", locationCode: "OF1", qtyLabel: "2 pcs" },
  { code: "STU-0008", name: "reflector for photoshoot", locationCode: "OF1", qtyLabel: "1 sets" },
  { code: "STU-0009", name: "tripod", locationCode: "OF1", qtyLabel: "1 sets" },
  { code: "STU-0010", name: "light stand", locationCode: "OF1", qtyLabel: "1 sets" },
  { code: "TOL-0001", name: "scissors", locationCode: "OF1", qtyLabel: "4 pcs" },
];

export const OF2_ITEMS: InventoryItemEntry[] = [
  { code: "FUR-0021", name: "Office Sofa", locationCode: "OF2", qtyLabel: "1 pcs" },
  { code: "FUR-0022", name: "Working Area 3 Table", locationCode: "OF2", qtyLabel: "1 pcs" },
  { code: "FUR-0023", name: "Office Chairs (Area 3)", locationCode: "OF2", qtyLabel: "4 pcs" },
  { code: "EQX-0010", name: "Aircon Unit (OF2)", locationCode: "OF2", qtyLabel: "1 pcs" },
  { code: "CBL-0008", name: "Extension Cord", locationCode: "OF2", qtyLabel: "2 pcs" },
];

export const OF3_L1A_ITEMS: InventoryItemEntry[] = [
  { code: "MSC-0012", name: "Mechanical Keyboard Switches", locationCode: "OF3-L1A", qtyLabel: "1 sets" },
  { code: "RBN-0001", name: "Michelle's Grosgrain Ribbon - size 1 inch", locationCode: "OF3-L1A", qtyLabel: "4 pcs" },
  { code: "RBN-0002", name: "Supreme C/E Ribbon - size# 5 (22mm)", locationCode: "OF3-L1A", qtyLabel: "7 pcs" },
  { code: "RBN-0003", name: "Supreme C/E Ribbon - size# 16 (50mm)", locationCode: "OF3-L1A", qtyLabel: "1 pcs" },
  { code: "RBN-0004", name: "Classic D/E Ribbon - 1 inch", locationCode: "OF3-L1A", qtyLabel: "1 pcs" },
  { code: "RBN-0005", name: "Peacock Ribbon - size 1.5 inch", locationCode: "OF3-L1A", qtyLabel: "1 pcs" },
  { code: "RBN-0006", name: "white Ribbon (unknown) - size 1-1/2", locationCode: "OF3-L1A", qtyLabel: "1 pcs" },
];

const LEVEL_LABELS: Record<string, string> = {
  A: "Pinakataas (A)",
  B: "Gitna (B)",
  C: "Ibaba (C)",
  D: "Pinakababa (D)",
};

function buildCompartments(
  sectionId: "OF3" | "OF4",
  unitCode: string,
  unitName: string,
  pinX: number,
  pinY: number,
  specs: {
    letter: string;
    count: number;
    sampleItems?: string[];
    exactItems?: InventoryItemEntry[];
  }[]
): CompartmentOption[] {
  return specs.map((spec) => {
    const stickerCode = `${sectionId}-${unitCode}${spec.letter}`;
    const levelLabel = LEVEL_LABELS[spec.letter] ?? spec.letter;
    const items: InventoryItemEntry[] = spec.exactItems
      ? spec.exactItems
      : (spec.sampleItems ??
          (spec.count > 0 ? [`${unitName} ${spec.letter} Supplies`, "Office Tools"] : [])
        ).map((name, idx) => ({
          code: `${unitCode}-${spec.letter}0${idx + 1}`,
          name,
          locationCode: stickerCode,
          qtyLabel:
            spec.count > 0
              ? `${Math.max(1, Math.round(spec.count / Math.max(1, (spec.sampleItems?.length ?? 2))))} pcs`
              : "0 pcs",
        }));

    return {
      id: stickerCode.toLowerCase(),
      letter: spec.letter,
      levelLabel,
      count: spec.count,
      qrCode: stickerCode,
      label: `${unitName} · ${levelLabel}`,
      pinX,
      pinY,
      pinLabel: `${sectionId}-${unitCode}`,
      items,
    };
  });
}

export const OFFICE_SECTIONS: OfficeSection[] = [
  {
    id: "OF1",
    title: "OF1 · Section 1",
    subtitle: "Office · Section 1",
    totalCount: 20,
    qrCode: "OF1",
    pinX: 57,
    pinY: 74,
    emptySubNote: "No shelves, lockers or tables in this section.",
    units: [],
    directItems: OF1_ITEMS,
  },
  {
    id: "OF2",
    title: "OF2 · Section 2",
    subtitle: "Office · Section 2",
    totalCount: 5,
    qrCode: "OF2",
    pinX: 33,
    pinY: 74,
    emptySubNote: "No shelves, lockers or tables in this section.",
    units: [],
    directItems: OF2_ITEMS,
  },
  {
    id: "OF3",
    title: "OF3 · Section 3",
    subtitle: "Office · Section 3",
    totalCount: 124,
    qrCode: "OF3",
    pinX: 57,
    pinY: 43,
    units: [
      {
        id: "of3-l1",
        name: "Locker 1",
        compartments: buildCompartments("OF3", "L1", "Locker 1", 70, 53, [
          { letter: "A", count: 7, exactItems: OF3_L1A_ITEMS },
          { letter: "B", count: 3, sampleItems: ["Stapler", "Scotch Tape", "Scissors"] },
          { letter: "C", count: 1, sampleItems: ["Permanent Marker"] },
        ]),
      },
      {
        id: "of3-l2",
        name: "Locker 2",
        compartments: buildCompartments("OF3", "L2", "Locker 2", 70, 45, [
          { letter: "A", count: 30, sampleItems: ["Thermal Sticker Roll", "Barcode Labels", "Packaging Tape"] },
          { letter: "B", count: 11, sampleItems: ["Ballpens", "Clipboards", "Sticky Notes"] },
          { letter: "C", count: 8, sampleItems: ["Ruler", "Correction Tape"] },
        ]),
      },
      {
        id: "of3-l3",
        name: "Locker 3",
        compartments: buildCompartments("OF3", "L3", "Locker 3", 70, 38, [
          { letter: "A", count: 6, sampleItems: ["USB Cables", "Adapters"] },
          { letter: "B", count: 1, sampleItems: ["Barcode Scanner"] },
          { letter: "C", count: 0 },
        ]),
      },
      {
        id: "of3-l4",
        name: "Locker 4",
        compartments: buildCompartments("OF3", "L4", "Locker 4", 47, 34, [
          { letter: "A", count: 6, sampleItems: ["Office Folders", "Binders"] },
          { letter: "B", count: 4, sampleItems: ["Bond Paper Ream", "Envelopes"] },
          { letter: "C", count: 2, sampleItems: ["Puncher", "Stamp Pad"] },
        ]),
      },
      {
        id: "of3-l5",
        name: "Locker 5",
        compartments: buildCompartments("OF3", "L5", "Locker 5", 38, 34, [
          { letter: "A", count: 1, sampleItems: ["Label Printer"] },
          { letter: "B", count: 2, sampleItems: ["Heat Press Glove", "Teflon Sheet"] },
          { letter: "C", count: 1, sampleItems: ["Lint Roller"] },
        ]),
      },
      {
        id: "of3-l6",
        name: "Locker 6",
        compartments: buildCompartments("OF3", "L6", "Locker 6", 46, 23, [
          { letter: "A", count: 1, sampleItems: ["Tool Pouch"] },
          { letter: "B", count: 2, sampleItems: ["Screwdriver Set", "Pliers"] },
          { letter: "C", count: 2, sampleItems: ["Measuring Caliper", "Allen Wrench"] },
        ]),
      },
      {
        id: "of3-l7",
        name: "Locker 7",
        compartments: buildCompartments("OF3", "L7", "Locker 7", 45, 17, [
          { letter: "A", count: 4, sampleItems: ["Cleaning Cloths", "Alcohol Spray"] },
          { letter: "B", count: 0 },
          { letter: "C", count: 0 },
        ]),
      },
      {
        id: "of3-l8",
        name: "Locker 8",
        compartments: buildCompartments("OF3", "L8", "Locker 8", 58, 17, [
          { letter: "A", count: 8, sampleItems: ["Fabric Swatches", "Sample Tags"] },
          { letter: "B", count: 0 },
          { letter: "C", count: 0 },
          { letter: "D", count: 0 },
        ]),
      },
      {
        id: "of3-l9",
        name: "Locker 9",
        compartments: buildCompartments("OF3", "L9", "Locker 9", 65, 17, [
          { letter: "A", count: 0 },
          { letter: "B", count: 0 },
          { letter: "C", count: 0 },
          { letter: "D", count: 0 },
        ]),
      },
    ],
    directItems: [],
  },
  {
    id: "OF4",
    title: "OF4 · Section 4",
    subtitle: "Office · Section 4",
    totalCount: 50,
    qrCode: "OF4",
    pinX: 33,
    pinY: 43,
    units: [
      {
        id: "of4-s1",
        name: "Shelf 1",
        compartments: buildCompartments("OF4", "S1", "Shelf 1", 10, 62, [
          { letter: "A", count: 1, sampleItems: ["Reference Binder"] },
          { letter: "B", count: 8, sampleItems: ["Packaging Pouches", "Poly Mailers", "Hang Tags"] },
          { letter: "C", count: 0 },
        ]),
      },
      {
        id: "of4-s2",
        name: "Shelf 2",
        compartments: buildCompartments("OF4", "S2", "Shelf 2", 10, 41, [
          { letter: "A", count: 0 },
          { letter: "B", count: 1, sampleItems: ["First Aid Kit"] },
          { letter: "C", count: 3, sampleItems: ["Sample Garment Boxes", "Display Stands"] },
          { letter: "D", count: 31, sampleItems: ["Stock Garment Samples", "Size Tags", "Garment Clips"] },
        ]),
      },
    ],
    directItems: [],
  },
];

export type ScannedLocationMatch =
  | { kind: "section"; section: OfficeSection; matchedItemCode?: string }
  | {
      kind: "compartment";
      section: OfficeSection;
      unitName: string;
      compartment: CompartmentOption;
      matchedItemCode?: string;
    };

function normalizeStickerToken(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^ASHAI-/, "")
    .replace(/\s+/g, "");
}

function compactCode(raw: string): string {
  return normalizeStickerToken(raw).replace(/[^A-Z0-9]/g, "");
}

/**
 * Matches shelf/locker QR codes (e.g. OF3-L1A, OF3L1A, OF3-L1-A, OF3-L1, OF4-S2D, OF1)
 * or item codes (e.g. MSC-0012, TOL-0001), prioritizing exact QR/code matches before name search.
 */
export function findOfficeLocationByCode(
  query: string
): ScannedLocationMatch | null {
  const token = normalizeStickerToken(query);
  const compact = compactCode(query);
  if (!token || !compact) return null;

  // Pass 1: Exact section or compartment QR code match (hyphen-insensitive)
  for (const sec of OFFICE_SECTIONS) {
    if (compactCode(sec.qrCode) === compact || sec.id === compact) {
      return { kind: "section", section: sec };
    }

    for (const unit of sec.units) {
      for (const comp of unit.compartments) {
        if (
          compactCode(comp.qrCode) === compact ||
          compactCode(comp.id) === compact
        ) {
          return {
            kind: "compartment",
            section: sec,
            unitName: unit.name,
            compartment: comp,
          };
        }
      }
    }
  }

  // Pass 2: Locker/Shelf unit match without compartment letter (e.g. "OF3-L1" or "OF4-S2")
  for (const sec of OFFICE_SECTIONS) {
    for (const unit of sec.units) {
      if (
        compactCode(unit.id) === compact ||
        compactCode(`${sec.id}${unit.name}`) === compact
      ) {
        const defaultComp =
          unit.compartments.find((c) => c.count > 0) ?? unit.compartments[0];
        if (defaultComp) {
          return {
            kind: "compartment",
            section: sec,
            unitName: unit.name,
            compartment: defaultComp,
          };
        }
      }
    }
  }

  // Pass 3: Exact item code match across all sections and compartments
  for (const sec of OFFICE_SECTIONS) {
    for (const unit of sec.units) {
      for (const comp of unit.compartments) {
        const matchedItem = comp.items.find(
          (i) => compactCode(i.code) === compact
        );
        if (matchedItem) {
          return {
            kind: "compartment",
            section: sec,
            unitName: unit.name,
            compartment: comp,
            matchedItemCode: matchedItem.code,
          };
        }
      }
    }

    const matchedDirect = sec.directItems.find(
      (i) => compactCode(i.code) === compact
    );
    if (matchedDirect) {
      return {
        kind: "section",
        section: sec,
        matchedItemCode: matchedDirect.code,
      };
    }
  }

  // Pass 4: Fallback item name substring match
  for (const sec of OFFICE_SECTIONS) {
    for (const unit of sec.units) {
      for (const comp of unit.compartments) {
        const matchedItem = comp.items.find((i) =>
          i.name.toUpperCase().includes(token)
        );
        if (matchedItem) {
          return {
            kind: "compartment",
            section: sec,
            unitName: unit.name,
            compartment: comp,
            matchedItemCode: matchedItem.code,
          };
        }
      }
    }

    const matchedDirect = sec.directItems.find((i) =>
      i.name.toUpperCase().includes(token)
    );
    if (matchedDirect) {
      return {
        kind: "section",
        section: sec,
        matchedItemCode: matchedDirect.code,
      };
    }
  }

  return null;
}

export function buildOfficeStorageDrawers(): StorageDrawer[] {
  const result: StorageDrawer[] = [];
  for (const section of OFFICE_SECTIONS) {
    if (section.units.length === 0) {
      result.push({
        id: section.id.toLowerCase(),
        storageName: section.title,
        drawerLabel: section.subtitle,
        qrCode: section.qrCode,
        items: section.directItems.map((i) => i.name),
      });
    } else {
      for (const unit of section.units) {
        for (const comp of unit.compartments) {
          result.push({
            id: comp.id,
            storageName: section.title,
            drawerLabel: comp.label,
            qrCode: comp.qrCode,
            items: comp.items.map((i) => i.name),
          });
        }
      }
    }
  }
  return result;
}
