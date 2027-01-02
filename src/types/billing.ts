export type Language = 'en' | 'hi';

export type AppTab = 'rooms' | 'billing' | 'history' | 'menu';

export interface Room {
  id: string;
  name: string;
  guestName: string;
  guestPhone: string;
  createdAt: string;
  isCompleted?: boolean;
}

export interface MenuItem {
  id: string;
  category: string;
  name: string;
  price: number;
  isOriginal: boolean;
  originalName?: string;
  originalPrice?: number;
}

export interface CartLine {
  itemId: string;
  category: string;
  name: string;
  price: number;
  qty: number;
}

export type BillStatus = 'unpaid' | 'paid';

export interface HotelAccount {
  id: string;
  name: string;
}

export interface RecentOrder {
  id: string;
  createdAt: string;
  items: CartLine[];
}

export interface SavedBill {
  id: string;
  billNumber: string;
  roomId: string;
  roomNameSnapshot: string;
  guestName: string;
  guestPhone: string;
  createdAt: string;
  items: CartLine[];
  total: number;
  discount?: number;
  advancePaid?: number;
  status: BillStatus;
  hotelName?: string;
  recentOrders?: RecentOrder[];
}

export interface HotelAriesState {
  version: number;
  rooms: Room[];
  categoriesOrder: string[];
  menu: MenuItem[];
  drafts: Record<string, CartLine[]>;
  bills: SavedBill[];
  nextBillSeq: number;
  language: Language;
  deletedRoomIds?: string[];
  deletedBillIds?: string[];
}

export interface BackupPayload {
  app: 'Hotel Aries Food Billing';
  version: number;
  exportedAt: string;
  rooms: Room[];
  categoriesOrder: string[];
  menu: MenuItem[];
  drafts: Record<string, CartLine[]>;
  bills: SavedBill[];
  nextBillSeq: number;
  deletedRoomIds?: string[];
  deletedBillIds?: string[];
}
