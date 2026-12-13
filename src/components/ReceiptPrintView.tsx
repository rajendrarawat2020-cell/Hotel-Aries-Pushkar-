import React from 'react';
import { formatDateTime, formatRupees, PrintableBillData } from '../utils/billFormat';
interface ReceiptPrintViewProps { bill: PrintableBillData | null; }
export const ReceiptPrintView: React.FC<ReceiptPrintViewProps> = ({bill}) => {
 if(!bill)return null;
 return <div className="hidden print:block print-receipt-root font-sans text-black bg-white p-2">
  <div className="text-center border-b border-dashed border-black pb-3 mb-3"><h1 className="text-lg font-bold tracking-tight uppercase">Hotel Aries Pushkar</h1><p className="text-xs mt-0.5">{bill.billType==='room'?'Room Bill':bill.billType==='combined'?'Food & Room Bill':'Food Bill'}</p></div>
  <div className="text-xs space-y-1 border-b border-dashed border-black pb-2.5 mb-2.5">
   {bill.billNumber&&<div className="flex justify-between"><span>Bill No:</span><b>{bill.billNumber}</b></div>}
   <div className="flex justify-between"><span>Room:</span><b>{bill.roomName}</b></div>
   {bill.guestName&&<div className="flex justify-between"><span>Guest:</span><span>{bill.guestName}</span></div>}
   {bill.guestPhone&&<div className="flex justify-between"><span>Mobile:</span><span>{bill.guestPhone}</span></div>}
   <div className="flex justify-between"><span>Date:</span><span>{formatDateTime(bill.createdAt)}</span></div>
   {bill.status&&<div className="flex justify-between"><span>Status:</span><b className="uppercase">{bill.status}</b></div>}
  </div>
  {(bill.roomEntries||[]).length>0&&<div className="mb-2 text-xs">{bill.roomEntries!.map((r,i)=><div key={i} className="flex justify-between py-1"><span>Room {r.roomNumber} Rent</span><span>₹{formatRupees(r.rent)}</span></div>)}</div>}
  {(bill.roomRentTotal||0)>0&&<div className="flex justify-between border-t border-dotted pt-2 text-xs font-semibold"><span>Room Rent Total</span><span>₹{formatRupees(bill.roomRentTotal||0)}</span></div>}
  {bill.items.length>0&&<table className="w-full text-xs border-collapse my-3"><thead><tr className="border-b border-black"><th className="text-left py-1">Food Item</th><th className="text-center py-1 w-10">Qty</th><th className="text-right py-1 w-16">Amt</th></tr></thead><tbody>{bill.items.map((line,i)=><tr key={line.itemId+'-'+i} className="border-b border-dotted border-gray-400"><td className="py-1 pr-2">{line.name}</td><td className="py-1 text-center">{line.qty}</td><td className="py-1 text-right">₹{formatRupees(line.price*line.qty)}</td></tr>)}</tbody></table>}
  {bill.billType==='combined'&&<div className="flex justify-between text-xs py-1"><span>Food Total</span><span>₹{formatRupees(bill.foodTotal??bill.items.reduce((s,x)=>s+x.price*x.qty,0))}</span></div>}
  <div className="flex justify-between items-baseline border-t border-black pt-2 text-base font-bold"><span>GRAND TOTAL</span><span>₹{formatRupees(bill.total)}</span></div>
  {(bill.advance||0)>0&&<><div className="flex justify-between text-xs pt-2"><span>Less: Advance</span><span>− ₹{formatRupees(bill.advance||0)}</span></div><div className="flex justify-between text-sm font-bold pt-1"><span>Balance Payable</span><span>₹{formatRupees(bill.balancePayable??bill.total-(bill.advance||0))}</span></div></>}
  <p className="text-center text-xs mt-4 pt-2 border-t border-dashed border-black">Thank you for staying at Hotel Aries Pushkar!</p>
 </div>;
};
