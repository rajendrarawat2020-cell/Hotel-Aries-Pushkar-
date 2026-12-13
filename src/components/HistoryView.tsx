import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FolderOpen,
  MessageCircle,
  Printer,
  Trash2,
} from 'lucide-react';
import { Translations } from '../data/translations';
import { Room, SavedBill } from '../types/billing';
import {
  buildWhatsAppUrl,
  copyTextToClipboard,
  formatDateTime,
  formatRupees,
  formatWhatsAppBillText,
  PrintableBillData,
} from '../utils/billFormat';
import { ConfirmDialog } from './ConfirmDialog';

interface HistoryViewProps {
  rooms: Room[];
  bills: SavedBill[];
  selectedRoomFilter: string;
  t: Translations;
  onChangeRoomFilter: (roomIdOrAll: string) => void;
  onToggleBillStatus: (billId: string) => void;
  onReopenBill: (bill: SavedBill) => void;
  onDeleteBill: (billId: string) => void;
  onPrintBill: (bill: PrintableBillData) => void;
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
  onPrintBill,
  onNotify,
}) => {
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [deletingBill, setDeletingBill] = useState<SavedBill | null>(null);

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
    status: b.status,
    roomEntries: b.roomEntries,
    roomRentTotal: b.roomRentTotal,
    foodTotal: b.foodTotal,
    advance: b.advance,
    balancePayable: b.balancePayable,
    billType: b.billType,
  });

  const handleCopy = async (b: SavedBill) => {
    const ok = await copyTextToClipboard(formatWhatsAppBillText(toPrintable(b)));
    onNotify(ok ? `Copied ${b.billNumber} for WhatsApp.` : 'Unable to copy bill text.');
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
            const waUrl = buildWhatsAppUrl(printable);
            const itemTotalCount = bill.items.reduce((s, l) => s + l.qty, 0);

            return (
              <article
                key={bill.id}
                className="rounded-2xl bg-white border border-[#dfe5e0] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                        {bill.billType === 'room' ? (bill.roomEntries?.length || 0) + ' rooms' : itemTotalCount + ' ' + t.itemsCount}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span className="text-xl font-bold font-mono tabular-nums text-[#173b32]">
                      ₹{formatRupees(bill.total)}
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
                  <div className="pt-3 border-t border-[#edf0ed] space-y-1.5">
                    {(bill.roomEntries || []).map((entry, idx) => (
                      <div key={bill.id + '-room-' + idx} className="flex items-center justify-between text-sm py-1">
                        <span>Room {entry.roomNumber} Rent</span><span className="font-mono">₹{formatRupees(entry.rent)}</span>
                      </div>
                    ))}
                    {(bill.roomRentTotal || 0) > 0 && <div className="flex justify-between text-sm font-semibold py-1"><span>Room Rent Total</span><span>₹{formatRupees(bill.roomRentTotal || 0)}</span></div>}
                    {bill.items.map((line, idx) => (
                      <div
                        key={`${bill.id}-${line.itemId}-${idx}`}
                        className="flex items-center justify-between text-sm py-1"
                      >
                        <span className="text-[#14221d]">
                          {line.name}{' '}
                          <span className="text-xs font-mono text-[#5b6962] tabular-nums">
                            ×{line.qty}
                          </span>
                        </span>
                        <span className="font-mono text-sm font-medium text-[#14221d] tabular-nums">
                          ₹{formatRupees(line.price * line.qty)}
                        </span>
                      </div>
                    ))}
                    {bill.billType === 'combined' && <div className="flex justify-between text-sm font-semibold py-1"><span>Food Total</span><span>₹{formatRupees(bill.foodTotal ?? bill.items.reduce((sum, line) => sum + line.price * line.qty, 0))}</span></div>}
                    {(bill.advance || 0) > 0 && <><div className="flex justify-between text-sm text-[#a32d20] py-1"><span>Less: Advance</span><span>− ₹{formatRupees(bill.advance || 0)}</span></div><div className="flex justify-between text-sm font-bold py-1"><span>Balance Payable</span><span>₹{formatRupees(bill.balancePayable ?? bill.total - (bill.advance || 0))}</span></div></>}
                  </div>
                )}

                {/* Action Controls Row */}
                <div className="pt-3 border-t border-[#edf0ed] flex flex-wrap items-center gap-2">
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

                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1f6e43] text-white text-xs font-semibold hover:bg-[#185936] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {t.shareWhatsApp}
                  </a>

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
                    onClick={() => onPrintBill(printable)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-medium text-[#14221d] hover:bg-[#f5f6f2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-4 h-4 text-[#5b6962]" />
                    {t.printReceipt}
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
