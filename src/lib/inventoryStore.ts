import type {
  InventoryAdminNotif,
  InventoryBorrowRecord,
  SharedInventoryState,
  StorageDrawer,
} from "@/types/intern";

export const INITIAL_STORAGE_DRAWERS: StorageDrawer[] = [
  {
    id: "db1-drawer-1",
    storageName: "Durabox 1",
    drawerLabel: "Sliding Storage 1 (Top)",
    qrCode: "ASHAI-DB1-S1",
    items: ["Gunting", "Cutter", "Tape Measure"],
  },
  {
    id: "db1-drawer-2",
    storageName: "Durabox 1",
    drawerLabel: "Sliding Storage 2 (Middle)",
    qrCode: "ASHAI-DB1-S2",
    items: ["Stapler", "Scotch Tape", "Permanent Marker"],
  },
  {
    id: "db1-drawer-3",
    storageName: "Durabox 1",
    drawerLabel: "Sliding Storage 3 (Bottom)",
    qrCode: "ASHAI-DB1-S3",
    items: ["Packaging Tape", "Ruler", "Thermal Sticker Roll"],
  },
  {
    id: "db2-drawer-1",
    storageName: "Durabox 2",
    drawerLabel: "Sliding Storage 1 (Top)",
    qrCode: "ASHAI-DB2-S1",
    items: ["Heat Press Glove", "Teflon Sheet", "Lint Roller"],
  },
  {
    id: "db2-drawer-2",
    storageName: "Durabox 2",
    drawerLabel: "Sliding Storage 2 (Middle)",
    qrCode: "ASHAI-DB2-S2",
    items: ["Barcode Scanner", "USB Cable", "Extension Cord"],
  },
  {
    id: "db2-drawer-3",
    storageName: "Durabox 2",
    drawerLabel: "Sliding Storage 3 (Bottom)",
    qrCode: "ASHAI-DB2-S3",
    items: ["Measuring Caliper", "Clipboards", "Extra Pens"],
  },
];

export const INITIAL_INVENTORY_STATE: SharedInventoryState = {
  drawers: INITIAL_STORAGE_DRAWERS.map((d) => ({
    ...d,
    items: [...d.items],
  })),
  records: [],
  adminNotifications: [],
  reminderTriggeredAt445: false,
};

export function normalizeInventoryState(
  raw?: Partial<SharedInventoryState>
): SharedInventoryState {
  return {
    drawers: INITIAL_STORAGE_DRAWERS.map((d) => ({
      ...d,
      items: [...d.items],
    })),
    records: Array.isArray(raw?.records) ? raw.records : [],
    adminNotifications: Array.isArray(raw?.adminNotifications)
      ? raw.adminNotifications
      : [],
    reminderTriggeredAt445: Boolean(raw?.reminderTriggeredAt445),
  };
}

export function isAtOrPast445Pm(now: Date = new Date()): boolean {
  return now.getHours() > 16 || (now.getHours() === 16 && now.getMinutes() >= 45);
}

export function findDrawerByQrCode(
  inventory: SharedInventoryState,
  qrCode: string
): StorageDrawer | undefined {
  const normalized = qrCode.trim().toUpperCase();
  return inventory.drawers.find(
    (drawer) => drawer.qrCode.toUpperCase() === normalized
  );
}

export function getActiveBorrowForItem(
  inventory: SharedInventoryState,
  drawerId: string,
  itemName: string
): InventoryBorrowRecord | undefined {
  return inventory.records.find(
    (rec) =>
      rec.status === "borrowed" &&
      rec.drawerId === drawerId &&
      rec.itemName.toLowerCase() === itemName.toLowerCase()
  );
}

export function getUnreturnedItemsForAccount(
  inventory: SharedInventoryState,
  accountId: string
): InventoryBorrowRecord[] {
  return inventory.records.filter(
    (rec) => rec.status === "borrowed" && rec.borrowerAccountId === accountId
  );
}

export function checkoutInventoryItem(
  inventory: SharedInventoryState,
  params: {
    drawerId: string;
    itemName: string;
    borrowerAccountId: string;
    borrowerName: string;
    photoDataUrl: string;
    timeLabel: string;
  }
): SharedInventoryState {
  const drawer = inventory.drawers.find((d) => d.id === params.drawerId);
  if (!drawer) return inventory;

  const trimmedItem = params.itemName.trim();
  if (!trimmedItem) return inventory;

  const record: InventoryBorrowRecord = {
    id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    drawerId: drawer.id,
    storageName: drawer.storageName,
    drawerLabel: drawer.drawerLabel,
    qrCode: drawer.qrCode,
    itemName: trimmedItem,
    borrowerAccountId: params.borrowerAccountId,
    borrowerName: params.borrowerName,
    borrowedAtLabel: params.timeLabel,
    photoDataUrl: params.photoDataUrl,
    status: "borrowed",
  };

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "checkout",
    message: `${params.borrowerName} kumuha ng ${trimmedItem} sa ${drawer.storageName} · ${drawer.drawerLabel}`,
    timeLabel: params.timeLabel,
    qrCode: drawer.qrCode,
    photoDataUrl: params.photoDataUrl,
  };

  return {
    ...inventory,
    records: [record, ...inventory.records],
    adminNotifications: [notif, ...inventory.adminNotifications].slice(0, 30),
  };
}

export function returnInventoryItemByQr(
  inventory: SharedInventoryState,
  params: {
    qrCode: string;
    recordId?: string;
    returnedByName: string;
    returnPhotoDataUrl: string;
    timeLabel: string;
  }
): {
  ok: boolean;
  error?: string;
  returnedRecord?: InventoryBorrowRecord;
  nextState: SharedInventoryState;
} {
  const normalizedQr = params.qrCode.trim().toUpperCase();
  const target = params.recordId
    ? inventory.records.find(
        (rec) => rec.id === params.recordId && rec.status === "borrowed"
      )
    : inventory.records.find(
        (rec) =>
          rec.status === "borrowed" && rec.qrCode.toUpperCase() === normalizedQr
      );

  if (!target) {
    return {
      ok: false,
      error: "Walang naka-borrow na item para sa QR code na ito.",
      nextState: inventory,
    };
  }

  if (target.qrCode.toUpperCase() !== normalizedQr) {
    return {
      ok: false,
      error: `Maling lalagyan! I-scan ang QR code ng ${target.storageName} · ${target.drawerLabel} (${target.qrCode}).`,
      nextState: inventory,
    };
  }

  if (!params.returnPhotoDataUrl) {
    return {
      ok: false,
      error: "Kumuha muna ng picture ng storage bago i-confirm ang pagbabalik.",
      nextState: inventory,
    };
  }

  const updatedRecord: InventoryBorrowRecord = {
    ...target,
    status: "returned",
    returnedAtLabel: params.timeLabel,
    returnPhotoDataUrl: params.returnPhotoDataUrl,
  };

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "return",
    message: `${params.returnedByName} nagbalik ng ${target.itemName} sa ${target.storageName} · ${target.drawerLabel} (QR + storage photo verified)`,
    timeLabel: params.timeLabel,
    qrCode: target.qrCode,
    photoDataUrl: params.returnPhotoDataUrl,
  };

  const nextRecords = inventory.records.map((rec) =>
    rec.id === target.id ? updatedRecord : rec
  );

  return {
    ok: true,
    returnedRecord: updatedRecord,
    nextState: {
      ...inventory,
      records: nextRecords,
      adminNotifications: [notif, ...inventory.adminNotifications].slice(0, 30),
    },
  };
}
