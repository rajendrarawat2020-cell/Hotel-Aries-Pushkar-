export type Language = 'en' | 'hi';
export type AppTab = 'dashboard' | 'rooms' | 'billing' | 'roomBill' | 'history' | 'menu';
export interface Room { id: string; name: string; guestName: string; guestPhone: string; createdAt: string; }
export interface MenuItem { id: string; category: string; name: string; price: number; isOriginal: boolean; originalName?: string; originalPrice?: number; }
export interface CartLine { itemId: string; category: string; name: string; price: number; qty: number; }
export interface RoomRentEntry { roomNumber: string; rent: number; }
export type BillStatus = 'unpaid' | 'paid';
export interface SavedBill {
 id: string; billNumber: string; roomId: string; roomNameSnapshot: string; guestName: string; guestPhone: string;
 createdAt: string; items: CartLine[]; total: number; status: BillStatus;
 roomEntries?: RoomRentEntry[]; roomRentTotal?: number; foodTotal?: number; advance?: number; balancePayable?: number; billType?: 'food' | 'room' | 'combined';
}
export interface HotelAriesState {
 version: number; rooms: Room[]; categoriesOrder: string[]; menu: MenuItem[]; drafts: Record<string, CartLine[]>;
 bills: SavedBill[]; nextBillSeq: number; language: Language;
}
export interface BackupPayload {
 app: 'Hotel Aries Food Billing'; version: number; exportedAt: string; rooms: Room[]; categoriesOrder: string[];
 menu: MenuItem[]; drafts: Record<string, CartLine[]>; bills: SavedBill[]; nextBillSeq: number;
}
