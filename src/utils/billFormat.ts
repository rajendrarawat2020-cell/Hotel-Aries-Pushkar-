import { BillStatus, CartLine, RoomRentEntry } from '../types/billing';
export function formatRupees(amount: number): string { return Math.round(Number(amount) || 0).toLocaleString('en-IN'); }
export function formatDateTime(isoOrDate: string | Date): string {
 const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
 if (Number.isNaN(date.getTime())) return new Date().toLocaleString('en-IN');
 return date.toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true});
}
export interface PrintableBillData {
 billNumber?: string; roomName: string; guestName?: string; guestPhone?: string; createdAt: string; items: CartLine[];
 total: number; status?: BillStatus; roomEntries?: RoomRentEntry[]; roomRentTotal?: number; foodTotal?: number;
 advance?: number; balancePayable?: number; billType?: 'food' | 'room' | 'combined';
}
export function formatWhatsAppBillText(bill: PrintableBillData): string {
 const roomRows = (bill.roomEntries || []).map(x => `Room ${x.roomNumber} Rent - ₹${formatRupees(x.rent)}`);
 const lines = ['*HOTEL ARIES PUSHKAR*', bill.billType === 'room' ? 'Room Bill' : bill.billType === 'combined' ? 'Food & Room Bill' : 'Food Bill',
 bill.billNumber ? `Bill No: ${bill.billNumber}` : null, `Room: ${bill.roomName}`, `Guest: ${bill.guestName?.trim() || '-'}`,
 bill.guestPhone ? `Mobile: ${bill.guestPhone}` : null, `Date: ${formatDateTime(bill.createdAt)}`,
 bill.status ? `Status: ${bill.status === 'paid' ? 'PAID' : 'UNPAID'}` : null, '------------------------', ...roomRows,
 (bill.roomRentTotal || 0) > 0 ? `Room Rent Total: ₹${formatRupees(bill.roomRentTotal || 0)}` : null,
 ...bill.items.map(item => `${item.name} x${item.qty} - ₹${formatRupees(item.price * item.qty)}`),
 bill.billType === 'combined' ? `Food Total: ₹${formatRupees(bill.foodTotal ?? bill.items.reduce((s,x)=>s+x.price*x.qty,0))}` : null,
 '------------------------', `*GRAND TOTAL: ₹${formatRupees(bill.total)}*`,
 (bill.advance || 0) > 0 ? `Less: Advance - ₹${formatRupees(bill.advance || 0)}` : null,
 (bill.advance || 0) > 0 ? `*BALANCE PAYABLE: ₹${formatRupees(bill.balancePayable ?? Math.max(0,bill.total-(bill.advance||0)))}*` : null,
 'Thank you for staying at Hotel Aries Pushkar!'].filter(Boolean);
 return lines.join('\n');
}
export function sanitizeWhatsAppPhone(phone?: string): string {
 if (!phone) return ''; const digits=phone.replace(/\D/g,''); if(digits.length===10)return `91${digits}`; if(digits.length>=11&&digits.length<=15)return digits; return '';
}
export function buildWhatsAppUrl(bill: PrintableBillData): string {
 const text=encodeURIComponent(formatWhatsAppBillText(bill)); const phone=sanitizeWhatsAppPhone(bill.guestPhone);
 return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
export async function copyTextToClipboard(text: string): Promise<boolean> {
 try { if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true;} } catch {}
 try { const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand('copy');document.body.removeChild(ta);return ok;} catch{return false;}
}
export function downloadJsonFile(filename: string, content: string): void {
 const blob=new Blob([content],{type:'application/json;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1000);
}
