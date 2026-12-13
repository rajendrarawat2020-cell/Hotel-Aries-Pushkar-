import React from 'react';
import { formatDateTime, formatRupees, PrintableBillData } from '../utils/billFormat';

interface ReceiptPrintViewProps {
  bill: PrintableBillData | null;
}

export const ReceiptPrintView: React.FC<ReceiptPrintViewProps> = ({ bill }) => {
  if (!bill) return null;

  return (
    <div className="hidden print:block print-receipt-root font-sans text-black bg-white p-2">
      <div className="text-center border-b border-dashed border-black pb-3 mb-3">
        <h1 className="text-lg font-bold tracking-tight uppercase">{bill.hotelName || "Hotel Aries Pushkar"}</h1>
        <p className="text-xs mt-0.5">Food &amp; Room Service Bill</p>
      </div>

      <div className="text-xs space-y-1 border-b border-dashed border-black pb-2.5 mb-2.5">
        {bill.billNumber && (
          <div className="flex justify-between">
            <span>Bill No:</span>
            <span className="font-mono font-semibold">{bill.billNumber}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Room:</span>
          <span className="font-semibold">{bill.roomName}</span>
        </div>
        <div className="flex justify-between">
          <span>Guest:</span>
          <span>{bill.guestName?.trim() || '-'}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span className="font-mono">{formatDateTime(bill.createdAt)}</span>
        </div>
        {bill.status && (
          <div className="flex justify-between">
            <span>Status:</span>
            <span className="font-semibold uppercase">{bill.status}</span>
          </div>
        )}
      </div>

      <table className="w-full text-xs border-collapse mb-3">
        <thead>
          <tr className="border-b border-black">
            <th className="text-left py-1 font-semibold">Item</th>
            <th className="text-center py-1 font-semibold w-10">Qty</th>
            <th className="text-right py-1 font-semibold w-16">Amt</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((line) => (
            <tr key={line.itemId} className="border-b border-dotted border-gray-400">
              <td className="py-1 pr-2">{line.name}</td>
              <td className="py-1 text-center font-mono">{line.qty}</td>
              <td className="py-1 text-right font-mono">
                ₹{formatRupees(line.price * line.qty)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-between items-baseline border-t border-black pt-2 text-base font-bold">
        <span>TOTAL</span>
        <span className="font-mono">₹{formatRupees(bill.total)}</span>
      </div>

      <p className="text-center text-xs mt-4 pt-2 border-t border-dashed border-black">
        Thank you for dining with {bill.hotelName || "Hotel Aries Pushkar"}!
      </p>
    </div>
  );
};
