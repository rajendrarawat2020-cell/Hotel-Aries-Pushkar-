import React, { useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Search, Save, Printer } from 'lucide-react';
import { CartLine, MenuItem, Room, SavedBill } from '../types/billing';
import { PrintableBillData, formatRupees } from '../utils/billFormat';

export type RoomBillMode = 'room' | 'combined';
interface RoomBillViewProps {
  mode: RoomBillMode;
  menu: MenuItem[];
  onBack: () => void;
  onSave: (bill: Omit<SavedBill, 'id' | 'billNumber' | 'createdAt' | 'status'>) => void;
  onPrint: (bill: PrintableBillData) => void;
  onNotify: (message: string) => void;
}
interface RentEntry { id: string; roomNumber: string; rent: string; }

export const RoomBillView: React.FC<RoomBillViewProps> = ({ mode, menu, onBack, onSave, onPrint, onNotify }) => {
  const [entries, setEntries] = useState<RentEntry[]>([{ id: 'r1', roomNumber: '', rent: '' }]);
  const [mobile, setMobile] = useState('');
  const [guest, setGuest] = useState('');
  const [combinedRent, setCombinedRent] = useState('');
  const [advance, setAdvance] = useState('');
  const [useCombinedRent, setUseCombinedRent] = useState(false);
  const [food, setFood] = useState<CartLine[]>([]);
  const [query, setQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const roomRent = useCombinedRent ? Math.max(0, Number(combinedRent) || 0) : entries.reduce((s, e) => s + Math.max(0, Number(e.rent) || 0), 0);
  const foodTotal = food.reduce((s, l) => s + l.price * l.qty, 0);
  const total = roomRent + foodTotal;
  const advanceAmount = Math.max(0, Number(advance) || 0);
  const balance = Math.max(0, total - advanceAmount);
  const roomNames = entries.map(e => e.roomNumber.trim()).filter(Boolean);
  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menu.filter(m => !q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)).slice(0, 60);
  }, [menu, query]);
  const addFood = (item: MenuItem) => {
    setFood(prev => {
      const found = prev.find(x => x.itemId === item.id);
      return found ? prev.map(x => x.itemId === item.id ? { ...x, qty: x.qty + 1 } : x) : [...prev, { itemId: item.id, category: item.category, name: item.name, price: item.price, qty: 1 }];
    });
  };
  const updateQty = (id: string, qty: number) => setFood(prev => qty <= 0 ? prev.filter(x => x.itemId !== id) : prev.map(x => x.itemId === id ? { ...x, qty } : x));
  const makePrintable = (): PrintableBillData => ({
    roomName: roomNames.join(', ') || '—', guestName: guest, guestPhone: mobile, createdAt: new Date().toISOString(),
    items: food, total, roomEntries: useCombinedRent ? (roomRent > 0 ? [{ roomNumber: roomNames.join(', ') || 'Rooms', rent: roomRent }] : []) : entries.filter(e => Number(e.rent) > 0).map(e => ({ roomNumber: e.roomNumber.trim(), rent: Number(e.rent) || 0 })),
    roomRentTotal: roomRent, foodTotal, advance: advanceAmount, balancePayable: balance, billType: mode
  });
  const save = () => {
    if (roomNames.length === 0) { onNotify('कम से कम एक Room Number भरें।'); return; }
    if (useCombinedRent && roomRent <= 0) { onNotify('Combined Room Rent भरें।'); return; }
    if (!useCombinedRent && roomRent <= 0 && mode === 'room') { onNotify('Room Rent भरें।'); return; }
    if (mode === 'combined' && roomRent <= 0 && food.length === 0) { onNotify('Room Rent या Food Item जोड़ें।'); return; }
    const bill = makePrintable();
    onSave({
      roomId: 'room-custom-' + Date.now(), roomNameSnapshot: bill.roomName, guestName: guest.trim(), guestPhone: mobile.trim(),
      items: food, total, roomEntries: bill.roomEntries, roomRentTotal: roomRent, foodTotal, advance: advanceAmount, balancePayable: balance, billType: mode
    });
  };

  return <div className="space-y-5">
    <div className="flex items-center gap-3">
      <button onClick={onBack} className="min-h-10 px-3 rounded-xl border border-[#dfe5e0] bg-white text-sm inline-flex items-center gap-2"><ArrowLeft className="w-4 h-4"/> Dashboard</button>
      <div><h1 className="text-xl font-bold">{mode === 'room' ? 'ROOM BILL' : 'FOOD & ROOM BILL'}</h1><p className="text-xs text-[#5b6962]">Hotel Aries Pushkar</p></div>
    </div>
    <section className="rounded-2xl bg-white border border-[#dfe5e0] p-4 space-y-3">
      <h2 className="font-bold">Guest & Room Details</h2>
      <div><label className="block text-xs mb-1">Room Number(s) — अलग-अलग भरें</label>
        {entries.map((entry, i) => <div key={entry.id} className="grid grid-cols-[1fr_1fr_auto] gap-2 mb-2">
          <input value={entry.roomNumber} onChange={e => setEntries(prev => prev.map(x => x.id === entry.id ? {...x, roomNumber:e.target.value} : x))} placeholder={`Room ${i+1} (e.g. 201)`} className="min-h-11 min-w-0 px-3 rounded-xl border border-[#dfe5e0]"/>
          {!useCombinedRent && <input type="number" min="0" value={entry.rent} onChange={e => setEntries(prev => prev.map(x => x.id === entry.id ? {...x, rent:e.target.value} : x))} placeholder="Rent ₹" className="min-h-11 min-w-0 px-3 rounded-xl border border-[#dfe5e0]"/>}
          {entries.length > 1 ? <button onClick={() => setEntries(prev => prev.filter(x => x.id !== entry.id))} className="px-2 text-red-600">×</button> : <span/>}
        </div>)}
        <button onClick={() => setEntries(prev => [...prev, {id:'r'+Date.now(), roomNumber:'', rent:''}])} className="text-sm font-semibold text-[#173b32]">+ Add another room</button>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={useCombinedRent} onChange={e => setUseCombinedRent(e.target.checked)}/> एक ही Combined Room Rent दर्ज करें</label>
      {useCombinedRent && <div><label className="block text-xs mb-1">Total Room Rent (₹)</label><input type="number" min="0" value={combinedRent} onChange={e => setCombinedRent(e.target.value)} placeholder="Combined rent for all rooms" className="w-full min-h-11 px-3 rounded-xl border border-[#dfe5e0]"/></div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label className="block text-xs mb-1">Mobile Number</label><input type="tel" value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="Guest mobile number" className="w-full min-h-11 px-3 rounded-xl border border-[#dfe5e0]"/></div>
        <div><label className="block text-xs mb-1">Guest Name (Optional)</label><input value={guest} onChange={e=>setGuest(e.target.value)} placeholder="Guest name" className="w-full min-h-11 px-3 rounded-xl border border-[#dfe5e0]"/></div>
      </div>
      <div><label className="block text-xs mb-1">Advance Amount (Optional) ₹</label><input type="number" min="0" value={advance} onChange={e=>setAdvance(e.target.value)} placeholder="Advance received" className="w-full min-h-11 px-3 rounded-xl border border-[#dfe5e0]"/></div>
    </section>
    {mode === 'combined' && <section className="rounded-2xl bg-white border border-[#dfe5e0] p-4 space-y-3">
      <h2 className="font-bold">Add Food Items</h2>
      <div className="relative"><Search className="absolute left-3 top-3 w-4 h-4 text-gray-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search food item..." className="w-full min-h-11 pl-10 pr-3 rounded-xl border border-[#dfe5e0]"/></div>
      <div className="max-h-56 overflow-y-auto divide-y">{filteredMenu.map(item=><button key={item.id} onClick={()=>addFood(item)} className="w-full py-2.5 flex justify-between text-left gap-3"><span className="text-sm">{item.name}<small className="block text-xs text-gray-500">{item.category}</small></span><b className="text-sm whitespace-nowrap">₹{formatRupees(item.price)}　+</b></button>)}</div>
      {food.map(line=><div key={line.itemId} className="flex items-center justify-between border-t py-2 gap-2"><span className="text-sm flex-1">{line.name} · ₹{formatRupees(line.price)}</span><button onClick={()=>updateQty(line.itemId,line.qty-1)} className="p-2"><Minus className="w-4 h-4"/></button><b>{line.qty}</b><button onClick={()=>updateQty(line.itemId,line.qty+1)} className="p-2"><Plus className="w-4 h-4"/></button><b>₹{formatRupees(line.price*line.qty)}</b></div>)}
    </section>}
    <section className="rounded-2xl bg-white border border-[#dfe5e0] p-4 space-y-2">
      {roomRent > 0 && <div className="flex justify-between text-sm"><span>Room Rent Total</span><b>₹{formatRupees(roomRent)}</b></div>}
      {mode === 'combined' && <div className="flex justify-between text-sm"><span>Food Total</span><b>₹{formatRupees(foodTotal)}</b></div>}
      <div className="flex justify-between border-t pt-3 text-lg font-bold"><span>Grand Total</span><span>₹{formatRupees(total)}</span></div>
      {advanceAmount > 0 && <><div className="flex justify-between text-sm text-[#a32d20]"><span>Less: Advance</span><b>− ₹{formatRupees(advanceAmount)}</b></div><div className="flex justify-between text-lg font-bold"><span>Balance Payable</span><span>₹{formatRupees(balance)}</span></div></>}
      <div className="grid grid-cols-2 gap-2 pt-2"><button onClick={save} className="min-h-12 rounded-xl bg-[#173b32] text-white font-semibold inline-flex items-center justify-center gap-2"><Save className="w-4 h-4"/> Save Bill</button><button onClick={()=>{if(roomNames.length===0){onNotify('Room Number भरें।');return;} onPrint(makePrintable());}} className="min-h-12 rounded-xl border border-[#dfe5e0] font-semibold inline-flex items-center justify-center gap-2"><Printer className="w-4 h-4"/> Print Preview</button></div>
    </section>
  </div>;
};
