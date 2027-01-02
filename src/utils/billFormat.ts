import { Capacitor, registerPlugin } from '@capacitor/core';
import { BillStatus, CartLine } from '../types/billing';

export function formatRupees(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return rounded.toLocaleString('en-IN');
}

export function formatDateTime(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleString('en-IN');
  }
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export interface PrintableBillData {
  billNumber?: string;
  roomName: string;
  guestName?: string;
  guestPhone?: string;
  createdAt: string;
  items: CartLine[];
  total: number;
  discount?: number;
  advancePaid?: number;
  status?: BillStatus;
  hotelName?: string;
}

export function formatWhatsAppBillText(bill: PrintableBillData): string {
  const lines = [
    '*' + (bill.hotelName || 'HOTEL ARIES PUSHKAR').toUpperCase() + '*',
    'Food & Room Service Bill',
    bill.billNumber ? `Bill No: ${bill.billNumber}` : null,
    `Room: ${bill.roomName}`,
    `Guest: ${bill.guestName?.trim() || '-'}`,
    `Date: ${formatDateTime(bill.createdAt)}`,
    bill.status ? `Status: ${bill.status === 'paid' ? 'PAID' : 'UNPAID'}` : null,
    '------------------------',
    ...bill.items.map(
      (item) =>
        `${item.name} x${item.qty}  -  ₹${formatRupees(item.price * item.qty)}`
    ),
    '------------------------',
    bill.discount ? `Discount: -₹${formatRupees(bill.discount)}` : null,
    bill.advancePaid ? `Advance Paid: -₹${formatRupees(bill.advancePaid)}` : null,
    `*TOTAL DUE: ₹${formatRupees(Math.max(0, bill.total - (bill.discount || 0) - (bill.advancePaid || 0)))}*`,
    'Thank you for staying at ' + (bill.hotelName || 'Hotel Aries Pushkar') + '!',
  ].filter(Boolean);

  return lines.join('\n');
}

export function sanitizeWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return '';
}

interface WhatsAppBusinessPlugin {
  openChat(options: { phone: string; text: string }): Promise<{ opened: boolean }>;
}

const WhatsAppBusiness = registerPlugin<WhatsAppBusinessPlugin>('WhatsAppBusiness');

export function buildWhatsAppUrl(bill: PrintableBillData): string {
  const phone = sanitizeWhatsAppPhone(bill.guestPhone);
  const text = encodeURIComponent(formatWhatsAppBillText(bill));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export async function openWhatsAppBusiness(bill: PrintableBillData): Promise<void> {
  const phone = sanitizeWhatsAppPhone(bill.guestPhone);
  if (!phone) throw new Error('Guest ka valid mobile number pehle enter karein.');
  const text = formatWhatsAppBillText(bill);
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    await WhatsAppBusiness.openChat({ phone, text });
    return;
  }
  window.location.assign(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
