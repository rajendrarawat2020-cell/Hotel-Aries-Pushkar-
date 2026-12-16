import React, { useState } from 'react';
import { CheckCircle2, Pencil, Plus, ReceiptText, UtensilsCrossed, X, RotateCcw } from 'lucide-react';
import { Translations } from '../data/translations';
import { CartLine, Room, SavedBill } from '../types/billing';
import { formatRupees } from '../utils/billFormat';

interface RoomsViewProps {
  rooms: Room[];
  drafts: Record<string, CartLine[]>;
  bills: SavedBill[];
  activeRoomId: string;
  t: Translations;
  onSelectRoomForBilling: (roomId: string) => void;
  onSelectRoomForHistory: (roomId: string) => void;
  onAddRoom: (name: string) => { ok: boolean; error?: string };
  onRenameRoom: (roomId: string, newName: string) => { ok: boolean; error?: string };
  onCompleteRoom: (roomId: string) => void;
  onRestoreRoom: (roomId: string) => void;
}

export const RoomsView: React.FC<RoomsViewProps> = ({
  rooms,
  drafts,
  bills,
  activeRoomId,
  t,
  onSelectRoomForBilling,
  onSelectRoomForHistory,
  onAddRoom,
  onRenameRoom,
  onCompleteRoom,
  onRestoreRoom,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [addError, setAddError] = useState('');

  const [renamingRoom, setRenamingRoom] = useState<Room | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [folder, setFolder] = useState<'active' | 'completed'>('active');

  // Active Rooms shows only rooms that currently have at least one unpaid saved bill.
  const activeRooms = rooms.filter((room) => !room.isCompleted && bills.some((bill) => bill.roomId === room.id && bill.status === 'unpaid'));
  const completedRooms = rooms.filter((room) => room.isCompleted || (
    bills.some((bill) => bill.roomId === room.id) &&
    bills.filter((bill) => bill.roomId === room.id).every((bill) => bill.status === 'paid') &&
    (drafts[room.id]?.length ?? 0) === 0
  ));
  const visibleRooms = folder === 'active' ? activeRooms : completedRooms;
  const openTabsCount = activeRooms.filter((r) => (drafts[r.id]?.length ?? 0) > 0).length;
  const totalUnpaidAmount = bills
    .filter((b) => b.status === 'unpaid')
    .reduce((sum, b) => sum + b.total, 0);
  const totalRunningAmount = rooms.reduce((sum, r) => {
    const lines = drafts[r.id] || [];
    return sum + lines.reduce((s, l) => s + l.price * l.qty, 0);
  }, 0);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddRoom(newRoomName);
    if (!res.ok) {
      setAddError(res.error || 'Enter a valid room name.');
      return;
    }
    setNewRoomName('');
    setAddError('');
    setShowAddModal(false);
  };

  const openRename = (room: Room) => {
    setRenamingRoom(room);
    setRenameValue(room.name);
    setRenameError('');
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingRoom) return;
    const res = onRenameRoom(renamingRoom.id, renameValue);
    if (!res.ok) {
      setRenameError(res.error || 'Enter a unique room name.');
      return;
    }
    setRenamingRoom(null);
    setRenameValue('');
    setRenameError('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5b6962]">{t.subtitle}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#14221d]">
            {t.roomsHeading}
          </h1>
          <p className="mt-1 text-sm text-[#5b6962] max-w-xl">{t.roomsSubheading}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddModal(true);
            setAddError('');
          }}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#173b32] text-white text-sm font-semibold hover:bg-[#112c25] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {t.addRoom}
        </button>
      </div>

      {/* KPI Strip — Clean Single Elevation Hairline Surface */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 bg-white border border-[#dfe5e0] rounded-2xl p-4 sm:p-5">
        <div>
          <p className="text-xs text-[#5b6962]">{t.navRooms}</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-[#14221d] tabular-nums font-mono">
            {activeRooms.length}
          </p>
        </div>
        <div className="border-l border-[#dfe5e0] pl-3 sm:pl-5">
          <p className="text-xs text-[#5b6962]">{t.runningOrder}</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-[#173b32] tabular-nums font-mono">
            ₹{formatRupees(totalRunningAmount)}
          </p>
          <p className="text-xs text-[#5b6962] tabular-nums">
            {openTabsCount} {t.openOrdersCount}
          </p>
        </div>
        <div className="border-l border-[#dfe5e0] pl-3 sm:pl-5">
          <p className="text-xs text-[#5b6962]">{t.unpaidBills}</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-[#b88b3b] tabular-nums font-mono">
            ₹{formatRupees(totalUnpaidAmount)}
          </p>
          <p className="text-xs text-[#5b6962] tabular-nums">
            {bills.length} {t.billsCount}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setFolder('active')} className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold ${folder === 'active' ? 'bg-[#173b32] text-white' : 'bg-white border border-[#dfe5e0] text-[#173b32]'}`}>Active Rooms ({activeRooms.length})</button>
        <button type="button" onClick={() => setFolder('completed')} className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold ${folder === 'completed' ? 'bg-[#173b32] text-white' : 'bg-white border border-[#dfe5e0] text-[#173b32]'}`}>Completed Folder ({completedRooms.length})</button>
      </div>

      {/* Room Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleRooms.map((room) => {
          const roomDraft = drafts[room.id] || [];
          const draftItemsCount = roomDraft.reduce((s, l) => s + l.qty, 0);
          const draftTotal = roomDraft.reduce((s, l) => s + l.price * l.qty, 0);

          const roomBills = bills.filter((b) => b.roomId === room.id);
          const roomUnpaid = roomBills
            .filter((b) => b.status === 'unpaid')
            .reduce((s, b) => s + b.total, 0);
          const roomTotalBilled = roomBills.reduce((s, b) => s + b.total, 0);
          const isSelected = room.id === activeRoomId;

          return (
            <article
              key={room.id}
              className={`rounded-2xl bg-white border transition-colors p-5 flex flex-col justify-between ${
                isSelected
                  ? 'border-[#173b32] ring-1 ring-[#173b32]/15'
                  : 'border-[#dfe5e0] hover:border-[#b7c4bc]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-[#14221d] truncate">
                      {t.roomLabel} {room.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5b6962] truncate">
                      {room.guestName ? room.guestName : '—'}
                      {room.guestPhone ? ` · ${room.guestPhone}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRename(room)}
                    aria-label={`${t.renameRoom} ${room.name}`}
                    className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-[#5b6962] hover:bg-[#edf3ef] hover:text-[#173b32] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {t.renameRoom}
                  </button>
                </div>

                {/* Unboxed clean metadata rows */}
                <div className="mt-4 pt-3 border-t border-[#edf0ed] space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5b6962] text-xs">{t.runningOrder}</span>
                    {draftItemsCount > 0 ? (
                      <span className="font-mono font-semibold text-[#173b32] tabular-nums text-xs">
                        {draftItemsCount} {t.itemsCount} · ₹{formatRupees(draftTotal)}
                      </span>
                    ) : (
                      <span className="text-xs text-[#7d8a83]">{t.noActiveItems}</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#5b6962] text-xs">
                      {t.viewHistory} ({roomBills.length})
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#14221d]">
                      {roomUnpaid > 0 ? (
                        <span className="font-semibold text-[#b88b3b]">
                          {t.unpaidBills} ₹{formatRupees(roomUnpaid)}
                        </span>
                      ) : (
                        <span className="text-[#5b6962]">
                          {t.totalBilled} ₹{formatRupees(roomTotalBilled)}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {folder === 'active' ? (
                  <>
                    <button type="button" onClick={() => onSelectRoomForBilling(room.id)} className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#173b32] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"><UtensilsCrossed className="w-4 h-4" />{t.openBilling}</button>
                    <button type="button" onClick={() => onSelectRoomForHistory(room.id)} className="min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm font-medium inline-flex items-center gap-1.5"><ReceiptText className="w-4 h-4" />{t.viewHistory}</button>
                    {roomBills.length > 0 && roomBills.every((bill) => bill.status === 'paid') && draftItemsCount === 0 && (
                      <button type="button" onClick={() => onCompleteRoom(room.id)} className="w-full min-h-[42px] rounded-xl bg-[#1f6e43] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />Complete</button>
                    )}
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => onSelectRoomForHistory(room.id)} className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm font-semibold inline-flex items-center justify-center gap-1.5"><ReceiptText className="w-4 h-4" />View / Edit Bills</button>
                    <button type="button" onClick={() => onRestoreRoom(room.id)} className="min-h-[44px] px-3 rounded-xl bg-[#173b32] text-white text-sm font-semibold inline-flex items-center gap-1.5"><RotateCcw className="w-4 h-4" />Restore</button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {visibleRooms.length === 0 && <div className="rounded-2xl border border-[#dfe5e0] bg-white p-8 text-center text-sm text-[#5b6962]">{folder === 'active' ? 'No active rooms.' : 'No completed rooms yet.'}</div>}

      {/* Add Room Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddSubmit}
            className="w-full max-w-md rounded-2xl bg-white border border-[#dfe5e0] p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-[#14221d]">{t.addRoom}</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#5b6962] hover:bg-[#edf3ef]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4">
              <label htmlFor="add-room-input" className="block text-xs font-medium text-[#5b6962] mb-1.5">
                {t.roomNameLabel}
              </label>
              <input
                id="add-room-input"
                type="text"
                autoFocus
                value={newRoomName}
                onChange={(e) => {
                  setNewRoomName(e.target.value);
                  setAddError('');
                }}
                placeholder={t.roomPlaceholder}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#dfe5e0] bg-white text-sm text-[#14221d] focus:outline-none focus:border-[#173b32] focus:ring-2 focus:ring-[#173b32]/15"
              />
              {addError && <p className="mt-2 text-xs font-medium text-[#a32d20]">{addError}</p>}
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#dfe5e0] text-sm font-medium text-[#14221d] hover:bg-[#f5f6f2]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#173b32] text-white text-sm font-semibold hover:bg-[#112c25]"
              >
                {t.addRoom}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Room Modal */}
      {renamingRoom && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-md rounded-2xl bg-white border border-[#dfe5e0] p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-[#14221d]">
                {t.renameRoom} · {t.roomLabel} {renamingRoom.name}
              </h3>
              <button
                type="button"
                onClick={() => setRenamingRoom(null)}
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#5b6962] hover:bg-[#edf3ef]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4">
              <label htmlFor="rename-room-input" className="block text-xs font-medium text-[#5b6962] mb-1.5">
                {t.roomNameLabel}
              </label>
              <input
                id="rename-room-input"
                type="text"
                autoFocus
                value={renameValue}
                onChange={(e) => {
                  setRenameValue(e.target.value);
                  setRenameError('');
                }}
                placeholder={t.roomPlaceholder}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#dfe5e0] bg-white text-sm text-[#14221d] focus:outline-none focus:border-[#173b32] focus:ring-2 focus:ring-[#173b32]/15"
              />
              {renameError && <p className="mt-2 text-xs font-medium text-[#a32d20]">{renameError}</p>}
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRenamingRoom(null)}
                className="min-h-[44px] px-4 rounded-xl border border-[#dfe5e0] text-sm font-medium text-[#14221d] hover:bg-[#f5f6f2]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#173b32] text-white text-sm font-semibold hover:bg-[#112c25]"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
