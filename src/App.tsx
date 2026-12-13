import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  HotelAriesState,
  Language,
  MenuItem,
  SavedBill,
} from './types/billing';
import { PrintableBillData } from './utils/billFormat';
import {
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
import { RoomBillView } from './components/RoomBillView';

export default function App() {
  const [state, setState] = useState<HotelAriesState>(() => loadHotelState());
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [roomBillMode, setRoomBillMode] = useState<'room' | 'combined'>('room');
  const [activeRoomId, setActiveRoomId] = useState<string>(() => state.rooms[0]?.id || 'room-101');
  const [historyRoomFilter, setHistoryRoomFilter] = useState<string>('ALL');
  const [printTarget, setPrintTarget] = useState<PrintableBillData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const t = useMemo(() => getTranslations(state.language), [state.language]);

  // Persist every state change immediately to local offline storage
  useEffect(() => {
    saveHotelState(state);
  }, [state]);

  // Keep activeRoomId always pointing to a valid room
  const activeRoom = useMemo(() => {
    return state.rooms.find((r) => r.id === activeRoomId) || state.rooms[0];
  }, [state.rooms, activeRoomId]);

  const activeCart = useMemo(
    () => (activeRoom ? state.drafts[activeRoom.id] || [] : []),
    [state.drafts, activeRoom]
  );

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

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
    (itemId: string, qty: number) => {
      if (!activeRoom) return;
      setState((prev) => {
        const roomCart = prev.drafts[activeRoom.id] || [];
        const nextCart =
          qty <= 0
            ? roomCart.filter((l) => l.itemId !== itemId)
            : roomCart.map((l) => (l.itemId === itemId ? { ...l, qty } : l));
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

  // Save Current Room Bill into Room's Bill History
  const handleSaveBill = useCallback(() => {
    if (!activeRoom) return;
    const lines = state.drafts[activeRoom.id] || [];
    if (lines.length === 0) return;

    const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
    const billNumber = `HA-${state.nextBillSeq}`;

    const newBill: SavedBill = {
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      billNumber,
      roomId: activeRoom.id,
      roomNameSnapshot: activeRoom.name,
      guestName: activeRoom.guestName.trim(),
      guestPhone: activeRoom.guestPhone.trim(),
      createdAt: new Date().toISOString(),
      items: lines.map((l) => ({ ...l })),
      total,
      status: 'unpaid',
      billType: 'food',
      foodTotal: total,
    };

    setState((prev) => ({
      ...prev,
      bills: [newBill, ...prev.bills],
      nextBillSeq: prev.nextBillSeq + 1,
      drafts: {
        ...prev.drafts,
        [activeRoom.id]: [],
      },
    }));

    setHistoryRoomFilter(activeRoom.id);
    notify(`Saved ${billNumber} for Room ${activeRoom.name}.`);
  }, [activeRoom, state.drafts, state.nextBillSeq, notify]);

  // Save Room-only or Combined Food & Room Bill
  const handleSaveRoomBill = useCallback((draft: Omit<SavedBill, 'id' | 'billNumber' | 'createdAt' | 'status'>) => {
    const billNumber = `HA-${state.nextBillSeq}`;
    const newBill: SavedBill = {
      ...draft,
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      billNumber,
      createdAt: new Date().toISOString(),
      status: 'unpaid',
    };
    setState(prev => ({ ...prev, bills: [newBill, ...prev.bills], nextBillSeq: prev.nextBillSeq + 1 }));
    setHistoryRoomFilter('ALL');
    notify(`Saved ${billNumber}.`);
    setActiveTab('history');
  }, [state.nextBillSeq, notify]);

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
      setActiveTab('billing');
      notify(`Loaded ${bill.billNumber} into Room ${bill.roomNameSnapshot}.`);
    },
    [state.rooms, notify]
  );

  const handleDeleteBill = useCallback(
    (billId: string) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.filter((b) => b.id !== billId),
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
        menu: prev.menu.filter((m) => m.id !== itemId || m.isOriginal),
      }));
      notify('Removed custom menu item.');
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
        rooms: preview.payload.rooms,
        categoriesOrder: preview.payload.categoriesOrder,
        menu: preview.payload.menu,
        drafts: preview.payload.drafts,
        bills: preview.payload.bills,
        nextBillSeq: preview.payload.nextBillSeq,
        language: prev.language,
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
    { id: 'dashboard', label: 'Dashboard', icon: BedDouble },
    { id: 'rooms', label: t.navRooms, icon: BedDouble },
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
            onClick={() => setActiveTab('dashboard')}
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
                  onClick={() => setActiveTab(item.id)}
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
              onClick={() => setActiveTab('dashboard')}
              className="min-h-[38px] md:min-h-[40px] px-4 py-1.5 rounded-xl bg-[#173b32] text-white text-xs font-semibold hover:bg-[#112c25] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              Dashboard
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

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-32 md:pb-12 no-print">
        {activeTab === 'dashboard' && (
          <div className="space-y-5">
            <div><p className="text-xs font-semibold text-[#5b6962]">HOTEL ARIES PUSHKAR</p><h1 className="text-2xl sm:text-3xl font-bold mt-1">Billing Dashboard</h1><p className="text-sm text-[#5b6962] mt-1">Select the type of bill you want to create.</p></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button onClick={() => setActiveTab('billing')} className="min-h-40 rounded-2xl bg-[#173b32] text-white p-6 text-left shadow-sm"><UtensilsCrossed className="w-8 h-8 mb-5"/><span className="block text-xl font-bold">FOOD BILL</span><span className="block text-sm opacity-80 mt-1">Create food-only bill</span></button>
              <button onClick={() => { setRoomBillMode('room'); setActiveTab('roomBill'); }} className="min-h-40 rounded-2xl bg-white border border-[#dfe5e0] p-6 text-left"><BedDouble className="w-8 h-8 mb-5 text-[#173b32]"/><span className="block text-xl font-bold">ROOM BILL</span><span className="block text-sm text-[#5b6962] mt-1">Room rent and advance</span></button>
              <button onClick={() => { setRoomBillMode('combined'); setActiveTab('roomBill'); }} className="min-h-40 rounded-2xl bg-white border border-[#dfe5e0] p-6 text-left"><ReceiptText className="w-8 h-8 mb-5 text-[#173b32]"/><span className="block text-xl font-bold">FOOD & ROOM BILL</span><span className="block text-sm text-[#5b6962] mt-1">Combine room rent and food</span></button>
            </div>
            <div className="flex flex-wrap gap-2"><button onClick={() => setActiveTab('rooms')} className="px-4 py-3 rounded-xl border bg-white text-sm font-semibold">Manage Rooms</button><button onClick={() => setActiveTab('history')} className="px-4 py-3 rounded-xl border bg-white text-sm font-semibold">Bill History</button><button onClick={() => setActiveTab('menu')} className="px-4 py-3 rounded-xl border bg-white text-sm font-semibold">Menu & Settings</button></div>
          </div>
        )}
        {activeTab === 'roomBill' && (
          <RoomBillView
            mode={roomBillMode}
            menu={state.menu}
            onBack={() => setActiveTab('dashboard')}
            onSave={handleSaveRoomBill}
            onPrint={handlePrintBill}
            onNotify={notify}
          />
        )}

        {activeTab === 'rooms' && (
          <RoomsView
            rooms={state.rooms}
            drafts={state.drafts}
            bills={state.bills}
            activeRoomId={activeRoom?.id || ''}
            t={t}
            onSelectRoomForBilling={(roomId) => {
              setActiveRoomId(roomId);
              setActiveTab('billing');
            }}
            onSelectRoomForHistory={(roomId) => {
              setHistoryRoomFilter(roomId);
              setActiveTab('history');
            }}
            onAddRoom={handleAddRoom}
            onRenameRoom={handleRenameRoom}
          />
        )}

        {activeTab === 'billing' && activeRoom && (
          <BillingView
            rooms={state.rooms}
            activeRoom={activeRoom}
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
            onPrintBill={handlePrintBill}
            onNotify={notify}
          />
        )}

        {activeTab === 'menu' && (
          <MenuAndDataView
            state={state}
            t={t}
            onUpdateMenuItem={handleUpdateMenuItem}
            onResetSingleMenuItem={handleResetSingleMenuItem}
            onDeleteCustomMenuItem={handleDeleteCustomMenuItem}
            onAddMenuItem={handleAddMenuItem}
            onResetAllMenuToOriginal={handleResetAllMenuToOriginal}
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
                onClick={() => setActiveTab(item.id)}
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
      <ReceiptPrintView bill={printTarget} />
    </div>
  );
}
