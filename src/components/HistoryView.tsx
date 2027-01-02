import React, { useMemo, useState } from 'react';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FolderOpen,
  MessageCircle,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react';
import { Translations } from '../data/translations';
import { CartLine, Room, SavedBill } from '../types/billing';
import {
  openWhatsAppBusiness,
  copyTextToClipboard,
  formatDateTime,
  formatRupees,
  formatWhatsAppBillText,
  PrintableBillData,
} from '../utils/billFormat';
import { ConfirmDialog } from './ConfirmDialog';
import { PdfPreview } from './PdfPreview';

interface HistoryViewProps {
  rooms: Room[];
  bills: SavedBill[];
  selectedRoomFilter: string;
  t: Translations;
  onChangeRoomFilter: (roomIdOrAll: string) => void;
  onToggleBillStatus: (billId: string) => void;
  onReopenBill: (bill: SavedBill) => void;
  onDeleteBill: (billId: string) => void;
  onUpdateBill: (billId: string, items: CartLine[]) => void;
  onUpdateBillAmounts: (billId: string, amounts: { discount: number; advancePaid: number }) => void;
  onPrintBill: (bill: PrintableBillData) => void;
  hotelName: string;
  onNotify: (message: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  rooms,
  bills,
  selectedRoomFilter,
  t,
  onChangeRoomFilter,
  onToggleBillStatus,
  onReopenBill,
  onDeleteBill,
  onUpdateBill,
  onUpdateBillAmounts,
  onPrintBill,
  hotelName,
  onNotify,
}) => {
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [deletingBill, setDeletingBill] = useState<SavedBill | null>(null);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [editingItems, setEditingItems] = useState<CartLine[]>([]);
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [shareBill, setShareBill] = useState<SavedBill | null>(null);
  const [previewFormat, setPreviewFormat] = useState<'a4' | 'thermal' | null>(null);
  const [recentOrderBill, setRecentOrderBill] = useState<SavedBill | null>(null);

  const roomNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rooms) {
      map.set(r.id, r.name);
    }
    return map;
  }, [rooms]);

  const billCountsByRoom = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bills) {
      counts.set(b.roomId, (counts.get(b.roomId) || 0) + 1);
    }
    return counts;
  }, [bills]);

  const filteredBills = useMemo(() => {
    if (selectedRoomFilter === 'ALL') return bills;
    return bills.filter((b) => b.roomId === selectedRoomFilter);
  }, [bills, selectedRoomFilter]);

  const summary = useMemo(() => {
    let unpaidTotal = 0;
    let paidTotal = 0;
    for (const b of filteredBills) {
      if (b.status === 'paid') paidTotal += b.total;
      else unpaidTotal += b.total;
    }
    return {
      count: filteredBills.length,
      unpaidTotal,
      paidTotal,
      grandTotal: unpaidTotal + paidTotal,
    };
  }, [filteredBills]);

  const toPrintable = (b: SavedBill): PrintableBillData => ({
    billNumber: b.billNumber,
    roomName: roomNameMap.get(b.roomId) || b.roomNameSnapshot,
    guestName: b.guestName,
    guestPhone: b.guestPhone,
    createdAt: b.createdAt,
    items: b.items,
    total: b.total,
    discount: b.discount || 0,
    advancePaid: b.advancePaid || 0,
    status: b.status,
    hotelName: b.hotelName || hotelName,
  });

  const handleCopy = async (b: SavedBill) => {
    const ok = await copyTextToClipboard(formatWhatsAppBillText(toPrintable(b)));
    onNotify(ok ? `Copied ${b.billNumber} for WhatsApp.` : 'Unable to copy bill text.');
  };

  const handleSharePdf = async (b: SavedBill, format: 'a4' | 'thermal') => {
    try {
      const { jsPDF } = await import('jspdf');
      const data = toPrintable(b);
      const isThermal = format === 'thermal';
      const width = isThermal ? 80 : 210;
      const margin = isThermal ? 5 : 14;
      const lineHeight = isThermal ? 5 : 7;
      const itemNameWidth = isThermal ? 42 : 115;
      const estimatedHeight = isThermal ? Math.max(165, 125 + data.items.length * 13) : 297;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: isThermal ? [80, estimatedHeight] : 'a4' });
      let y = isThermal ? 9 : 18;
      const right = width - margin;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isThermal ? 12 : 17);
      doc.text(data.hotelName || 'Food Bill', width / 2, y, { align: 'center', maxWidth: width - margin * 2 });
      y += isThermal ? 7 : 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isThermal ? 8 : 10);
      doc.text('FOOD BILL', width / 2, y, { align: 'center' });
      y += lineHeight + 1;
      doc.text('Bill: ' + data.billNumber, margin, y);
      y += lineHeight;
      doc.text('Room: ' + data.roomName, margin, y);
      y += lineHeight;
      if (data.guestName) { doc.text('Guest: ' + data.guestName, margin, y, { maxWidth: width - margin * 2 }); y += lineHeight; }
      if (data.guestPhone) { doc.text('Mobile: ' + data.guestPhone, margin, y); y += lineHeight; }
      doc.text('Date: ' + formatDateTime(data.createdAt), margin, y, { maxWidth: width - margin * 2 });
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
      for (const item of data.items) {
        const names = doc.splitTextToSize(item.name, itemNameWidth);
        doc.text(names, margin, y);
        const itemY = y;
        doc.text(String(item.qty), isThermal ? width - 25 : width - 48, itemY, { align: 'right' });
        doc.text('Rs ' + formatRupees(item.price * item.qty), right, itemY, { align: 'right' });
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
      doc.setFontSize(isThermal ? 8 : 11);
      if (data.discount) { doc.text('Discount: -Rs ' + formatRupees(data.discount), margin, y); y += lineHeight; }
      if (data.advancePaid) { doc.text('Advance Paid: -Rs ' + formatRupees(data.advancePaid), margin, y); y += lineHeight; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isThermal ? 10 : 14);
      doc.text('Total Due: Rs ' + formatRupees(Math.max(0, data.total - (data.discount || 0) - (data.advancePaid || 0))), width / 2, y, { align: 'center' });
      y += lineHeight + 2;
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, y, right, y);
      y += lineHeight + 2;
      doc.setFontSize(isThermal ? 9 : 11);
      doc.text(data.status === 'paid' ? 'PAID' : 'UNPAID', width / 2, y, { align: 'center' });
      y += lineHeight + 2;
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, y, right, y);
      y += lineHeight + 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isThermal ? 9 : 11);
      doc.text('Have a great stay!', width / 2, y, { align: 'center' });
      const safeBillNumber = String(data.billNumber || 'bill').replace(/[^a-z0-9-_]/gi, '-');
      const fileName = safeBillNumber + (isThermal ? '-thermal' : '-A4') + '.pdf';
      const base64 = doc.output('datauristring').split(',')[1];
      const saved = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache, recursive: true });
      await Share.share({
        title: 'Food Bill - ' + data.billNumber,
        text: (data.hotelName || 'Food Bill') + ' · Room ' + data.roomName + ' · Total ₹' + formatRupees(data.total),
        files: [saved.uri],
        dialogTitle: isThermal ? 'Share Billing Machine PDF' : 'Share A4 PDF',
      });
      onNotify('PDF share opened.');
    } catch (error) {
      console.error('History PDF share failed', error);
      onNotify('PDF share could not be opened. Please try again.');
    } finally {
      setShareBill(null);
      setPreviewFormat(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14221d]">
          {t.historyHeading}
        </h1>
        <p className="mt-1 text-sm text-[#5b6962] max-w-2xl">{t.historySubheading}</p>
      </div>

      {/* Per-Room Interactive Filter Strip */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Filter bills by room"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedRoomFilter === 'ALL'}
          onClick={() => onChangeRoomFilter('ALL')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            selectedRoomFilter === 'ALL'
              ? 'bg-[#173b32] text-white'
              : 'bg-white border border-[#dfe5e0] text-[#14221d] hover:bg-[#edf3ef]'
          }`}
        >
          {t.allRooms} ({bills.length})
        </button>

        {rooms.map((room) => {
          const count = billCountsByRoom.get(room.id) || 0;
          const isSelected = selectedRoomFilter === room.id;
          return (
            <button
              key={room.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onChangeRoomFilter(room.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[#173b32] text-white'
                  : 'bg-white border border-[#dfe5e0] text-[#14221d] hover:bg-[#edf3ef]'
              }`}
            >
              {t.roomLabel} {room.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Selected Room Financial Summary */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 bg-white border border-[#dfe5e0] rounded-2xl p-4 sm:p-5">
        <div>
          <p className="text-xs text-[#5b6962]">{t.unpaidBills}</p>
          <p className="mt-1 text-lg sm:text-2xl font-bold font-mono tabular-nums text-[#b88b3b]">
            ₹{formatRupees(summary.unpaidTotal)}
          </p>
        </div>
        <div className="border-l border-[#dfe5e0] pl-3 sm:pl-5">
          <p className="text-xs text-[#5b6962]">{t.paid}</p>
          <p className="mt-1 text-lg sm:text-2xl font-bold font-mono tabular-nums text-[#1f6e43]">
            ₹{formatRupees(summary.paidTotal)}
          </p>
        </div>
        <div className="border-l border-[#dfe5e0] pl-3 sm:pl-5">
          <p className="text-xs text-[#5b6962]">
            {t.totalBilled} ({summary.count})
          </p>
          <p className="mt-1 text-lg sm:text-2xl font-bold font-mono tabular-nums text-[#14221d]">
            ₹{formatRupees(summary.grandTotal)}
          </p>
        </div>
      </div>

      {/* Bills List */}
      {filteredBills.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#dfe5e0] px-6 py-12 text-center">
          <p className="text-sm text-[#5b6962]">
            {selectedRoomFilter === 'ALL' ? t.noSavedBills : t.noRoomBills}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBills.map((bill) => {
            const resolvedRoomName = roomNameMap.get(bill.roomId) || bill.roomNameSnapshot;
            const isExpanded = expandedBillId === bill.id;
            const printable = toPrintable(bill);
            const itemTotalCount = bill.items.reduce((s, l) => s + l.qty, 0);

            return (
              <article
                key={bill.id}
                className="rounded-2xl bg-white border border-[#dfe5e0] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2 className="text-base font-bold text-[#14221d]">
                        {t.roomLabel} {resolvedRoomName}
                      </h2>
                      <span aria-hidden="true" className="text-[#a0ada6]">
                        ·
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#5b6962]">
                        {bill.billNumber}
                      </span>
                      <span aria-hidden="true" className="text-[#a0ada6]">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          bill.status === 'paid' ? 'text-[#1f6e43]' : 'text-[#b88b3b]'
                        }`}
                      >
                        {bill.status === 'paid' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {bill.status === 'paid' ? t.paid : t.unpaid}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-[#5b6962] flex flex-wrap items-center gap-x-2">
                      <span>{formatDateTime(bill.createdAt)}</span>
                      {bill.guestName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{bill.guestName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {itemTotalCount} {t.itemsCount}
                      </span>
                    </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span className="text-xl font-bold font-mono tabular-nums text-[#173b32]">
                      ₹{formatRupees(Math.max(0, bill.total - (bill.discount || 0) - (bill.advancePaid || 0)))}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedBillId(isExpanded ? null : bill.id)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-xs font-medium text-[#14221d] hover:bg-[#edf3ef] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {isExpanded ? (
                        <>
                          Hide
                          <ChevronUp className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          Items
                          <ChevronDown className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Expandable Itemized Receipt Breakdown */}
                {isExpanded && (
                  <div className="pt-3 border-t border-[#edf0ed] space-y-2">
                    {editingBillId === bill.id ? (
                      <>
                        <p className="text-xs font-semibold text-[#5b6962]">Edit bill items — change item name, price or quantity.</p>
                        {editingItems.map((line, idx) => (
                          <div key={bill.id + '-edit-' + idx} className="grid grid-cols-12 gap-2 items-center">
                            <input aria-label="Item name" value={line.name} onChange={(e) => setEditingItems((prev) => prev.map((item, i) => i === idx ? { ...item, name: e.target.value } : item))} className="col-span-6 min-h-[40px] px-2 rounded-lg border border-[#dfe5e0] text-sm min-w-0" />
                            <input aria-label="Item price" type="text" inputMode="decimal" value={priceDrafts[line.itemId] ?? String(line.price)} onChange={(e) => { const raw = e.target.value; setPriceDrafts((prev) => ({ ...prev, [line.itemId]: raw })); if (raw === '' || /^\d+(\.\d*)?$/.test(raw)) { const price = raw === '' ? 0 : Number(raw); if (Number.isFinite(price)) setEditingItems((prev) => prev.map((item, i) => i === idx ? { ...item, price } : item)); } }} className="col-span-3 min-h-[40px] px-2 rounded-lg border border-[#dfe5e0] text-sm font-mono min-w-0" />
                            <input aria-label="Quantity" type="text" inputMode="numeric" pattern="[0-9]*" value={quantityDrafts[line.itemId] ?? String(line.qty)} onChange={(e) => { const raw = e.target.value; setQuantityDrafts((prev) => ({ ...prev, [line.itemId]: raw })); if (/^[1-9]\d*$/.test(raw)) { const qty = Number(raw); if (Number.isSafeInteger(qty)) setEditingItems((prev) => prev.map((item, i) => i === idx ? { ...item, qty } : item)); } }} className="col-span-3 min-h-[40px] px-2 rounded-lg border border-[#dfe5e0] text-sm font-mono min-w-0" />
                            <p className="col-span-12 text-right text-xs text-[#5b6962]">Line total: ₹{formatRupees(line.price * line.qty)}</p>
                          </div>
                        ))}
                        <div className="flex items-center justify-between border-t pt-2"><span className="text-sm font-semibold">Updated Total</span><span className="font-mono font-bold">₹{formatRupees(editingItems.reduce((sum, line) => sum + line.price * line.qty, 0))}</span></div>
                        <div className="flex gap-2"><button type="button" onClick={() => { const savedItems = editingItems.map((line) => {
                            const qtyRaw = (quantityDrafts[line.itemId] ?? String(line.qty)).trim();
                            const priceRaw = (priceDrafts[line.itemId] ?? String(line.price)).trim();
                            const qty = /^\d+$/.test(qtyRaw) ? Number(qtyRaw) : line.qty;
                            const price = /^\d+(\.\d*)?$/.test(priceRaw) ? Number(priceRaw) : line.price;
                            return { ...line, qty, price, name: line.name.trim() || 'Item' };
                          }).filter((line) => Number.isSafeInteger(line.qty) && line.qty > 0 && Number.isFinite(line.price) && line.price >= 0);
                          onUpdateBill(bill.id, savedItems); setQuantityDrafts({}); setPriceDrafts({}); setEditingBillId(null); onNotify('Bill ' + bill.billNumber + ' updated.'); }} disabled={editingItems.length === 0} className="min-h-[42px] px-4 rounded-lg bg-[#173b32] text-white text-sm font-semibold disabled:opacity-40">Save Changes</button><button type="button" onClick={() => setEditingBillId(null)} className="min-h-[42px] px-4 rounded-lg border text-sm">Cancel</button></div>
                      </>
                    ) : <>
                      {bill.items.map((line, idx) => (
                      <div key={`${bill.id}-${line.itemId}-${idx}`} className="flex items-center justify-between text-sm py-1">
                        <span className="text-[#14221d]">{line.name} <span className="text-xs font-mono text-[#5b6962] tabular-nums">×{line.qty}</span></span>
                        <span className="font-mono text-sm font-medium text-[#14221d] tabular-nums">₹{formatRupees(line.price * line.qty)}</span>
                      </div>
                    ))}
                      <div className="mt-3 border-t border-dashed border-[#dfe5e0] pt-3 space-y-2 text-sm">
                        <div className="flex justify-between"><span>Subtotal</span><b>₹{formatRupees(bill.total)}</b></div>
                        {(bill.discount || 0) > 0 && <div className="flex justify-between text-[#a32d20]"><span>Discount</span><b>-₹{formatRupees(bill.discount || 0)}</b></div>}
                        {(bill.advancePaid || 0) > 0 && <div className="flex justify-between text-[#1f6e43]"><span>Advance Paid</span><b>-₹{formatRupees(bill.advancePaid || 0)}</b></div>}
                        <div className="flex justify-between border-t pt-2 font-bold"><span>Total Due</span><span>₹{formatRupees(Math.max(0, bill.total - (bill.discount || 0) - (bill.advancePaid || 0)))}</span></div>
                      </div>
                    </>}
                  </div>
                )}

                {/* Action Controls Row */}
                <div className="pt-3 border-t border-[#edf0ed] flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => { const raw = window.prompt('Enter Discount amount (₹):', String(bill.discount || 0)); if (raw === null) return; const amount = Number(raw.replace(/[,₹ ]/g, '')); if (!Number.isFinite(amount) || amount < 0 || amount > bill.total) { onNotify('Enter a valid discount not exceeding the subtotal.'); return; } onUpdateBillAmounts(bill.id, { discount: Math.round(amount * 100) / 100, advancePaid: bill.advancePaid || 0 }); }} className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-semibold text-[#173b32]">Discount</button>
                  <button type="button" onClick={() => { const raw = window.prompt('Enter Advance Paid amount (₹):', String(bill.advancePaid || 0)); if (raw === null) return; const amount = Number(raw.replace(/[,₹ ]/g, '')); if (!Number.isFinite(amount) || amount < 0 || amount > Math.max(0, bill.total - (bill.discount || 0))) { onNotify('Enter a valid advance not exceeding the remaining bill amount.'); return; } onUpdateBillAmounts(bill.id, { discount: bill.discount || 0, advancePaid: Math.round(amount * 100) / 100 }); }} className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-semibold text-[#173b32]">Advance Paid</button>
                  <button type="button" onClick={() => { setExpandedBillId(bill.id); setEditingBillId(bill.id); setEditingItems(bill.items.map((line) => ({ ...line }))); setQuantityDrafts({}); setPriceDrafts({}); }} className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-semibold text-[#173b32]">Edit Bill</button>
                  <button
                    type="button"
                    onClick={() => onToggleBillStatus(bill.id)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      bill.status === 'paid'
                        ? 'border border-[#dfe5e0] bg-[#f5f6f2] text-[#14221d] hover:bg-[#edf3ef]'
                        : 'bg-[#173b32] text-white hover:bg-[#112c25]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {bill.status === 'paid' ? t.markUnpaid : t.markPaid}
                  </button>

                  <button
                    type="button"
                    onClick={() => setRecentOrderBill(bill)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-semibold text-[#173b32] whitespace-nowrap shrink-0"
                  >
                    Recent Order
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await openWhatsAppBusiness(printable);
                      } catch (error) {
                        onNotify(error instanceof Error ? error.message : 'WhatsApp Business chat open nahi ho payi. Guest mobile number check karein.');
                      }
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1f6e43] text-white text-xs font-semibold hover:bg-[#185936] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Business
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(bill)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-medium text-[#14221d] hover:bg-[#f5f6f2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-4 h-4 text-[#5b6962]" />
                    {t.copyBillText}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShareBill(bill)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-medium text-[#14221d] hover:bg-[#f5f6f2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Share2 className="w-4 h-4 text-[#5b6962]" />
                    Share PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => onReopenBill(bill)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-medium text-[#14221d] hover:bg-[#f5f6f2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="w-4 h-4 text-[#5b6962]" />
                    {t.reopenBill}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingBill(bill)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[#f2cbc5] bg-[#fff5f4] text-xs font-medium text-[#a32d20] hover:bg-[#ffe8e5] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 sm:ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t.deleteBill}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}


      {recentOrderBill && (
        <div className="fixed inset-0 z-[85] bg-black/45 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Recent orders">
          <div className="w-full sm:max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl bg-white p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#14221d]">Recent Order</h3>
                <p className="text-xs text-[#5b6962]">Room {roomNameMap.get(recentOrderBill.roomId) || recentOrderBill.roomNameSnapshot} · {recentOrderBill.billNumber}</p>
              </div>
              <button type="button" onClick={() => setRecentOrderBill(null)} className="min-h-[40px] min-w-[40px] rounded-full border text-xl" aria-label="Close">×</button>
            </div>
            {(recentOrderBill.recentOrders?.length
              ? [...recentOrderBill.recentOrders].reverse()
              : [{ id: 'legacy-' + recentOrderBill.id, createdAt: recentOrderBill.createdAt, items: recentOrderBill.items }]
            ).map((order) => (
              <section key={order.id} className="rounded-xl border border-[#dfe5e0] p-3 space-y-2">
                <p className="text-xs font-semibold text-[#5b6962]">{formatDateTime(order.createdAt)}</p>
                {order.items.map((line, index) => (
                  <div key={order.id + '-' + line.itemId + '-' + index} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#14221d]">{line.name} <span className="text-xs text-[#5b6962]">×{line.qty}</span></span>
                    <span className="font-mono text-[#14221d]">₹{formatRupees(line.price * line.qty)}</span>
                  </div>
                ))}
              </section>
            ))}
            <button type="button" onClick={() => setRecentOrderBill(null)} className="w-full min-h-[44px] rounded-xl bg-[#173b32] text-white text-sm font-semibold">Close</button>
          </div>
        </div>
      )}

      {shareBill && !previewFormat && (
        <div className="fixed inset-0 z-[80] bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Choose PDF format">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div><h3 className="text-lg font-bold text-[#14221d]">Share Bill PDF</h3><p className="text-xs text-[#5b6962]">{shareBill.billNumber} · Room {roomNameMap.get(shareBill.roomId) || shareBill.roomNameSnapshot}</p></div>
              <button type="button" onClick={() => setShareBill(null)} className="min-h-[40px] min-w-[40px] rounded-full border text-xl" aria-label="Close">×</button>
            </div>
            <button type="button" onClick={() => setPreviewFormat('a4')} className="w-full min-h-[60px] rounded-xl border border-[#dfe5e0] px-4 text-left flex items-center gap-3 hover:bg-[#f5f6f2]">
              <Printer className="w-6 h-6 text-[#173b32]" /><span><strong className="block text-sm">A4 Size</strong><span className="text-xs text-[#5b6962]">Full-page bill PDF</span></span>
            </button>
            <button type="button" onClick={() => setPreviewFormat('thermal')} className="w-full min-h-[60px] rounded-xl border border-[#dfe5e0] px-4 text-left flex items-center gap-3 hover:bg-[#f5f6f2]">
              <Printer className="w-6 h-6 text-[#173b32]" /><span><strong className="block text-sm">Billing Machine Format</strong><span className="text-xs text-[#5b6962]">80 mm thermal receipt PDF</span></span>
            </button>
          </div>
        </div>
      )}

      {shareBill && previewFormat && (
        <PdfPreview
          bill={toPrintable(shareBill)}
          format={previewFormat}
          onBack={() => setPreviewFormat(null)}
          onShare={() => handleSharePdf(shareBill, previewFormat)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingBill)}
        title={`${t.deleteBill} ${deletingBill?.billNumber || ''}`}
        description={`Delete saved bill ${deletingBill?.billNumber || ''} for Room ${
          deletingBill ? roomNameMap.get(deletingBill.roomId) || deletingBill.roomNameSnapshot : ''
        }? This action cannot be undone unless you have a backup.`}
        confirmLabel={t.deleteBill}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deletingBill) onDeleteBill(deletingBill.id);
          setDeletingBill(null);
        }}
        onCancel={() => setDeletingBill(null)}
      />
    </div>
  );
};
