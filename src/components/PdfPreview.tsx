import React from 'react';
import { PrintableBillData, formatDateTime, formatRupees } from '../utils/billFormat';

interface PdfPreviewProps {
  bill: PrintableBillData;
  format: 'a4' | 'thermal';
  onBack: () => void;
  onShare: () => void;
}

export const PdfPreview: React.FC<PdfPreviewProps> = ({ bill, format, onBack, onShare }) => {
  const thermal = format === 'thermal';
  const dottedRule = 'border-t border-dotted border-black';
  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="PDF preview">
      <div className="w-full h-[96dvh] sm:h-[90vh] sm:max-w-3xl bg-[#eef1ed] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="shrink-0 bg-white border-b border-[#dfe5e0] px-4 py-3 flex items-center justify-between gap-3">
          <div><h3 className="font-bold text-[#14221d]">{thermal ? 'Thermal Receipt Preview' : 'A4 Bill Preview'}</h3><p className="text-xs text-[#5b6962]">Check the bill before sharing</p></div>
          <button type="button" onClick={onBack} className="min-h-[40px] px-3 rounded-lg border border-[#dfe5e0] text-sm">Back</button>
        </div>
        <div className="flex-1 overflow-auto p-3 sm:p-6">
          <div id="bill-preview-paper" className={`mx-auto bg-white text-black shadow-md ${thermal ? 'w-[80mm] max-w-full p-3' : 'w-full max-w-[210mm] min-h-[270mm] p-6 sm:p-10'}`} style={{ fontFamily: 'Arial, sans-serif' }}>
            <h1 className={`text-center font-bold break-words ${thermal ? 'text-base' : 'text-2xl'}`}>{bill.hotelName || 'Food Bill'}</h1>
            <p className={`text-center mt-1 ${thermal ? 'text-[10px]' : 'text-sm'}`}>FOOD & ROOM SERVICE BILL</p>
            <div className={`mt-4 space-y-1 ${thermal ? 'text-[10px]' : 'text-sm'}`}>
              <p><b>Bill No:</b> {bill.billNumber || '-'}</p><p><b>Room:</b> {bill.roomName}</p>
              {bill.guestName && <p><b>Guest:</b> {bill.guestName}</p>}
              {bill.guestPhone && <p><b>Mobile:</b> {bill.guestPhone}</p>}
              <p><b>Date:</b> {formatDateTime(bill.createdAt)}</p>
            </div>
            <div className={`${dottedRule} my-3`} />
            <div className={`grid grid-cols-[1fr_32px_72px] gap-1 font-bold ${thermal ? 'text-[10px]' : 'text-sm'}`}><span>ITEM</span><span className="text-right">QTY</span><span className="text-right">AMOUNT</span></div>
            <div className={`${dottedRule} my-2`} />
            <div className={`space-y-2 ${thermal ? 'text-[10px]' : 'text-sm'}`}>
              {bill.items.map((item, index) => <div key={item.itemId + '-' + index} className="grid grid-cols-[1fr_32px_72px] gap-1 items-start"><span className="break-words">{item.name}</span><span className="text-right">{item.qty}</span><span className="text-right whitespace-nowrap">Rs {formatRupees(item.price * item.qty)}</span></div>)}
            </div>
            <div className={`${dottedRule} my-3`} />
            <div className={`py-2 space-y-1 ${thermal ? 'text-[10px]' : 'text-sm'}`}>
              <div className="flex justify-between"><span>Subtotal</span><b>₹{formatRupees(bill.total)}</b></div>
              {(bill.discount || 0) > 0 && <div className="flex justify-between"><span>Discount</span><b>-₹{formatRupees(bill.discount || 0)}</b></div>}
              {(bill.advancePaid || 0) > 0 && <div className="flex justify-between"><span>Advance Paid</span><b>-₹{formatRupees(bill.advancePaid || 0)}</b></div>}
              <div className="flex justify-between border-t border-black pt-2 font-bold"><span>Total Due</span><span>₹{formatRupees(Math.max(0, bill.total - (bill.discount || 0) - (bill.advancePaid || 0)))}</span></div>
            </div>
            <div className={dottedRule} />
            <div className={`py-2 text-center font-bold uppercase ${thermal ? 'text-xs' : 'text-sm'}`}>
              {bill.status === 'paid' ? 'PAID' : 'UNPAID'}
            </div>
            <div className={dottedRule} />
            <p className={`text-center mt-2 ${thermal ? 'text-xs' : 'text-sm'}`}>Have a great stay!</p>
          </div>
        </div>
        <div className="shrink-0 bg-white border-t border-[#dfe5e0] p-3 flex gap-3">
          <button type="button" onClick={onBack} className="flex-1 min-h-[48px] rounded-xl border border-[#dfe5e0] text-sm font-semibold text-[#14221d]">Back</button>
          <button type="button" onClick={onShare} className="flex-1 min-h-[48px] rounded-xl bg-[#173b32] text-white text-sm font-semibold">Share PDF</button>
        </div>
      </div>
    </div>
  );
};
