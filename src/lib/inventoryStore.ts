import type {
  InventoryAdminNotif,
  InventoryBorrowRecord,
  InventoryEmailLog,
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
  emailLogs: [],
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
    emailLogs: Array.isArray(raw?.emailLogs) ? raw.emailLogs : [],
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
    borrowerEmail: string;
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
    borrowerEmail: params.borrowerEmail,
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

export function dispatchOverdueEmailForUnreturned(
  inventory: SharedInventoryState,
  params: {
    accountId: string;
    fallbackEmail: string;
    timeLabel: string;
    recordId?: string;
    allowDuplicateForRecord?: boolean;
  }
): {
  sentCount: number;
  sentToEmails: string[];
  nextState: SharedInventoryState;
} {
  const targets = params.recordId
    ? inventory.records.filter(
        (rec) => rec.id === params.recordId && rec.status === "borrowed"
      )
    : inventory.records.filter(
        (rec) =>
          rec.status === "borrowed" &&
          rec.borrowerAccountId === params.accountId
      );

  if (targets.length === 0) {
    return { sentCount: 0, sentToEmails: [], nextState: inventory };
  }

  const newEmails: InventoryEmailLog[] = [];
  const newNotifs: InventoryAdminNotif[] = [];

  for (const rec of targets) {
    const alreadyEmailed = inventory.emailLogs.some(
      (log) => log.recordId === rec.id
    );
    if (alreadyEmailed && !params.allowDuplicateForRecord) {
      continue;
    }

    const toEmail = (rec.borrowerEmail || params.fallbackEmail).trim();
    const storageLabel = `${rec.storageName} · ${rec.drawerLabel}`;

    newEmails.push({
      id: `email-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordId: rec.id,
      toEmail,
      recipientName: rec.borrowerName,
      subject: `[Ash-Ai Inventory Alert] Hindi pa naire-report / naibabalik: ${rec.itemName} (${rec.qrCode})`,
      body: `Magandang araw ${rec.borrowerName},\n\nAyon sa Ash-Ai Inventory Checking, hindi pa naire-report o naibabalik ang kinuha mong "${rec.itemName}" mula sa ${storageLabel} (QR: ${rec.qrCode}) na kinuha noong ${rec.borrowedAtLabel}.\n\nMangyaring ibalik agad ang item sa tamang sliding storage, mag-scan ulit ng QR code, at kumuha ng picture ng storage. Naka-flag din ito sa Ash-Ai Admin Log para sa supervisor review.\n\n— Ash-Ai Apparel Smart Hub`,
      itemName: rec.itemName,
      storageLabel,
      qrCode: rec.qrCode,
      sentAtLabel: params.timeLabel,
      photoDataUrl: rec.photoDataUrl,
    });

    newNotifs.push({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "reminder",
      message: `Auto-email sent kay ${rec.borrowerName} (${toEmail}) dahil hindi pa naibabalik/naire-report ang ${rec.itemName} sa ${storageLabel}`,
      timeLabel: params.timeLabel,
      qrCode: rec.qrCode,
      photoDataUrl: rec.photoDataUrl,
    });
  }

  if (newEmails.length === 0) {
    return { sentCount: 0, sentToEmails: [], nextState: inventory };
  }

  return {
    sentCount: newEmails.length,
    sentToEmails: Array.from(new Set(newEmails.map((e) => e.toEmail))),
    nextState: {
      ...inventory,
      emailLogs: [...newEmails, ...inventory.emailLogs].slice(0, 30),
      adminNotifications: [
        ...newNotifs,
        ...inventory.adminNotifications,
      ].slice(0, 30),
    },
  };
}
