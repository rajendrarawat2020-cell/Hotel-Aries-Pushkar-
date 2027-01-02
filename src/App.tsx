import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import {
  BedDouble,
  ReceiptText,
  SlidersHorizontal,
  UtensilsCrossed,
  WifiOff,
} from 'lucide-react';
import { buildDefaultMenuItems, ORIGINAL_CATEGORIES } from './data/originalMenu';
import { getTranslations } from './data/translations';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  AppTab,
  CartLine,
  RecentOrder,
  HotelAriesState,
  HotelAccount,
  Language,
  MenuItem,
  SavedBill,
} from './types/billing';
import { PrintableBillData } from './utils/billFormat';
import {
  createDefaultState,
  loadHotelAccounts,
  loadActiveHotelId,
  hotelStateStorageKey,
  saveHotelAccounts,
  saveActiveHotelId,
  loadHotelState,
  mergeBackupIntoState,
  ParsedBackupPreview,
  saveHotelState,
} from './utils/storage';
import { BillingView } from './components/BillingView';
import { HistoryView } from './components/HistoryView';
import { MenuAndDataView } from './components/MenuAndDataView';
import { ReceiptPrintView } from './components/ReceiptPrintView';
import { RoomsView } from './components/RoomsView';
import { CloudSync } from './components/CloudSync';

export default function App() {
  const [hotelAccounts, setHotelAccounts] = useState<HotelAccount[]>(() => loadHotelAccounts());
  const [activeHotelId, setActiveHotelId] = useState<string>(() => loadActiveHotelId(loadHotelAccounts()));
  const [state, setState] = useState<HotelAriesState>(() => loadHotelState(hotelStateStorageKey(loadActiveHotelId(loadHotelAccounts()))));
  const [activeTab, setActiveTab] = useState<AppTab>('rooms');
  const [activeRoomId, setActiveRoomId] = useState<string>(() => state.rooms[0]?.id || 'room-101');
  const [historyRoomFilter, setHistoryRoomFilter] = useState<string>('ALL');
  const [printTarget, setPrintTarget] = useState<PrintableBillData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const navigationStack = useRef<AppTab[]>(['rooms']);
  // Prevent rapid repeated taps from saving the same room draft more than once.
  const savingRoomsRef = useRef<Set<string>>(new Set());
  // Rooms whose saved bill was reopened for editing (not a new order).
  const editingRoomsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const roomId of savingRoomsRef.current) {
      if (!(state.drafts[roomId]?.length)) savingRoomsRef.current.delete(roomId);
    }
  }, [state.drafts]);
  const navigateToTab = useCallback((tab: AppTab) => {
    const current = navigationStack.current[navigationStack.current.length - 1] || 'rooms';
    if (tab === current) return;
    if (tab === 'rooms') {
      navigationStack.current = ['rooms'];
      setActiveTab('rooms');
      window.history.replaceState({ foodBillTab: 'rooms' }, '', window.location.pathname + window.location.search);
      return;
    }
    navigationStack.current = [...navigationStack.current, tab];
    window.history.pushState({ foodBillTab: tab }, '', '#food-bill-' + tab);
    setActiveTab(tab);
  }, []);

  useEffect(() => {
    window.history.replaceState({ foodBillTab: 'rooms' }, '', window.location.pathname + window.location.search);

    // Android hardware Back is delivered by Capacitor's native App plugin,
    // not reliably as a browser popstate event inside the WebView.
    let removeNativeBackListener: (() => void) | undefined;
    let disposed = false;
    CapacitorApp.addListener('backButton', () => {
      const stack = navigationStack.current;
      if (stack.length > 1) {
        stack.pop();
        setActiveTab(stack[stack.length - 1] || 'rooms');
        // Keep browser history aligned for PWA/browser Back as well.
        window.history.replaceState({ foodBillTab: stack[stack.length - 1] || 'rooms' }, '', window.location.pathname + window.location.search);
      } else {
        CapacitorApp.exitApp();
      }
    }).then((listener) => {
      if (disposed) listener.remove();
      else removeNativeBackListener = () => { void listener.remove(); };
    });

    const handleBrowserBack = () => {
      const stack = navigationStack.current;
      if (stack.length > 1) {
        stack.pop();
        setActiveTab(stack[stack.length - 1] || 'rooms');
      } else {
        setActiveTab('rooms');
      }
    };
    window.addEventListener('popstate', handleBrowserBack);
    return () => {
      disposed = true;
      removeNativeBackListener?.();
      window.removeEventListener('popstate', handleBrowserBack);
    };
  }, []);


  const isOnline = useOnlineStatus();
  const t = useMemo(() => getTranslations(state.language), [state.language]);

  // Automatically expire food bills older than one calendar month.
  // This runs on app startup and whenever cloud/local state is refreshed.
  useEffect(() => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 1);
    setState((prev) => {
      const retainedBills = prev.bills.filter((bill) => {
        const createdAt = new Date(bill.createdAt).getTime();
        // Keep malformed/undated records rather than risk deleting valid history.
        return !Number.isFinite(createdAt) || createdAt >= cutoff.getTime();
      });
      return retainedBills.length === prev.bills.length
        ? prev
        : { ...prev, bills: retainedBills };
    });
  }, [activeHotelId, state.bills]);

  // Persist every state change immediately to local offline storage
  useEffect(() => {
    saveHotelState(state, hotelStateStorageKey(activeHotelId));
  }, [state, activeHotelId]);

  useEffect(() => {
    saveHotelAccounts(hotelAccounts);
  }, [hotelAccounts]);

  useEffect(() => {
    saveActiveHotelId(activeHotelId);
  }, [activeHotelId]);

  // Keep activeRoomId always pointing to a valid room
  const activeRoom = useMemo(() => {
    return state.rooms.find((r) => r.id === activeRoomId && !r.isCompleted) || state.rooms.find((r) => !r.isCompleted);
  }, [state.rooms, activeRoomId]);

  const activeCart = useMemo(
    () => (activeRoom ? state.drafts[activeRoom.id] || [] : []),
    [state.drafts, activeRoom]
  );

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const activeHotel = hotelAccounts.find((hotel) => hotel.id === activeHotelId) || hotelAccounts[0];

  const handleSwitchHotel = useCallback((hotelId: string) => {
    if (!hotelId || hotelId === activeHotelId) return;
    saveHotelState(state, hotelStateStorageKey(activeHotelId));
    const nextState = loadHotelState(hotelStateStorageKey(hotelId));
    setState(nextState);
    setActiveHotelId(hotelId);
    setActiveRoomId(nextState.rooms[0]?.id || 'room-101');
    setHistoryRoomFilter('ALL');
    notify('Switched to ' + (hotelAccounts.find((hotel) => hotel.id === hotelId)?.name || 'hotel') + '.');
  }, [activeHotelId, state, hotelAccounts, notify]);

  const handleAddHotel = useCallback((rawName: string) => {
    const name = rawName.trim();
    if (!name) return { ok: false, error: 'Please enter a hotel name.' };
    if (hotelAccounts.some((hotel) => hotel.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: 'This hotel account already exists.' };
    }
    const id = 'hotel-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    const nextAccounts = [...hotelAccounts, { id, name }];
    saveHotelState(state, hotelStateStorageKey(activeHotelId));
    setHotelAccounts(nextAccounts);
    setState(createDefaultState());
    setActiveHotelId(id);
    setActiveRoomId('room-101');
    setHistoryRoomFilter('ALL');
    notify('Added hotel account: ' + name);
    return { ok: true };
  }, [hotelAccounts, activeHotelId, state, notify]);

  const handleRenameHotel = useCallback((hotelId: string, rawName: string) => {
    const name = rawName.trim();
    if (!name) return { ok: false, error: 'Please enter a hotel name.' };
    if (hotelAccounts.some((hotel) => hotel.id !== hotelId && hotel.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: 'Another hotel already uses this name.' };
    }
    setHotelAccounts((prev) => prev.map((hotel) => hotel.id === hotelId ? { ...hotel, name } : hotel));
    notify('Hotel name updated.');
    return { ok: true };
  }, [hotelAccounts, notify]);

  const handleDeleteHotel = useCallback((hotelId: string) => {
    if (hotelAccounts.length <= 1) {
      notify('At least one hotel account must remain.');
      return;
    }
    const remaining = hotelAccounts.filter((hotel) => hotel.id !== hotelId);
    if (hotelId === activeHotelId) {
      saveHotelState(state, hotelStateStorageKey(activeHotelId));
      const nextHotel = remaining[0];
      const nextState = loadHotelState(hotelStateStorageKey(nextHotel.id));
      setState(nextState);
      setActiveHotelId(nextHotel.id);
      setActiveRoomId(nextState.rooms[0]?.id || 'room-101');
      setHistoryRoomFilter('ALL');
    }
    try { localStorage.removeItem(hotelStateStorageKey(hotelId)); } catch { /* ignore storage errors */ }
    setHotelAccounts(remaining);
    notify('Hotel account deleted.');
  }, [hotelAccounts, activeHotelId, state, notify]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Trigger native browser print after receipt DOM updates
  const handlePrintBill = useCallback((bill: PrintableBillData) => {
    setPrintTarget(bill);
    window.setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  const handleCompleteRoom = useCallback((roomId: string) => {
    const nextActiveRoom = state.rooms.find((room) => room.id !== roomId && !room.isCompleted);
    setActiveRoomId(nextActiveRoom?.id || '');
    setState((prev) => {
      const roomBills = prev.bills.filter((bill) => bill.roomId === roomId);
      const hasDraft = (prev.drafts[roomId] || []).length > 0;
      if (!roomBills.length || hasDraft || roomBills.some((bill) => bill.status !== 'paid')) {
        notify('Room can be completed only when all bills are paid and no running items remain.');
        return prev;
      }
      return { ...prev, rooms: prev.rooms.map((room) => room.id === roomId ? { ...room, isCompleted: true } : room) };
    });
    notify('Room moved to Completed Folder.');
  }, [notify, state.rooms]);

  const handleDeleteRoom = useCallback((roomId: string) => {
    const room = state.rooms.find((item) => item.id === roomId);
    if (!room) return;
    const nextRoom = state.rooms.find((item) => item.id !== roomId && !item.isCompleted);
    setState((prev) => {
      const { [roomId]: _removedDraft, ...remainingDrafts } = prev.drafts;
      return {
        ...prev,
        rooms: prev.rooms.filter((item) => item.id !== roomId),
        drafts: remainingDrafts,
        deletedRoomIds: Array.from(new Set([...(prev.deletedRoomIds || []), roomId])),
      };
    });
    if (activeRoomId === roomId) setActiveRoomId(nextRoom?.id || '');
    notify(`Room ${room.name} deleted. Saved bill history has been retained.`);
  }, [state.rooms, activeRoomId, notify]);

  const handleRestoreRoom = useCallback((roomId: string) => {
    setActiveRoomId(roomId);
    setState((prev) => ({ ...prev, rooms: prev.rooms.map((room) => room.id === roomId ? { ...room, isCompleted: false } : room) }));
    notify('Room moved back to Active Rooms.');
  }, [notify]);

  // Room Operations
  const handleAddRoom = useCallback(
    (rawName: string): { ok: boolean; error?: string } => {
      const name = rawName.trim();
      if (!name) return { ok: false, error: 'Please enter a room number or name.' };
      const duplicate = state.rooms.some(
        (r) => r.name.toLowerCase() === name.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `Room "${name}" already exists.` };
      }

      const newRoom = {
        id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        guestName: '',
        guestPhone: '',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        rooms: [...prev.rooms, newRoom],
      }));
      setActiveRoomId(newRoom.id);
      notify(`Added Room ${name}.`);
      return { ok: true };
    },
    [state.rooms, notify]
  );

  const handleRenameRoom = useCallback(
    (roomId: string, rawNewName: string): { ok: boolean; error?: string } => {
      const nextName = rawNewName.trim();
      if (!nextName) return { ok: false, error: 'Room name cannot be empty.' };
      const duplicate = state.rooms.some(
        (r) => r.id !== roomId && r.name.toLowerCase() === nextName.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `Room "${nextName}" already exists.` };
      }

      setState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, name: nextName } : r)),
        bills: prev.bills.map((b) =>
          b.roomId === roomId ? { ...b, roomNameSnapshot: nextName } : b
        ),
      }));
      notify(`Room renamed to ${nextName}.`);
      return { ok: true };
    },
    [state.rooms, notify]
  );

  const handleUpdateRoomGuest = useCallback(
    (roomId: string, guestName: string, guestPhone: string) => {
      setState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, guestName, guestPhone } : r
        ),
      }));
    },
    []
  );

  // Cart Operations (isolated per room)
  const handleAddItemToCart = useCallback(
    (item: MenuItem) => {
      if (!activeRoom) return;
      setState((prev) => {
        const roomCart = prev.drafts[activeRoom.id] || [];
        const existing = roomCart.find((l) => l.itemId === item.id);
        const nextCart = existing
          ? roomCart.map((l) =>
              l.itemId === item.id ? { ...l, qty: l.qty + 1, price: item.price, name: item.name } : l
            )
          : [
              ...roomCart,
              {
                itemId: item.id,
                category: item.category,
                name: item.name,
                price: item.price,
                qty: 1,
              },
            ];
        return {
          ...prev,
          drafts: {
            ...prev.drafts,
            [activeRoom.id]: nextCart,
          },
        };
      });
    },
    [activeRoom]
  );

  const handleUpdateCartQty = useCallback(
    (itemId: string, value: number, relative = false) => {
      if (!activeRoom) return;
      setState((prev) => {
        const roomCart = prev.drafts[activeRoom.id] || [];
        const currentLine = roomCart.find((line) => line.itemId === itemId);
        const nextQty = relative
          ? (currentLine?.qty || 0) + value
          : value;
        const nextCart =
          nextQty <= 0
            ? roomCart.filter((line) => line.itemId !== itemId)
            : currentLine
              ? roomCart.map((line) => line.itemId === itemId ? { ...line, qty: nextQty } : line)
              : roomCart;
        return {
          ...prev,
          drafts: {
            ...prev.drafts,
            [activeRoom.id]: nextCart,
          },
        };
      });
    },
    [activeRoom]
  );

  const handleRemoveCartItem = useCallback(
    (itemId: string) => {
      if (!activeRoom) return;
      setState((prev) => ({
        ...prev,
        drafts: {
          ...prev.drafts,
          [activeRoom.id]: (prev.drafts[activeRoom.id] || []).filter(
            (l) => l.itemId !== itemId
          ),
        },
      }));
    },
    [activeRoom]
  );

  const handleClearCart = useCallback(() => {
    if (!activeRoom) return;
    setState((prev) => ({
      ...prev,
      drafts: {
        ...prev.drafts,
        [activeRoom.id]: [],
      },
    }));
    notify(`Cleared active order for Room ${activeRoom.name}.`);
  }, [activeRoom, notify]);

  // Save or update the single running bill for this room.
  const handleSaveBill = useCallback((guestNameOverride?: string, guestPhoneOverride?: string) => {
    if (!activeRoom) return;
    const roomId = activeRoom.id;
    if (savingRoomsRef.current.has(roomId)) return;
    savingRoomsRef.current.add(roomId);
    const isEditingSavedBill = editingRoomsRef.current.has(roomId);
    const finalGuestName = (guestNameOverride ?? activeRoom.guestName ?? '').trim();
    const finalGuestPhone = (guestPhoneOverride ?? activeRoom.guestPhone ?? '').trim();

    setState((prev) => {
      // Always read the latest draft inside the state transaction. A second tap
      // must not reuse the old cart snapshot and append the same order again.
      const lines = prev.drafts[roomId] || [];
      if (lines.length === 0) return prev;
      const createdAt = new Date().toISOString();
      const newOrder: RecentOrder | null = isEditingSavedBill ? null : {
        id: 'order-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        createdAt,
        items: lines.map((line) => ({ ...line })),
      };
      const roomBills = prev.bills.filter((bill) => bill.roomId === roomId);
      const latestBill = [...roomBills].sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )[0];

      // Reopened bills contain the complete saved bill. Replace its lines on edit;
      // do not append the old bill quantities to themselves or create a fake new order.
      const combinedLines = new Map<string, CartLine>();
      const sourceLines = isEditingSavedBill ? lines : [...roomBills.flatMap((bill) => bill.items), ...lines];
      for (const line of sourceLines) {
        const key = [line.itemId, line.name.trim().toLowerCase(), line.price].join('|');
        const existing = combinedLines.get(key);
        if (existing) existing.qty += line.qty;
        else combinedLines.set(key, { ...line });
      }
      const items = Array.from(combinedLines.values());
      const total = items.reduce((sum, line) => sum + line.price * line.qty, 0);
      const previousOrders = roomBills.flatMap((bill) =>
        bill.recentOrders?.length
          ? bill.recentOrders
          : [{ id: 'legacy-' + bill.id, createdAt: bill.createdAt, items: bill.items.map((line) => ({ ...line })) }]
      );
      const recentOrders = newOrder
        ? [...previousOrders, newOrder]
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
            .slice(-50)
        : previousOrders;

      const { [activeRoom.id]: _clearedDraft, ...otherDrafts } = prev.drafts;
      if (latestBill) {
        const removedBillIds = roomBills.filter((bill) => bill.id !== latestBill.id).map((bill) => bill.id);
        const updatedBill: SavedBill = {
          ...latestBill,
          roomNameSnapshot: activeRoom.name,
          guestName: finalGuestName,
          guestPhone: finalGuestPhone,
          items,
          total,
          discount: Math.min(latestBill.discount || 0, total),
          advancePaid: Math.min(latestBill.advancePaid || 0, Math.max(0, total - Math.min(latestBill.discount || 0, total))),
          status: 'unpaid',
          recentOrders,
          hotelName: activeHotel?.name || latestBill.hotelName || 'Hotel Aries Pushkar',
        };
        return {
          ...prev,
          rooms: prev.rooms.map((room) => room.id === roomId ? { ...room, guestName: finalGuestName, guestPhone: finalGuestPhone } : room),
          bills: prev.bills
            .filter((bill) => bill.roomId !== activeRoom.id || bill.id === latestBill.id)
            .map((bill) => bill.id === latestBill.id ? updatedBill : bill),
          deletedBillIds: Array.from(new Set([...(prev.deletedBillIds || []), ...removedBillIds])),
          drafts: otherDrafts,
        };
      }

      const billNumber = 'HA-' + prev.nextBillSeq;
      const newBill: SavedBill = {
        id: 'bill-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        billNumber,
        roomId: activeRoom.id,
        roomNameSnapshot: activeRoom.name,
        guestName: finalGuestName,
        guestPhone: finalGuestPhone,
        createdAt,
        items,
        total,
        status: 'unpaid',
        hotelName: activeHotel?.name || 'Hotel Aries Pushkar',
        recentOrders: newOrder ? [newOrder] : [],
      };
      return {
        ...prev,
        rooms: prev.rooms.map((room) => room.id === roomId ? { ...room, guestName: finalGuestName, guestPhone: finalGuestPhone } : room),
        bills: [newBill, ...prev.bills],
        nextBillSeq: prev.nextBillSeq + 1,
        drafts: otherDrafts,
      };
    });
    editingRoomsRef.current.delete(roomId);

    setHistoryRoomFilter(activeRoom.id);
    notify('Room ' + activeRoom.name + ' bill updated with the latest order.');
  }, [activeRoom, activeHotel, notify]);

  // History Operations
  const handleToggleBillStatus = useCallback(
    (billId: string) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          b.id === billId ? { ...b, status: b.status === 'paid' ? 'unpaid' : 'paid' } : b
        ),
      }));
    },
    []
  );

  const handleReopenBill = useCallback(
    (bill: SavedBill) => {
      const targetRoomId = state.rooms.some((r) => r.id === bill.roomId)
        ? bill.roomId
        : state.rooms[0]?.id;
      if (!targetRoomId) return;

      editingRoomsRef.current.add(targetRoomId);
      setState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === targetRoomId
            ? {
                ...r,
                guestName: bill.guestName || r.guestName,
                guestPhone: bill.guestPhone || r.guestPhone,
              }
            : r
        ),
        drafts: {
          ...prev.drafts,
          [targetRoomId]: bill.items.map((l) => ({ ...l })),
        },
      }));
      setActiveRoomId(targetRoomId);
      navigateToTab('billing');
      notify(`Loaded ${bill.billNumber} into Room ${bill.roomNameSnapshot}.`);
    },
    [state.rooms, notify]
  );

  const handleDeleteBill = useCallback(
    (billId: string) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.filter((b) => b.id !== billId),
        deletedBillIds: Array.from(new Set([...(prev.deletedBillIds || []), billId])),
      }));
      notify('Bill deleted.');
    },
    [notify]
  );

  // Menu Editing Operations
  const handleUpdateMenuItem = useCallback((itemId: string, name: string, price: number) => {
    setState((prev) => ({
      ...prev,
      menu: prev.menu.map((m) => (m.id === itemId ? { ...m, name, price } : m)),
    }));
  }, []);

  const handleResetSingleMenuItem = useCallback(
    (itemId: string) => {
      setState((prev) => ({
        ...prev,
        menu: prev.menu.map((m) =>
          m.id === itemId && m.isOriginal
            ? {
                ...m,
                name: m.originalName ?? m.name,
                price: m.originalPrice ?? m.price,
              }
            : m
        ),
      }));
      notify('Restored original menu rate.');
    },
    [notify]
  );

  const handleDeleteCustomMenuItem = useCallback(
    (itemId: string) => {
      setState((prev) => ({
        ...prev,
        menu: prev.menu.filter((m) => m.id !== itemId),
      }));
      notify('Menu item deleted.');
    },
    [notify]
  );

  const handleAddMenuItem = useCallback(
    (category: string, name: string, price: number): { ok: boolean; error?: string } => {
      const exists = state.menu.some(
        (m) =>
          m.category.toLowerCase() === category.toLowerCase() &&
          m.name.toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        return { ok: false, error: `"${name}" already exists in ${category}.` };
      }

      const newItem: MenuItem = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category,
        name,
        price,
        isOriginal: false,
      };
      setState((prev) => ({
        ...prev,
        categoriesOrder: prev.categoriesOrder.includes(category)
          ? prev.categoriesOrder
          : [...prev.categoriesOrder, category],
        menu: [...prev.menu, newItem],
      }));
      notify(`Added "${name}" to ${category}.`);
      return { ok: true };
    },
    [state.menu, notify]
  );

  const handleDeleteAllMenu = useCallback(() => {
    setState((prev) => ({
      ...prev,
      menu: [],
      categoriesOrder: [],
    }));
    notify('Entire menu deleted. Rooms and saved bills are unchanged.');
  }, [notify]);

  const handleResetAllMenuToOriginal = useCallback(() => {
    const defaults = buildDefaultMenuItems();
    setState((prev) => {
      const customItems = prev.menu.filter((m) => !m.isOriginal);
      const cats = new Set<string>([...ORIGINAL_CATEGORIES]);
      for (const c of customItems) cats.add(c.category);
      return {
        ...prev,
        categoriesOrder: Array.from(cats),
        menu: [...defaults, ...customItems],
      };
    });
    notify('Restored all 150 original Hotel Aries menu items and prices.');
  }, [notify]);

  // Backup & Restore Operations
  const handleRestoreReplace = useCallback(
    (preview: ParsedBackupPreview) => {
      setState((prev) => ({
        version: 2,
        rooms: preview.payload.rooms.filter((room) => !(prev.deletedRoomIds || []).includes(room.id) && !(preview.payload.deletedRoomIds || []).includes(room.id)),
        categoriesOrder: preview.payload.categoriesOrder,
        menu: preview.payload.menu,
        drafts: Object.fromEntries(Object.entries(preview.payload.drafts).filter(([roomId]) => !(prev.deletedRoomIds || []).includes(roomId) && !(preview.payload.deletedRoomIds || []).includes(roomId))),
        bills: preview.payload.bills.filter((bill) => !(prev.deletedBillIds || []).includes(bill.id) && !(preview.payload.deletedBillIds || []).includes(bill.id)),
        nextBillSeq: preview.payload.nextBillSeq,
        language: prev.language,
        deletedRoomIds: Array.from(new Set([...(prev.deletedRoomIds || []), ...(preview.payload.deletedRoomIds || [])])),
        deletedBillIds: Array.from(new Set([...(prev.deletedBillIds || []), ...(preview.payload.deletedBillIds || [])])),
      }));
      setActiveRoomId(preview.payload.rooms[0]?.id || 'room-101');
      notify(`Restored ${preview.billCount} bills and ${preview.roomCount} rooms.`);
    },
    [notify]
  );

  const handleRestoreMerge = useCallback(
    (preview: ParsedBackupPreview) => {
      setState((prev) => mergeBackupIntoState(prev, preview.payload));
      notify('Merged backup data with existing hotel records.');
    },
    [notify]
  );

  const handleChangeLanguage = useCallback((language: Language) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const navItems: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'rooms', label: t.navRooms, icon: BedDouble },
    { id: 'billing', label: t.navBilling, icon: UtensilsCrossed },
    { id: 'history', label: t.navHistory, icon: ReceiptText },
    { id: 'menu', label: t.navMenuData, icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-screen bg-[#f5f6f2] text-[#14221d]">
      {/* Desktop / Tablet Top Bar (3-Zone Contract) & Mobile Compact Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#dfe5e0] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 md:h-15 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateToTab('rooms')}
            className="text-lg font-bold tracking-tight text-[#173b32] whitespace-nowrap shrink-0 focus:outline-none"
          >
            {t.appName}
          </button>

          {/* Zone 2 (Desktop): 4 Single-Line Text Navigation Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#173b32] border-[#173b32] font-semibold'
                      : 'text-[#5b6962] border-transparent hover:text-[#14221d]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Contextual Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigateToTab('billing')}
              className="min-h-[38px] md:min-h-[40px] px-4 py-1.5 rounded-xl bg-[#173b32] text-white text-xs font-semibold hover:bg-[#112c25] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              {activeTab === 'billing' && activeRoom
                ? `${t.roomLabel} ${activeRoom.name}`
                : t.newBillCta}
            </button>
          </div>
        </div>
      </header>

      {/* Non-Intrusive Offline Notice (shown strictly when device is offline) */}
      {!isOnline && (
        <div className="bg-[#173b32] text-white px-4 py-2 text-xs font-medium text-center flex items-center justify-center gap-2 no-print">
          <WifiOff className="w-3.5 h-3.5 text-[#d7ad62] shrink-0" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 no-print">
        <CloudSync state={state} setState={setState} activeHotelId={activeHotelId} />
      </div>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-32 md:pb-12 no-print">
        {activeTab === 'rooms' && (
          <RoomsView
            rooms={state.rooms}
            drafts={state.drafts}
            bills={state.bills}
            activeRoomId={activeRoom?.id || ''}
            t={t}
            onSelectRoomForBilling={(roomId) => {
              setActiveRoomId(roomId);
              navigateToTab('billing');
            }}
            onSelectRoomForHistory={(roomId) => {
              setHistoryRoomFilter(roomId);
              navigateToTab('history');
            }}
            onAddRoom={handleAddRoom}
            onRenameRoom={handleRenameRoom}
            onCompleteRoom={handleCompleteRoom}
            onRestoreRoom={handleRestoreRoom}
          />
        )}

        {activeTab === 'billing' && activeRoom && (
          <BillingView
            rooms={state.rooms}
            activeRoom={activeRoom}
            billNumber={`HA-${state.nextBillSeq}`}
            categoriesOrder={state.categoriesOrder}
            menu={state.menu}
            cart={activeCart}
            t={t}
            onChangeActiveRoom={(roomId) => setActiveRoomId(roomId)}
            onUpdateRoomGuest={handleUpdateRoomGuest}
            onAddItemToCart={handleAddItemToCart}
            onUpdateCartQty={handleUpdateCartQty}
            onRemoveCartItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onSaveBill={handleSaveBill}
            onPrintBill={handlePrintBill}
            onNotify={notify}
            hotelAccounts={hotelAccounts}
            activeHotelId={activeHotelId}
            onSwitchHotel={handleSwitchHotel}
            onAddHotel={handleAddHotel}
            onRenameHotel={handleRenameHotel}
            onDeleteHotel={handleDeleteHotel}
            hotelName={activeHotel?.name || 'Hotel Aries Pushkar'}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            rooms={state.rooms}
            bills={state.bills}
            selectedRoomFilter={historyRoomFilter}
            t={t}
            onChangeRoomFilter={setHistoryRoomFilter}
            onToggleBillStatus={handleToggleBillStatus}
            onReopenBill={handleReopenBill}
            onDeleteBill={handleDeleteBill}
            onUpdateBill={(billId, items) => setState((prev) => ({ ...prev, bills: prev.bills.map((bill) => bill.id === billId ? { ...bill, items, total: items.reduce((sum, line) => sum + line.price * line.qty, 0), discount: Math.min(bill.discount || 0, items.reduce((sum, line) => sum + line.price * line.qty, 0)), advancePaid: Math.min(bill.advancePaid || 0, Math.max(0, items.reduce((sum, line) => sum + line.price * line.qty, 0) - (bill.discount || 0))) } : bill) }))}
            onUpdateBillAmounts={(billId, amounts) => setState((prev) => ({ ...prev, bills: prev.bills.map((bill) => bill.id === billId ? { ...bill, ...amounts } : bill) }))}
            onPrintBill={handlePrintBill}
            hotelName={activeHotel?.name || 'Hotel Aries Pushkar'}
            onNotify={notify}
          />
        )}

        {activeTab === 'menu' && (
          <MenuAndDataView
            state={state}
            t={t}
            onDeleteRoom={handleDeleteRoom}
            onUpdateMenuItem={handleUpdateMenuItem}
            onResetSingleMenuItem={handleResetSingleMenuItem}
            onDeleteCustomMenuItem={handleDeleteCustomMenuItem}
            onAddMenuItem={handleAddMenuItem}
            onResetAllMenuToOriginal={handleResetAllMenuToOriginal}
          onDeleteAllMenu={handleDeleteAllMenu}
            onRestoreReplace={handleRestoreReplace}
            onRestoreMerge={handleRestoreMerge}
            onChangeLanguage={handleChangeLanguage}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Fixed 4-Tab Bottom Navigation Bar (Android Ergonomic Thumb Zone) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#dfe5e0] pb-safe no-print"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#173b32]' : 'text-[#5b6962]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Transient Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#14221d] text-white text-xs font-medium shadow-lg whitespace-nowrap no-print"
        >
          {toastMessage}
        </div>
      )}

      {/* Print-Only Receipt Layout */}
      <ReceiptPrintView bill={printTarget ? { ...printTarget, hotelName: printTarget.hotelName || activeHotel?.name || 'Hotel Aries Pushkar' } : null} />
    </div>
  );
}
