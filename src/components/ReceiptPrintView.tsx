import React from 'react';
import { formatDateTime, formatRupees, PrintableBillData } from '../utils/billFormat';

interface ReceiptPrintViewProps { bill: PrintableBillData | null; }

export const ReceiptPrintView: React.FC<ReceiptPrintViewProps> = ({ bill }) => {
  if (!bill) return null;
  const due = Math.max(0, bill.total - (bill.discount || 0) - (bill.advancePaid || 0));
  return (
    <div className="hidden print:block print-receipt-root">
      <div className="receipt-paper">
        <header className="receipt-brand">
          <div className="receipt-brand-mark">HA</div>
          <h1>{bill.hotelName || 'Hotel Aries Pushkar'}</h1>
          <p className="receipt-subtitle">FOOD &amp; ROOM SERVICE</p>
          <div className="receipt-title-rule"><span>GUEST BILL</span></div>
        </header>
        <section className="receipt-meta">
          <div><span>Bill Number</span><strong>{bill.billNumber || '-'}</strong></div>
          <div><span>Date &amp; Time</span><strong>{formatDateTime(bill.createdAt)}</strong></div>
          <div><span>Room</span><strong>{bill.roomName || '-'}</strong></div>
          <div><span>Guest Name</span><strong>{bill.guestName?.trim() || '-'}</strong></div>
          {bill.guestPhone && <div><span>Mobile</span><strong>{bill.guestPhone}</strong></div>}
        </section>
        <table className="receipt-items">
          <thead><tr><th>ITEM DESCRIPTION</th><th>QTY</th><th>AMOUNT</th></tr></thead>
          <tbody>{bill.items.map((line, index) => <tr key={line.itemId + '-' + index}><td>{line.name}<small>₹{formatRupees(line.price)} each</small></td><td>{line.qty}</td><td>₹{formatRupees(line.price * line.qty)}</td></tr>)}</tbody>
        </table>
        <section className="receipt-summary">
          <div><span>Subtotal</span><strong>₹{formatRupees(bill.total)}</strong></div>
          {(bill.discount || 0) > 0 && <div><span>Discount</span><strong>− ₹{formatRupees(bill.discount || 0)}</strong></div>}
          {(bill.advancePaid || 0) > 0 && <div><span>Advance Paid</span><strong>− ₹{formatRupees(bill.advancePaid || 0)}</strong></div>}
          <div className="receipt-grand-total"><span>AMOUNT DUE</span><strong>₹{formatRupees(due)}</strong></div>
        </section>
        <div className={`receipt-payment-status ${bill.status === 'paid' ? 'is-paid' : 'is-unpaid'}`}>{bill.status === 'paid' ? '✓ PAYMENT RECEIVED · PAID' : 'PAYMENT PENDING · UNPAID'}</div>
        <footer className="receipt-footer"><strong>Thank you for staying with us!</strong><span>We hope you had a wonderful experience.</span><span className="receipt-footer-line">HOTEL ARIES PUSHKAR</span></footer>
      </div>
    </div>
  );
};
