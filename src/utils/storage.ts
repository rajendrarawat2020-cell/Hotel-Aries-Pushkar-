import {
  buildDefaultMenuItems,
  makeOriginalItemId,
  ORIGINAL_CATEGORIES,
  ORIGINAL_MENU_CATALOG,
} from '../data/originalMenu';
import {
  BackupPayload,
  CartLine,
  HotelAriesState,
  MenuItem,
  Room,
  SavedBill,
  HotelAccount,
} from '../types/billing';

export const STORAGE_KEY = 'aries_hotel_billing_v2';
const HOTEL_ACCOUNTS_KEY = 'aries_hotel_accounts_v1';
const ACTIVE_HOTEL_KEY = 'aries_active_hotel_v1';
export const DEFAULT_HOTEL_ID = 'hotel-aries';

export function loadHotelAccounts(): HotelAccount[] {
  try {
    const raw = localStorage.getItem(HOTEL_ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.some((item) => item?.id === DEFAULT_HOTEL_ID)) {
      return parsed.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string');
    }
  } catch { /* fall back to the original Hotel Aries account */ }
  return [{ id: DEFAULT_HOTEL_ID, name: 'Hotel Aries Pushkar' }];
}

export function saveHotelAccounts(accounts: HotelAccount[]): void {
  try { localStorage.setItem(HOTEL_ACCOUNTS_KEY, JSON.stringify(accounts)); } catch { /* ignore quota errors */ }
}

export function loadActiveHotelId(accounts: HotelAccount[]): string {
  try {
    const id = localStorage.getItem(ACTIVE_HOTEL_KEY);
    return id && accounts.some((account) => account.id === id) ? id : DEFAULT_HOTEL_ID;
  } catch { return DEFAULT_HOTEL_ID; }
}

export function saveActiveHotelId(id: string): void {
  try { localStorage.setItem(ACTIVE_HOTEL_KEY, id); } catch { /* ignore errors */ }
}

export function hotelStateStorageKey(hotelId: string): string {
  return hotelId === DEFAULT_HOTEL_ID ? STORAGE_KEY : STORAGE_KEY + '_' + hotelId;
}

export function buildInitialRooms(): Room[] {
  const now = new Date().toISOString();
  return Array.from({ length: 9 }, (_, i) => {
    const num = String(101 + i);
    return {
      id: `room-${num}`,
      name: num,
      guestName: '',
      guestPhone: '',
      createdAt: now,
    };
  });
}

export function createDefaultState(): HotelAriesState {
  return {
    version: 2,
    rooms: buildInitialRooms(),
    categoriesOrder: [...ORIGINAL_CATEGORIES],
    menu: buildDefaultMenuItems(),
    drafts: {},
    bills: [],
    nextBillSeq: 1001,
    language: 'en',
  };
}

/**
 * Ensures all 17 original categories and 150 original items are preserved even when
 * migrating from prototype storage or older backups.
 */
export function ensureOriginalMenuPresent(
  existingMenu: MenuItem[],
  existingCategories: string[]
): { menu: MenuItem[]; categoriesOrder: string[] } {
  const byId = new Map<string, MenuItem>();
  for (const item of existingMenu) {
    byId.set(item.id, item);
  }

  const defaults = buildDefaultMenuItems();
  const mergedMenu: MenuItem[] = [...existingMenu];

  for (const def of defaults) {
    if (!byId.has(def.id)) {
      const matchByOrig = existingMenu.find(
        (m) =>
          m.category === def.category &&
          (m.originalName === def.name || m.name === def.name)
      );
      if (!matchByOrig) {
        mergedMenu.push(def);
      }
    }
  }

  const catSet = new Set<string>(existingCategories);
  for (const cat of ORIGINAL_CATEGORIES) {
    catSet.add(cat);
  }
  for (const item of mergedMenu) {
    catSet.add(item.category);
  }

  return {
    menu: mergedMenu,
    categoriesOrder: Array.from(catSet),
  };
}

function tryMigratePrototypeState(): HotelAriesState | null {
  try {
    const rawRooms = localStorage.getItem('ariesRooms');
    const rawMenu = localStorage.getItem('ariesMenu');
    const rawBills = localStorage.getItem('ariesBills');

    if (!rawRooms && !rawMenu && !rawBills) {
      return null;
    }

    const base = createDefaultState();

    // Migrate prototype rooms
    if (rawRooms) {
      const parsedRooms = JSON.parse(rawRooms);
      if (Array.isArray(parsedRooms) && parsedRooms.length > 0) {
        const existingNames = new Set(base.rooms.map((r) => r.name));
        for (const rName of parsedRooms) {
          const clean = String(rName || '').trim();
          if (clean && !existingNames.has(clean)) {
            base.rooms.push({
              id: `room-legacy-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
              name: clean,
              guestName: '',
              guestPhone: '',
              createdAt: new Date().toISOString(),
            });
            existingNames.add(clean);
          }
        }
      }
    }

    // Migrate prototype edited prices & any extra items
    if (rawMenu) {
      const parsedMenu = JSON.parse(rawMenu) as Record<string, Record<string, number>>;
      if (parsedMenu && typeof parsedMenu === 'object') {
        for (const [cat, items] of Object.entries(parsedMenu)) {
          if (!items || typeof items !== 'object') continue;
          if (!base.categoriesOrder.includes(cat)) {
            base.categoriesOrder.push(cat);
          }
          for (const [name, priceVal] of Object.entries(items)) {
            const numericPrice = Math.max(0, Number(priceVal) || 0);
            const origId = makeOriginalItemId(cat, name);
            const existing = base.menu.find((m) => m.id === origId);
            if (existing) {
              existing.price = numericPrice;
            } else {
              base.menu.push({
                id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                category: cat,
                name,
                price: numericPrice,
                isOriginal: false,
              });
            }
          }
        }
      }
    }

    // Migrate prototype saved bills
    if (rawBills) {
      const parsedBills = JSON.parse(rawBills);
      if (Array.isArray(parsedBills)) {
        const migratedBills: SavedBill[] = [];
        for (const b of parsedBills) {
          if (!b || !Array.isArray(b.items)) continue;
          const roomName = String(b.room || '101');
          let matchedRoom = base.rooms.find((r) => r.name === roomName);
          if (!matchedRoom) {
            matchedRoom = {
              id: `room-legacy-${roomName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              name: roomName,
              guestName: '',
              guestPhone: '',
              createdAt: new Date().toISOString(),
            };
            base.rooms.push(matchedRoom);
          }
          const items: CartLine[] = b.items.map((it: Record<string, unknown>) => ({
            itemId: makeOriginalItemId(String(it.cat || 'General'), String(it.name || 'Item')),
            category: String(it.cat || 'General'),
            name: String(it.name || 'Item'),
            price: Math.max(0, Number(it.price) || 0),
            qty: Math.max(1, parseInt(String(it.qty || 1), 10) || 1),
          }));
          const total = items.reduce((s, line) => s + line.price * line.qty, 0);
          migratedBills.push({
            id: `bill-${b.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            billNumber: `HA-${base.nextBillSeq++}`,
            roomId: matchedRoom.id,
            roomNameSnapshot: matchedRoom.name,
            guestName: String(b.guest || ''),
            guestPhone: '',
            createdAt: typeof b.id === 'number' ? new Date(b.id).toISOString() : new Date().toISOString(),
            items,
            total,
            status: 'unpaid',
          });
        }
        base.bills = migratedBills;
      }
    }

    return base;
  } catch {
    return null;
  }
}

export function loadHotelState(storageKey: string = STORAGE_KEY): HotelAriesState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<HotelAriesState>;
      const rooms =
        Array.isArray(parsed.rooms) && parsed.rooms.length > 0
          ? parsed.rooms
          : buildInitialRooms();
      const { menu, categoriesOrder } = ensureOriginalMenuPresent(
        Array.isArray(parsed.menu) ? parsed.menu : buildDefaultMenuItems(),
        Array.isArray(parsed.categoriesOrder) ? parsed.categoriesOrder : [...ORIGINAL_CATEGORIES]
      );
      return {
        version: 2,
        rooms,
        categoriesOrder,
        menu,
        drafts: parsed.drafts && typeof parsed.drafts === 'object' ? parsed.drafts : {},
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        nextBillSeq: typeof parsed.nextBillSeq === 'number' && parsed.nextBillSeq >= 1001 ? parsed.nextBillSeq : 1001,
        language: parsed.language === 'hi' ? 'hi' : 'en',
      };
    }

    if (storageKey !== STORAGE_KEY) {
      return createDefaultState();
    }

    const migrated = tryMigratePrototypeState();
    if (migrated) {
      saveHotelState(migrated, storageKey);
      return migrated;
    }
  } catch {
    // Fall back safely to default catalog
  }

  return createDefaultState();
}

export function saveHotelState(state: HotelAriesState, storageKey: string = STORAGE_KEY): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota exceptions gracefully
  }
}

export function createBackupPayload(state: HotelAriesState): BackupPayload {
  return {
    app: 'Hotel Aries Food Billing',
    version: 2,
    exportedAt: new Date().toISOString(),
    rooms: state.rooms,
    categoriesOrder: state.categoriesOrder,
    menu: state.menu,
    drafts: state.drafts,
    bills: state.bills,
    nextBillSeq: state.nextBillSeq,
  };
}

export interface ParsedBackupPreview {
  payload: BackupPayload;
  roomCount: number;
  menuItemCount: number;
  billCount: number;
  draftRoomsCount: number;
  exportedAt: string;
}

export function parseAndValidateBackup(rawText: string): { ok: true; data: ParsedBackupPreview } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON file format.' };
    }

    if (!Array.isArray(parsed.rooms) || !Array.isArray(parsed.bills)) {
      return {
        ok: false,
        error: 'This file is missing Hotel Aries rooms or bills data.',
      };
    }

    const safeRooms: Room[] = parsed.rooms
      .filter((r: unknown): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r: Record<string, unknown>, idx: number) => ({
        id: String(r.id || `room-import-${idx + 1}`),
        name: String(r.name || `Room ${idx + 1}`).trim() || `Room ${idx + 1}`,
        guestName: String(r.guestName || ''),
        guestPhone: String(r.guestPhone || ''),
        createdAt: String(r.createdAt || new Date().toISOString()),
        isCompleted: r.isCompleted === true,
      }));

    if (safeRooms.length === 0) {
      return { ok: false, error: 'Backup contains no valid rooms.' };
    }

    const rawMenu: MenuItem[] = Array.isArray(parsed.menu)
      ? parsed.menu
          .filter((m: unknown): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
          .map((m: Record<string, unknown>, idx: number) => {
            const cat = String(m.category || 'Indian Food');
            const name = String(m.name || `Item ${idx + 1}`);
            const isOrig = Boolean(m.isOriginal);
            const origPriceLookup = ORIGINAL_MENU_CATALOG[cat]?.[String(m.originalName || name)];
            return {
              id: String(m.id || (isOrig ? makeOriginalItemId(cat, name) : `custom-imp-${idx}`)),
              category: cat,
              name,
              price: Math.max(0, Number(m.price) || 0),
              isOriginal: isOrig || origPriceLookup !== undefined,
              originalName: m.originalName ? String(m.originalName) : origPriceLookup !== undefined ? name : undefined,
              originalPrice:
                typeof m.originalPrice === 'number'
                  ? m.originalPrice
                  : origPriceLookup,
            };
          })
      : buildDefaultMenuItems();

    const { menu, categoriesOrder } = ensureOriginalMenuPresent(
      rawMenu,
      Array.isArray(parsed.categoriesOrder) ? parsed.categoriesOrder.map(String) : [...ORIGINAL_CATEGORIES]
    );

    const safeBills: SavedBill[] = parsed.bills
      .filter((b: unknown): b is Record<string, unknown> => Boolean(b && typeof b === 'object' && Array.isArray((b as Record<string, unknown>).items)))
      .map((b: Record<string, unknown>, idx: number) => {
        const items: CartLine[] = (b.items as Record<string, unknown>[]).map((it, iIdx) => ({
          itemId: String(it.itemId || `line-${iIdx}`),
          category: String(it.category || 'Food'),
          name: String(it.name || 'Item'),
          price: Math.max(0, Number(it.price) || 0),
          qty: Math.max(1, parseInt(String(it.qty || 1), 10) || 1),
        }));
        const computedTotal = items.reduce((sum, l) => sum + l.price * l.qty, 0);
        return {
          id: String(b.id || `bill-imp-${Date.now()}-${idx}`),
          billNumber: String(b.billNumber || `HA-${1001 + idx}`),
          roomId: String(b.roomId || safeRooms[0].id),
          roomNameSnapshot: String(b.roomNameSnapshot || safeRooms[0].name),
          guestName: String(b.guestName || ''),
          guestPhone: String(b.guestPhone || ''),
          createdAt: String(b.createdAt || new Date().toISOString()),
          items,
          total: computedTotal,
          status: b.status === 'paid' ? 'paid' : 'unpaid',
        };
      });

    const safeDrafts: Record<string, CartLine[]> = {};
    if (parsed.drafts && typeof parsed.drafts === 'object') {
      for (const [roomId, lines] of Object.entries(parsed.drafts as Record<string, unknown>)) {
        if (Array.isArray(lines) && lines.length > 0) {
          safeDrafts[roomId] = lines.map((it: Record<string, unknown>, idx: number) => ({
            itemId: String(it.itemId || `draft-${idx}`),
            category: String(it.category || 'Food'),
            name: String(it.name || 'Item'),
            price: Math.max(0, Number(it.price) || 0),
            qty: Math.max(1, parseInt(String(it.qty || 1), 10) || 1),
          }));
        }
      }
    }

    const payload: BackupPayload = {
      app: 'Hotel Aries Food Billing',
      version: 2,
      exportedAt: String(parsed.exportedAt || new Date().toISOString()),
      rooms: safeRooms,
      categoriesOrder,
      menu,
      drafts: safeDrafts,
      bills: safeBills,
      nextBillSeq:
        typeof parsed.nextBillSeq === 'number' && parsed.nextBillSeq >= 1001
          ? parsed.nextBillSeq
          : 1001 + safeBills.length,
    };

    return {
      ok: true,
      data: {
        payload,
        roomCount: safeRooms.length,
        menuItemCount: menu.length,
        billCount: safeBills.length,
        draftRoomsCount: Object.keys(safeDrafts).length,
        exportedAt: payload.exportedAt,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Could not read JSON. Please select a valid Hotel Aries backup file.',
    };
  }
}

export function mergeBackupIntoState(
  current: HotelAriesState,
  backup: BackupPayload
): HotelAriesState {
  // Merge rooms by ID or case-insensitive name
  const roomMap = new Map<string, Room>();
  for (const r of current.rooms) {
    roomMap.set(r.id, r);
  }
  const existingNames = new Set(current.rooms.map((r) => r.name.toLowerCase()));
  const mergedRooms = [...current.rooms];

  for (const br of backup.rooms) {
    const existing = roomMap.get(br.id);
    if (existing) {
      // Preserve a completed status arriving from the other device during initial sync.
      if (br.isCompleted && !existing.isCompleted) {
        const updated = { ...existing, isCompleted: true };
        const index = mergedRooms.findIndex((room) => room.id === br.id);
        if (index >= 0) mergedRooms[index] = updated;
        roomMap.set(br.id, updated);
      }
    } else if (!existingNames.has(br.name.toLowerCase())) {
      mergedRooms.push(br);
      roomMap.set(br.id, br);
      existingNames.add(br.name.toLowerCase());
    }
  }

  // Merge bills by unique ID
  const existingBillIds = new Set(current.bills.map((b) => b.id));
  const mergedBills = [...current.bills];
  for (const bb of backup.bills) {
    if (!existingBillIds.has(bb.id)) {
      mergedBills.push(bb);
      existingBillIds.add(bb.id);
    }
  }
  mergedBills.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Merge menu (add custom items from backup without removing current items)
  const existingMenuIds = new Set(current.menu.map((m) => m.id));
  const mergedMenu = [...current.menu];
  for (const bm of backup.menu) {
    if (!existingMenuIds.has(bm.id)) {
      mergedMenu.push(bm);
      existingMenuIds.add(bm.id);
    }
  }

  const { menu, categoriesOrder } = ensureOriginalMenuPresent(mergedMenu, [
    ...current.categoriesOrder,
    ...backup.categoriesOrder,
  ]);

  // Keep existing drafts, fill empty rooms from backup
  const mergedDrafts: Record<string, CartLine[]> = { ...current.drafts };
  for (const [roomId, lines] of Object.entries(backup.drafts)) {
    if (!mergedDrafts[roomId] || mergedDrafts[roomId].length === 0) {
      mergedDrafts[roomId] = lines;
    }
  }

  return {
    ...current,
    rooms: mergedRooms,
    menu,
    categoriesOrder,
    drafts: mergedDrafts,
    bills: mergedBills,
    nextBillSeq: Math.max(current.nextBillSeq, backup.nextBillSeq, 1001 + mergedBills.length),
  };
}
