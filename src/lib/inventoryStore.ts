import { buildOfficeStorageDrawers } from "@/lib/officeLocations";
import type {
  InventoryAdminNotif,
  InventoryBorrowRecord,
  InventoryEmailLog,
  InventoryProblemReport,
  InventoryProblemStatus,
  InventoryProblemType,
  InventoryReminderSlot,
  InventoryRestockRecord,
  SharedInventoryState,
  StorageDrawer,
} from "@/types/intern";

export const INVENTORY_REMINDER_SLOTS: {
  id: InventoryReminderSlot;
  label: string;
  hour: number;
  minute: number;
}[] = [
  { id: "16:00", label: "4:00 PM", hour: 16, minute: 0 },
  { id: "16:15", label: "4:15 PM", hour: 16, minute: 15 },
  { id: "16:30", label: "4:30 PM", hour: 16, minute: 30 },
  { id: "16:45", label: "4:45 PM", hour: 16, minute: 45 },
];

export const INITIAL_STORAGE_DRAWERS: StorageDrawer[] =
  buildOfficeStorageDrawers();

export const INITIAL_INVENTORY_STATE: SharedInventoryState = {
  drawers: INITIAL_STORAGE_DRAWERS.map((d) => ({
    ...d,
    items: [...d.items],
  })),
  records: [],
  restockRecords: [],
  problemReports: [],
  adminNotifications: [],
  emailLogs: [],
  reminderTriggeredAt445: false,
  activeReminderSlot: null,
  snoozedSlotsByRecord: {},
};

export function normalizeInventoryState(
  raw?: Partial<SharedInventoryState>
): SharedInventoryState {
  const validSlots: InventoryReminderSlot[] = [
    "16:00",
    "16:15",
    "16:30",
    "16:45",
  ];
  const rawSlot =
    raw?.activeReminderSlot && validSlots.includes(raw.activeReminderSlot)
      ? raw.activeReminderSlot
      : raw?.reminderTriggeredAt445
        ? "16:45"
        : null;

  return {
    drawers: INITIAL_STORAGE_DRAWERS.map((d) => ({
      ...d,
      items: [...d.items],
    })),
    records: Array.isArray(raw?.records) ? raw.records : [],
    restockRecords: Array.isArray(raw?.restockRecords)
      ? raw.restockRecords
      : [],
    problemReports: Array.isArray(raw?.problemReports)
      ? raw.problemReports
      : [],
    adminNotifications: Array.isArray(raw?.adminNotifications)
      ? raw.adminNotifications
      : [],
    emailLogs: Array.isArray(raw?.emailLogs) ? raw.emailLogs : [],
    reminderTriggeredAt445:
      Boolean(raw?.reminderTriggeredAt445) || rawSlot === "16:45",
    activeReminderSlot: rawSlot,
    snoozedSlotsByRecord:
      raw?.snoozedSlotsByRecord &&
      typeof raw.snoozedSlotsByRecord === "object"
        ? raw.snoozedSlotsByRecord
        : {},
  };
}

export function isAtOrPast445Pm(now: Date = new Date()): boolean {
  return now.getHours() > 16 || (now.getHours() === 16 && now.getMinutes() >= 45);
}

export function getCurrentInventoryReminderSlot(
  now: Date = new Date()
): InventoryReminderSlot | null {
  const totalMinutes = now.getHours() * 60 + now.getMinutes();
  if (totalMinutes >= 16 * 60 + 45) return "16:45";
  if (totalMinutes >= 16 * 60 + 30) return "16:30";
  if (totalMinutes >= 16 * 60 + 15) return "16:15";
  if (totalMinutes >= 16 * 60) return "16:00";
  return null;
}

export function getReminderSlotLabel(slot: InventoryReminderSlot): string {
  return (
    INVENTORY_REMINDER_SLOTS.find((item) => item.id === slot)?.label ?? slot
  );
}

export function getNextInventoryReminderSlot(
  slot: InventoryReminderSlot
): InventoryReminderSlot | null {
  const index = INVENTORY_REMINDER_SLOTS.findIndex((item) => item.id === slot);
  if (index === -1 || index >= INVENTORY_REMINDER_SLOTS.length - 1) {
    return null;
  }
  return INVENTORY_REMINDER_SLOTS[index + 1].id;
}

export function snoozeInventoryReminderForRecord(
  inventory: SharedInventoryState,
  params: {
    recordId: string;
    slot: InventoryReminderSlot;
    borrowerName: string;
    timeLabel: string;
  }
): SharedInventoryState {
  const target = inventory.records.find(
    (rec) => rec.id === params.recordId && rec.status === "borrowed"
  );
  if (!target) return inventory;

  const existing = inventory.snoozedSlotsByRecord[params.recordId] ?? [];
  const nextSlots = existing.includes(params.slot)
    ? existing
    : [...existing, params.slot];

  const slotLabel = getReminderSlotLabel(params.slot);
  const nextSlot = getNextInventoryReminderSlot(params.slot);
  const nextLabel = nextSlot
    ? `Next check-in sa ${getReminderSlotLabel(nextSlot)}.`
    : "Final check-in — ibalik agad bago mag-auto email alert.";

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "reminder",
    message: `${params.borrowerName} (${slotLabel}): "Hindi pa tapos" gamitin ang ${target.itemName}. ${nextLabel}`,
    timeLabel: params.timeLabel,
    qrCode: target.qrCode,
  };

  return {
    ...inventory,
    snoozedSlotsByRecord: {
      ...inventory.snoozedSlotsByRecord,
      [params.recordId]: nextSlots,
    },
    adminNotifications: [notif, ...inventory.adminNotifications].slice(0, 30),
  };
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
    quantity?: number;
  }
): SharedInventoryState {
  const drawer = inventory.drawers.find((d) => d.id === params.drawerId);
  if (!drawer) return inventory;

  const trimmedItem = params.itemName.trim();
  if (!trimmedItem) return inventory;

  const qty = params.quantity && params.quantity > 0 ? params.quantity : 1;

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
    quantity: qty,
  };

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "checkout",
    message: `${params.borrowerName} humiram ng ${trimmedItem}${qty > 1 ? ` (×${qty})` : ""} sa ${drawer.storageName} · ${drawer.drawerLabel}`,
    timeLabel: params.timeLabel,
    qrCode: drawer.qrCode,
    photoDataUrl: params.photoDataUrl || undefined,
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

export function returnInventoryItemAfterScan(
  inventory: SharedInventoryState,
  params: {
    recordId: string;
    returnedByName: string;
    timeLabel: string;
    returnPhotoDataUrl?: string;
  }
): {
  ok: boolean;
  returnedRecord?: InventoryBorrowRecord;
  nextState: SharedInventoryState;
} {
  const target = inventory.records.find(
    (rec) => rec.id === params.recordId && rec.status === "borrowed"
  );
  if (!target) {
    return { ok: false, nextState: inventory };
  }

  const updatedRecord: InventoryBorrowRecord = {
    ...target,
    status: "returned",
    returnedAtLabel: params.timeLabel,
    returnPhotoDataUrl: params.returnPhotoDataUrl || target.returnPhotoDataUrl,
  };

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "return",
    message: `${params.returnedByName} nagbalik ng ${target.itemName} sa ${target.storageName} · ${target.drawerLabel}`,
    timeLabel: params.timeLabel,
    qrCode: target.qrCode,
    photoDataUrl: params.returnPhotoDataUrl || undefined,
  };

  return {
    ok: true,
    returnedRecord: updatedRecord,
    nextState: {
      ...inventory,
      records: inventory.records.map((rec) =>
        rec.id === target.id ? updatedRecord : rec
      ),
      adminNotifications: [notif, ...inventory.adminNotifications].slice(0, 30),
    },
  };
}

export function restockInventoryItem(
  inventory: SharedInventoryState,
  params: {
    drawerId: string;
    itemName: string;
    addedQty: number;
    restockedByAccountId: string;
    restockedByName: string;
    timeLabel: string;
  }
): SharedInventoryState {
  const drawer = inventory.drawers.find((d) => d.id === params.drawerId);
  if (!drawer) return inventory;
  const trimmedItem = params.itemName.trim();
  const qty = Math.max(1, Math.floor(params.addedQty));
  if (!trimmedItem) return inventory;

  const restockRec: InventoryRestockRecord = {
    id: `rst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    drawerId: drawer.id,
    storageName: drawer.storageName,
    drawerLabel: drawer.drawerLabel,
    qrCode: drawer.qrCode,
    itemName: trimmedItem,
    addedQty: qty,
    restockedByAccountId: params.restockedByAccountId,
    restockedByName: params.restockedByName,
    restockedAtLabel: params.timeLabel,
  };

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "return",
    message: `${params.restockedByName} nag-restock ng +${qty} ${trimmedItem} sa ${drawer.storageName} · ${drawer.drawerLabel}`,
    timeLabel: params.timeLabel,
    qrCode: drawer.qrCode,
  };

  return {
    ...inventory,
    restockRecords: [restockRec, ...inventory.restockRecords].slice(0, 100),
    adminNotifications: [notif, ...inventory.adminNotifications].slice(0, 30),
  };
}

export function addInventoryProblemReport(
  inventory: SharedInventoryState,
  params: {
    type: InventoryProblemType;
    lockerCode: string;
    itemName: string;
    description: string;
    reportedByAccountId: string;
    reportedByName: string;
    timeLabel: string;
    photoDataUrl?: string;
  }
): SharedInventoryState {
  const report: InventoryProblemReport = {
    id: `prb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: params.type,
    lockerCode: params.lockerCode.trim().toUpperCase() || "OFFICE",
    itemName: params.itemName.trim(),
    description: params.description.trim(),
    reportedByAccountId: params.reportedByAccountId,
    reportedByName: params.reportedByName,
    reportedAtLabel: params.timeLabel,
    photoDataUrl: params.photoDataUrl,
    status: "open",
  };

  const typeLabel =
    params.type === "unreturned"
      ? "Hindi Naibalik"
      : params.type === "damaged"
        ? "May Nasira"
        : "May Nawala";

  const notif: InventoryAdminNotif = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "reminder",
    message: `[${typeLabel}] ${params.reportedByName} nag-report ng problema sa ${report.itemName} (${report.lockerCode}): ${report.description}`,
    timeLabel: params.timeLabel,
    qrCode: report.lockerCode,
    photoDataUrl: params.photoDataUrl,
  };

  return {
    ...inventory,
    problemReports: [report, ...inventory.problemReports].slice(0, 100),
    adminNotifications: [notif, ...inventory.adminNotifications].slice(0, 30),
  };
}

export function updateInventoryProblemStatus(
  inventory: SharedInventoryState,
  reportId: string,
  status: InventoryProblemStatus
): SharedInventoryState {
  return {
    ...inventory,
    problemReports: inventory.problemReports.map((rep) =>
      rep.id === reportId ? { ...rep, status } : rep
    ),
  };
}
