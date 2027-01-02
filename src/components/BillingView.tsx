import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share } from '@capacitor/share';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import {
  MessageCircle,
  ContactRound,
  Minus,
  Plus,
  Pencil,
  Printer,
  Save,
  Search,
  ShoppingBag,
  BedDouble,
  Trash2,
  X,
} from 'lucide-react';
import { Translations } from '../data/translations';
import { CartLine, HotelAccount, MenuItem, Room } from '../types/billing';
import {
  openWhatsAppBusiness,
  formatWhatsAppBillText,
  formatRupees,
  PrintableBillData,
} from '../utils/billFormat';
import { ConfirmDialog } from './ConfirmDialog';
import { PdfPreview } from './PdfPreview';

interface ContactPickerResult { name: string; phone: string; }
interface ContactPickerPlugin { pickContact(): Promise<ContactPickerResult>; }
const ContactPicker = registerPlugin<ContactPickerPlugin>('ContactPicker');

interface BillingViewProps {
  rooms: Room[];
  activeRoom: Room;
  billNumber: string;
  categoriesOrder: string[];
  menu: MenuItem[];
  cart: CartLine[];
  t: Translations;
  onChangeActiveRoom: (roomId: string) => void;
  onUpdateRoomGuest: (roomId: string, guestName: string, guestPhone: string) => void;
  onAddItemToCart: (item: MenuItem) => void;
  onUpdateCartQty: (itemId: string, qty: number, relative?: boolean) => void;
  onRemoveCartItem: (itemId: string) => void;
  onClearCart: () => void;
  onSaveBill: (guestName?: string, guestPhone?: string) => void;
  onPrintBill: (bill: PrintableBillData) => void;
  onNotify: (message: string) => void;
  hotelAccounts: HotelAccount[];
  activeHotelId: string;
  onSwitchHotel: (hotelId: string) => void;
  onAddHotel: (name: string) => { ok: boolean; error?: string };
  onRenameHotel: (hotelId: string, name: string) => { ok: boolean; error?: string };
  onDeleteHotel: (hotelId: string) => void;
  hotelName: string;
}

export const BillingView: React.FC<BillingViewProps> = ({
  rooms,
  activeRoom,
  billNumber,
  categoriesOrder,
  menu,
  cart,
  t,
  onChangeActiveRoom,
  onUpdateRoomGuest,
  onAddItemToCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onClearCart,
  onSaveBill,
  onNotify,
  hotelAccounts,
  activeHotelId,
  onSwitchHotel,
  onAddHotel,
  onRenameHotel,
  onDeleteHotel,
  hotelName,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(categoriesOrder[0] || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [showAddHotel, setShowAddHotel] = useState(false);
  const [newHotelName, setNewHotelName] = useState('');
  const [hotelError, setHotelError] = useState('');
  const [showPdfFormatOptions, setShowPdfFormatOptions] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<'a4' | 'thermal' | null>(null);
  // Keep text entry local while typing; commit once the field loses focus.
  // This avoids parent/Firebase updates on every keystroke dropping characters.
  const [guestNameDraft, setGuestNameDraft] = useState(activeRoom.guestName || '');
  const [guestPhoneDraft, setGuestPhoneDraft] = useState(activeRoom.guestPhone || '');

  // Ignore an accidental second tap that lands on the newly-rendered minus
  // control immediately after the Add button changes into quantity controls.
  const recentlyAddedAt = useRef<Map<string, number>>(new Map());
  const handleAddMenuItem = (item: MenuItem) => {
    recentlyAddedAt.current.set(item.id, Date.now());
    onAddItemToCart(item);
  };
  const handleDecreaseMenuItem = (itemId: string) => {
    const addedAt = recentlyAddedAt.current.get(itemId) || 0;
    if (Date.now() - addedAt < 650) return;
    onUpdateCartQty(itemId, -1, true);
  };

  useEffect(() => {
    setGuestNameDraft(activeRoom.guestName || '');
    setGuestPhoneDraft(activeRoom.guestPhone || '');
  }, [activeRoom.id, activeRoom.guestName, activeRoom.guestPhone]);

  const qtyByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) {
      map.set(line.itemId, line.qty);
    }
    return map;
  }, [cart]);

  const totalItems = useMemo(() => cart.reduce((s, l) => s + l.qty, 0), [cart]);
  const totalAmount = useMemo(() => cart.reduce((s, l) => s + l.price * l.qty, 0), [cart]);

  const activeCategory = categoriesOrder.includes(selectedCategory)
    ? selectedCategory
    : selectedCategory === 'ALL'
      ? 'ALL'
      : categoriesOrder[0] || 'ALL';

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return menu.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      );
    }
    if (activeCategory === 'ALL') {
      return menu;
    }
    return menu.filter((item) => item.category === activeCategory);
  }, [menu, searchQuery, activeCategory]);

  const liveBillData: PrintableBillData = useMemo(
    () => ({
      billNumber,
      roomName: activeRoom.name,
      hotelName,
      guestName: guestNameDraft.trim(),
      guestPhone: guestPhoneDraft.trim(),
      createdAt: new Date().toISOString(),
      items: cart,
      total: totalAmount,
    }),
    [billNumber, activeRoom.name, guestNameDraft, guestPhoneDraft, cart, totalAmount, hotelName]
  );

  const handlePickGuestContact = async () => {
    if (!Capacitor.isNativePlatform()) {
      onNotify('Phone contacts picker is available in the Android app.');
      return;
    }
    try {
      const selected = await ContactPicker.pickContact();
      const name = (selected.name || '').trim();
      const phone = (selected.phone || '').replace(/[^+0-9]/g, '');
      if (!name && !phone) {
        onNotify('Selected contact has no name or mobile number.');
        return;
      }
      setGuestNameDraft(name);
      setGuestPhoneDraft(phone);
      onUpdateRoomGuest(activeRoom.id, name, phone);
      onNotify('Guest name and mobile number added from contacts.');
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (!/cancel|canceled|cancelled/i.test(message)) {
        onNotify('Contacts could not be opened. Please allow contact access and try again.');
      }
    }
  };

  const handleAddRoomRent = () => {
    const raw = window.prompt('Enter Room Rent amount (₹):');
    if (raw === null) return;
    const amount = Number(raw.replace(/[,₹ ]/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify('Please enter a valid room rent amount.');
      return;
    }
    onAddItemToCart({
      id: 'room-rent-' + Date.now(),
      category: 'Room Rent',
      name: 'Room Rent',
      price: Math.round(amount * 100) / 100,
      isOriginal: false,
    });
    onNotify('Room Rent added to the current bill.');
  };

  const handleShareBillPdf = async (format: 'a4' | 'thermal') => {
    if (cart.length === 0) return;
    try {
      const { jsPDF } = await import('jspdf');
      const isThermal = format === 'thermal';
      const width = isThermal ? 80 : 210;
      const margin = isThermal ? 5 : 14;
      const lineHeight = isThermal ? 5 : 7;
      const itemNameWidth = isThermal ? 42 : 115;
      const estimatedHeight = isThermal ? Math.max(165, 125 + cart.length * 13) : 297;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: isThermal ? [80, estimatedHeight] : 'a4' });
      let y = isThermal ? 9 : 18;
      const right = width - margin;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isThermal ? 12 : 17);
      doc.text(hotelName || 'Food Bill', width / 2, y, { align: 'center', maxWidth: width - margin * 2 });
      y += isThermal ? 7 : 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isThermal ? 8 : 10);
      doc.text('FOOD & ROOM SERVICE BILL', width / 2, y, { align: 'center' });
      y += lineHeight + 1;
      doc.setFont('helvetica', 'bold');
      doc.text('Bill No: ' + billNumber, margin, y);
      y += lineHeight;
      doc.setFont('helvetica', 'normal');
      doc.text('Room: ' + activeRoom.name, margin, y);
      y += lineHeight;
      if (guestNameDraft.trim()) { doc.text('Guest: ' + guestNameDraft.trim(), margin, y, { maxWidth: width - margin * 2 }); y += lineHeight; }
      if (guestPhoneDraft.trim()) { doc.text('Mobile: ' + guestPhoneDraft.trim(), margin, y); y += lineHeight; }
      doc.text('Date: ' + new Date().toLocaleString('en-IN'), margin, y, { maxWidth: width - margin * 2 });
      y += lineHeight + 2;
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, y, right, y);
      y += lineHeight;
      doc.setFont('helvetica', 'bold');
      doc.text('ITEM', margin, y);
      doc.text('QTY', isThermal ? width - 25 : width - 48, y, { align: 'right' });
      doc.text('AMOUNT', right, y, { align: 'right' });
      y += 3;
      doc.line(margin, y, right, y);
      y += lineHeight;
      doc.setFont('helvetica', 'normal');
      for (const item of cart) {
        const names = doc.splitTextToSize(item.name, itemNameWidth);
        doc.text(names, margin, y);
        doc.text(String(item.qty), isThermal ? width - 25 : width - 48, y, { align: 'right' });
        doc.text('Rs ' + formatRupees(item.price * item.qty), right, y, { align: 'right' });
        y += Math.max(lineHeight, names.length * (isThermal ? 4 : 5)) + 2;
      }
      y += 2;
      doc.line(margin, y, right, y);
      y += lineHeight + 2;
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, y, right, y);
      y += lineHeight + 2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isThermal ? 10 : 14);
      doc.text('Total Amount: Rs ' + formatRupees(totalAmount), width / 2, y, { align: 'center' });
      y += lineHeight + 2;
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, y, right, y);
      y += lineHeight + 2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isThermal ? 9 : 11);
      doc.text('UNPAID', width / 2, y, { align: 'center' });
      y += lineHeight + 2;
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, y, right, y);
      y += lineHeight + 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isThermal ? 9 : 11);
      doc.text('Have a great stay!', width / 2, y, { align: 'center' });
      const fileName = 'Food-Bill-Room-' + activeRoom.name.replace(/[^a-z0-9-_]/gi, '-') + (isThermal ? '-thermal' : '-A4') + '.pdf';
      const pdfData = doc.output('datauristring').split(',')[1];
      const savedFile = await Filesystem.writeFile({ path: fileName, data: pdfData, directory: Directory.Cache, recursive: true });
      await Share.share({
        title: 'Food Bill',
        text: hotelName + ' · Room ' + activeRoom.name + ' · Total ₹' + formatRupees(totalAmount),
        files: [savedFile.uri],
        dialogTitle: isThermal ? 'Share Thermal Receipt PDF' : 'Share A4 PDF',
      });
      onNotify('PDF ready to share.');
    } catch (error) {
      console.error('PDF sharing failed', error);
      onNotify('PDF could not be shared. Please try again.');
    } finally {
      setShowPdfFormatOptions(false);
    }
  };

  const renderCartBody = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#edf0ed]">
        <div>
          <h2 className="text-base font-bold text-[#14221d]">
            {t.currentBill} · {t.roomLabel} {activeRoom.name}
          </h2>
          <p className="text-xs text-[#5b6962]">
            Bill No: <span className="font-semibold text-[#173b32]">{billNumber}</span> · {activeRoom.guestName ? activeRoom.guestName : 'Hotel Aries Pushkar'} ·{' '}
            <span className="tabular-nums">
              {totalItems} {t.itemsCount}
            </span>
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-[#a32d20] hover:bg-[#fff0ee] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clearBill}
          </button>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto py-2 divide-y divide-[#edf0ed] max-h-[46vh] lg:max-h-[48vh]">
        {cart.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#5b6962] px-4">{t.emptyCartHint}</p>
        ) : (
          cart.map((line) => (
            <div key={line.itemId} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#14221d] truncate">{line.name}</p>
                <p className="text-xs text-[#5b6962] font-mono tabular-nums">
                  ₹{formatRupees(line.price)} × {line.qty}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdateCartQty(line.itemId, -1, true)}
                  aria-label={`Decrease quantity of ${line.name}`}
                  className="min-h-[38px] min-w-[38px] rounded-lg border border-[#dfe5e0] bg-[#f5f6f2] text-[#14221d] flex items-center justify-center hover:bg-[#edf3ef] active:scale-95 transition-transform"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min={1}
                  aria-label={`Quantity of ${line.name}`}
                  value={line.qty}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!Number.isNaN(val) && val >= 1) {
                      onUpdateCartQty(line.itemId, val);
                    }
                  }}
                  className="w-11 min-h-[38px] text-center font-mono text-sm font-semibold tabular-nums rounded-lg border border-[#dfe5e0] bg-white focus:outline-none focus:border-[#173b32]"
                />
                <button
                  type="button"
                  onClick={() => onUpdateCartQty(line.itemId, 1, true)}
                  aria-label={`Increase quantity of ${line.name}`}
                  className="min-h-[38px] min-w-[38px] rounded-lg border border-[#dfe5e0] bg-[#f5f6f2] text-[#14221d] flex items-center justify-center hover:bg-[#edf3ef] active:scale-95 transition-transform"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="w-16 text-right font-mono text-sm font-semibold text-[#14221d] tabular-nums shrink-0">
                ₹{formatRupees(line.price * line.qty)}
              </div>
              <button
                type="button"
                onClick={() => onRemoveCartItem(line.itemId)}
                aria-label={`Remove ${line.name}`}
                className="min-h-[38px] min-w-[34px] rounded-lg text-[#7d8a83] hover:text-[#a32d20] hover:bg-[#fff0ee] flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Total & Actions */}
      <div className="pt-3 border-t border-[#dfe5e0] space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-[#5b6962]">{t.total}</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-[#173b32]">
            ₹{formatRupees(totalAmount)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              onSaveBill(guestNameDraft.trim(), guestPhoneDraft.trim());
              setMobileSheetOpen(false);
            }}
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#173b32] text-white text-sm font-semibold hover:bg-[#112c25] disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {t.saveBill}
          </button>

          {cart.length > 0 ? (
            <button
              type="button"
              onClick={async () => {
                try {
                  await openWhatsAppBusiness(liveBillData);
                } catch (error) {
                  onNotify(error instanceof Error ? error.message : 'WhatsApp Business chat open nahi ho payi. Guest mobile number check karein.');
                }
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1f6e43] text-white text-sm font-semibold hover:bg-[#185936] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Business
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1f6e43] text-white text-sm font-semibold opacity-45 pointer-events-none inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Business
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => setShowPdfFormatOptions(true)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-xs font-medium text-[#14221d] hover:bg-[#edf3ef] disabled:opacity-45 disabled:pointer-events-none inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-[#5b6962]" />
            {t.printReceipt}
          </button>

          <button
            type="button"
            onClick={handleAddRoomRent}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-xs font-semibold text-[#173b32] hover:bg-[#edf3ef] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <BedDouble className="w-4 h-4 text-[#5b6962]" />
            Add Room Rent
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start">
      {/* Left Column: Room Selector + Searchable 17-Category Food Menu */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        {/* Room & Guest Context Panel */}
        <section className="rounded-2xl bg-white border border-[#dfe5e0] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
            <div className="flex-1">
              <label htmlFor="billing-hotel-account" className="block text-xs font-medium text-[#5b6962] mb-1">Hotel Account</label>
              <select id="billing-hotel-account" value={activeHotelId} onChange={(e) => onSwitchHotel(e.target.value)} className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm font-semibold text-[#14221d]">
                {hotelAccounts.map((hotel) => <option key={hotel.id} value={hotel.id}>{hotel.name}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setShowAddHotel(!showAddHotel); setHotelError(''); }} className="min-h-[44px] px-4 rounded-xl border border-[#173b32] text-[#173b32] text-sm font-semibold">+ Add Hotel</button>
              <button type="button" onClick={() => { const nextName = window.prompt('Edit hotel name:', hotelName); if (nextName === null) return; const result = onRenameHotel(activeHotelId, nextName); if (!result.ok) onNotify(result.error || 'Could not update hotel name.'); }} className="min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-[#173b32] text-sm font-semibold inline-flex items-center gap-1.5"><Pencil className="w-4 h-4" /> Edit</button>
              <button type="button" onClick={() => { if (window.confirm('Delete ' + hotelName + '? This also deletes its locally stored billing data. This cannot be undone.')) onDeleteHotel(activeHotelId); }} className="min-h-[44px] px-3 rounded-xl border border-[#f2cbc5] bg-[#fff5f4] text-[#a32d20] text-sm font-semibold inline-flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Delete</button>
            </div>
          </div>
          {showAddHotel && (
            <form onSubmit={(e) => { e.preventDefault(); const result = onAddHotel(newHotelName); if (result.ok) { setNewHotelName(''); setShowAddHotel(false); setHotelError(''); } else setHotelError(result.error || 'Could not add hotel.'); }} className="mb-4 p-3 rounded-xl bg-[#f5f6f2] space-y-2">
              <label htmlFor="new-hotel-account" className="block text-xs font-medium text-[#5b6962]">New Hotel Name</label>
              <div className="flex gap-2"><input id="new-hotel-account" value={newHotelName} onChange={(e) => setNewHotelName(e.target.value)} placeholder="Enter hotel name" className="min-w-0 flex-1 min-h-[42px] px-3 rounded-lg border border-[#dfe5e0] bg-white text-sm" /><button type="submit" className="px-4 rounded-lg bg-[#173b32] text-white text-sm font-semibold">Save</button></div>
              {hotelError && <p className="text-xs text-[#a32d20]">{hotelError}</p>}
            </form>
          )}
          <p className="text-xs text-[#5b6962] mb-3">Billing for: <strong>{hotelName}</strong></p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="billing-room-select" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.roomLabel}
              </label>
              <select
                id="billing-room-select"
                value={activeRoom.id}
                onChange={(e) => onChangeActiveRoom(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm font-semibold text-[#14221d] focus:outline-none focus:border-[#173b32] focus:bg-white"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {t.roomLabel} {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="billing-guest-name" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.guestName}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="billing-guest-name"
                  type="text"
                  value={guestNameDraft}
                  autoComplete="name"
                  onChange={(e) => setGuestNameDraft(e.target.value)}
                  onBlur={() => {
                    if (guestNameDraft !== (activeRoom.guestName || '')) {
                      onUpdateRoomGuest(activeRoom.id, guestNameDraft, guestPhoneDraft);
                    }
                  }}
                  placeholder={t.guestNamePlaceholder}
                  className="min-w-0 flex-1 w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-white text-sm text-[#14221d] focus:outline-none focus:border-[#173b32]"
                />
                <button
                  type="button"
                  onClick={handlePickGuestContact}
                  aria-label="Choose guest from phone contacts"
                  title="Select guest from phone contacts"
                  className="min-h-[44px] min-w-[46px] rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-[#173b32] flex items-center justify-center hover:bg-[#edf3ef] active:scale-95 transition-transform"
                >
                  <ContactRound className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="billing-guest-phone" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.guestPhone}
              </label>
              <input
                id="billing-guest-phone"
                type="tel"
                value={guestPhoneDraft}
                inputMode="tel"
                autoComplete="tel"
                onChange={(e) => setGuestPhoneDraft(e.target.value)}
                onBlur={() => {
                  if (guestPhoneDraft !== (activeRoom.guestPhone || '')) {
                    onUpdateRoomGuest(activeRoom.id, guestNameDraft, guestPhoneDraft);
                  }
                }}
                placeholder={t.guestPhonePlaceholder}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-white text-sm text-[#14221d] font-mono focus:outline-none focus:border-[#173b32]"
              />
            </div>
          </div>
        </section>

        {/* Search & Category Filter Controls */}
        <section className="rounded-2xl bg-white border border-[#dfe5e0] p-4 sm:p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5b6962] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchFoodPlaceholder}
              className="w-full min-h-[46px] pl-10 pr-10 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm text-[#14221d] placeholder:text-[#7d8a83] focus:outline-none focus:bg-white focus:border-[#173b32] focus:ring-2 focus:ring-[#173b32]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="min-h-[40px] min-w-[40px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#5b6962] hover:text-[#14221d]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Interactive 17-Category Horizontal Filter Bar */}
          {!searchQuery && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
              role="tablist"
              aria-label="Food categories"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'ALL'}
                onClick={() => setSelectedCategory('ALL')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory === 'ALL'
                    ? 'bg-[#173b32] text-white'
                    : 'bg-[#f5f6f2] text-[#14221d] hover:bg-[#edf3ef]'
                }`}
              >
                {t.allCategories} ({menu.length})
              </button>
              {categoriesOrder.map((cat) => {
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#173b32] text-white'
                        : 'bg-[#f5f6f2] text-[#14221d] hover:bg-[#edf3ef]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Food Items List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {visibleItems.length === 0 ? (
              <p className="col-span-full py-10 text-center text-sm text-[#5b6962]">
                No menu items match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              visibleItems.map((item) => {
                const qty = qtyByItemId.get(item.id) || 0;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                      qty > 0
                        ? 'border-[#173b32]/45 bg-[#edf3ef]/55'
                        : 'border-[#e6ece7] bg-white hover:border-[#c6d2c9]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#14221d] leading-snug">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5b6962] flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[#173b32] tabular-nums">
                          ₹{formatRupees(item.price)}
                        </span>
                        {(searchQuery || activeCategory === 'ALL') && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.category}</span>
                          </>
                        )}
                      </p>
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => handleAddMenuItem(item)}
                        className="min-h-[44px] px-4 rounded-xl bg-[#173b32] text-white text-xs font-semibold hover:bg-[#112c25] active:scale-95 transition-all inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.add}
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDecreaseMenuItem(item.id)}
                          aria-label={`Remove one ${item.name}`}
                          className="min-h-[44px] min-w-[40px] rounded-xl bg-white border border-[#173b32]/25 text-[#173b32] flex items-center justify-center hover:bg-[#edf3ef] active:scale-95 transition-transform"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm font-bold text-[#173b32] tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateCartQty(item.id, 1, true)}
                          aria-label={`Add one more ${item.name}`}
                          className="min-h-[44px] min-w-[40px] rounded-xl bg-[#173b32] text-white flex items-center justify-center hover:bg-[#112c25] active:scale-95 transition-transform"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Right Column (Desktop/Tablet >= 1024px): Sticky Live Bill Panel */}
      <aside className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20 rounded-2xl bg-white border border-[#dfe5e0] p-5">
        {renderCartBody()}
      </aside>

      {/* Mobile Compact Cart Action Bar above Bottom Nav */}
      {cart.length > 0 && !mobileSheetOpen && (
        <div className="lg:hidden fixed bottom-[68px] left-0 right-0 z-30 px-4 pb-2 pointer-events-none no-print">
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="pointer-events-auto w-full min-h-[50px] px-4 py-2.5 rounded-2xl bg-[#173b32] text-white shadow-lg flex items-center justify-between gap-3 active:scale-[0.98] transition-transform"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <ShoppingBag className="w-4 h-4 text-[#d7ad62]" />
              <span>
                {t.roomLabel} {activeRoom.name} ·{' '}
                <span className="tabular-nums">
                  {totalItems} {t.itemsCount}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-2 font-mono text-sm font-bold tabular-nums">
              ₹{formatRupees(totalAmount)}
              <span className="text-xs font-sans font-medium text-[#d7ad62]">{t.viewCart}</span>
            </span>
          </button>
        </div>
      )}

      {/* Mobile Current Bill Bottom Sheet */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-[2px] no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-t-3xl border-t border-[#dfe5e0] px-5 pt-3 pb-6 max-h-[88vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <div className="w-10" />
              <div className="w-10 h-1.5 rounded-full bg-[#cfd8d2]" />
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close bill sheet"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5b6962] hover:bg-[#edf3ef]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderCartBody()}
          </div>
        </div>
      )}

      {showPdfFormatOptions && (
        <div className="fixed inset-0 z-[80] bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Choose PDF format">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div><h3 className="text-lg font-bold text-[#14221d]">Share Bill PDF</h3><p className="text-xs text-[#5b6962]">Room {activeRoom.name}</p></div>
              <button type="button" onClick={() => setShowPdfFormatOptions(false)} className="min-h-[40px] min-w-[40px] rounded-full border text-xl" aria-label="Close">×</button>
            </div>
            <button type="button" onClick={() => { setShowPdfFormatOptions(false); setPreviewFormat('a4'); }} className="w-full min-h-[60px] rounded-xl border border-[#dfe5e0] px-4 text-left flex items-center gap-3 hover:bg-[#f5f6f2]">
              <Printer className="w-6 h-6 text-[#173b32]" /><span><strong className="block text-sm">A4 Size</strong><span className="text-xs text-[#5b6962]">Full-page bill PDF</span></span>
            </button>
            <button type="button" onClick={() => { setShowPdfFormatOptions(false); setPreviewFormat('thermal'); }} className="w-full min-h-[60px] rounded-xl border border-[#dfe5e0] px-4 text-left flex items-center gap-3 hover:bg-[#f5f6f2]">
              <Printer className="w-6 h-6 text-[#173b32]" /><span><strong className="block text-sm">Thermal Receipt</strong><span className="text-xs text-[#5b6962]">80 mm billing-machine receipt PDF</span></span>
            </button>
          </div>
        </div>
      )}

      {previewFormat && (
        <PdfPreview
          bill={liveBillData}
          format={previewFormat}
          onBack={() => setPreviewFormat(null)}
          onShare={() => handleShareBillPdf(previewFormat)}
        />
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title={`${t.clearBill} · ${t.roomLabel} ${activeRoom.name}`}
        description="Remove all items currently in this room's active order?"
        confirmLabel={t.clearBill}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          onClearCart();
          setConfirmClearOpen(false);
          setMobileSheetOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
