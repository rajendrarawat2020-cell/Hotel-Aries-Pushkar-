import { Language } from '../types/billing';

export interface Translations {
  appName: string;
  subtitle: string;
  navRooms: string;
  navBilling: string;
  navHistory: string;
  navMenuData: string;
  newBillCta: string;
  roomsHeading: string;
  roomsSubheading: string;
  addRoom: string;
  renameRoom: string;
  roomNameLabel: string;
  roomPlaceholder: string;
  guestName: string;
  guestNamePlaceholder: string;
  guestPhone: string;
  guestPhonePlaceholder: string;
  runningOrder: string;
  unpaidBills: string;
  totalBilled: string;
  openBilling: string;
  viewHistory: string;
  noActiveItems: string;
  itemsCount: string;
  searchFoodPlaceholder: string;
  allCategories: string;
  add: string;
  currentBill: string;
  emptyCartHint: string;
  total: string;
  saveBill: string;
  shareWhatsApp: string;
  printReceipt: string;
  copyBillText: string;
  clearBill: string;
  viewCart: string;
  roomLabel: string;
  historyHeading: string;
  historySubheading: string;
  allRooms: string;
  noSavedBills: string;
  noRoomBills: string;
  markPaid: string;
  markUnpaid: string;
  paid: string;
  unpaid: string;
  reopenBill: string;
  deleteBill: string;
  menuDataHeading: string;
  menuEditorTab: string;
  backupRestoreTab: string;
  searchMenuPlaceholder: string;
  addNewItem: string;
  resetOriginalMenu: string;
  itemNameLabel: string;
  categoryLabel: string;
  newCategoryLabel: string;
  priceLabel: string;
  save: string;
  cancel: string;
  confirm: string;
  restoreOriginal: string;
  edited: string;
  backupHeading: string;
  backupDescription: string;
  downloadBackup: string;
  copyBackupJson: string;
  restoreHeading: string;
  restoreDescription: string;
  chooseBackupFile: string;
  pasteBackupJson: string;
  replaceAllData: string;
  mergeBackupData: string;
  installApp: string;
  installOnIOS: string;
  offlineBanner: string;
  languageLabel: string;
  billsCount: string;
  openOrdersCount: string;
}

const EN: Translations = {
  appName: 'Hotel Aries',
  subtitle: 'Hotel Aries Pushkar · Food & Room Billing',
  navRooms: 'Rooms',
  navBilling: 'Billing',
  navHistory: 'History',
  navMenuData: 'Menu & Data',
  newBillCta: 'Quick Bill',
  roomsHeading: 'Hotel Rooms',
  roomsSubheading: 'Select a room to add food orders, rename rooms, or inspect guest bills.',
  addRoom: 'Add Room',
  renameRoom: 'Rename',
  roomNameLabel: 'Room Number / Name',
  roomPlaceholder: 'e.g. 110 or Suite A',
  guestName: 'Guest Name',
  guestNamePlaceholder: 'Optional guest name',
  guestPhone: 'Guest WhatsApp',
  guestPhonePlaceholder: 'Optional 10-digit number',
  runningOrder: 'Running order',
  unpaidBills: 'Unpaid',
  totalBilled: 'Billed',
  openBilling: 'Order Food',
  viewHistory: 'Bills',
  noActiveItems: 'No open order',
  itemsCount: 'items',
  searchFoodPlaceholder: 'Search all 150+ dishes or drinks...',
  allCategories: 'All',
  add: 'Add',
  currentBill: 'Current Bill',
  emptyCartHint: 'Tap items from the menu to start a bill for this room.',
  total: 'Total',
  saveBill: 'Save Bill',
  shareWhatsApp: 'WhatsApp',
  printReceipt: 'Print / PDF',
  copyBillText: 'Copy Text',
  clearBill: 'Clear',
  viewCart: 'View Bill',
  roomLabel: 'Room',
  historyHeading: 'Room Bill History',
  historySubheading: 'Separate saved bills for each room with status, WhatsApp sharing, and print.',
  allRooms: 'All Rooms',
  noSavedBills: 'No saved bills yet. Save an order from Billing to track it here.',
  noRoomBills: 'No saved bills for this room yet.',
  markPaid: 'Mark Paid',
  markUnpaid: 'Mark Unpaid',
  paid: 'Paid',
  unpaid: 'Unpaid',
  reopenBill: 'Open',
  deleteBill: 'Delete',
  menuDataHeading: 'Menu, Backup & Settings',
  menuEditorTab: 'Edit Menu & Prices',
  backupRestoreTab: 'Backup & App',
  searchMenuPlaceholder: 'Search dish or category to edit...',
  addNewItem: 'Add Menu Item',
  resetOriginalMenu: 'Reset Original Rates',
  itemNameLabel: 'Food / Drink Name',
  categoryLabel: 'Category',
  newCategoryLabel: 'Or create new category',
  priceLabel: 'Price (₹)',
  save: 'Save',
  cancel: 'Cancel',
  confirm: 'Confirm',
  restoreOriginal: 'Reset',
  edited: 'Edited',
  backupHeading: 'Backup All Hotel Data',
  backupDescription: 'Download a single offline backup file containing all rooms, edited menu prices, active room tabs, and saved bills.',
  downloadBackup: 'Download Backup File',
  copyBackupJson: 'Copy Backup Text',
  restoreHeading: 'Restore from Backup',
  restoreDescription: 'Restore a saved JSON backup file on this or another Android phone.',
  chooseBackupFile: 'Select Backup JSON File',
  pasteBackupJson: 'Or paste backup JSON text',
  replaceAllData: 'Replace All Data',
  mergeBackupData: 'Merge with Existing',
  installApp: 'Install Android App',
  installOnIOS: 'Install on iPhone',
  offlineBanner: 'Offline Mode — All billing and edits save locally on this device.',
  languageLabel: 'Interface Language',
  billsCount: 'bills',
  openOrdersCount: 'open tabs',
};

const HI: Translations = {
  appName: 'Hotel Aries',
  subtitle: 'होटल एरीज पुष्कर · फूड एवं रूम बिलिंग',
  navRooms: 'कमरे',
  navBilling: 'बिलिंग',
  navHistory: 'बिल हिस्ट्री',
  navMenuData: 'मेनू व बैकअप',
  newBillCta: 'नया बिल',
  roomsHeading: 'होटल के कमरे',
  roomsSubheading: 'फूड ऑर्डर जोड़ने, कमरा बदलने या बिल देखने के लिए कमरा चुनें।',
  addRoom: 'नया कमरा',
  renameRoom: 'नाम बदलें',
  roomNameLabel: 'कमरा नंबर / नाम',
  roomPlaceholder: 'जैसे 110 या Suite A',
  guestName: 'गेस्ट का नाम',
  guestNamePlaceholder: 'वैकल्पिक नाम',
  guestPhone: 'गेस्ट WhatsApp नंबर',
  guestPhonePlaceholder: 'वैकल्पिक 10 अंकों का नंबर',
  runningOrder: 'चालू ऑर्डर',
  unpaidBills: 'बाकी',
  totalBilled: 'कुल बिल',
  openBilling: 'ऑर्डर जोड़ें',
  viewHistory: 'बिल देखें',
  noActiveItems: 'कोई चालू ऑर्डर नहीं',
  itemsCount: 'आइटम',
  searchFoodPlaceholder: 'खाने या पीने का सामान खोजें...',
  allCategories: 'सभी',
  add: 'जोड़ें',
  currentBill: 'वर्तमान बिल',
  emptyCartHint: 'इस कमरे का बिल बनाने के लिए मेनू से आइटम चुनें।',
  total: 'कुल राशि',
  saveBill: 'बिल Save करें',
  shareWhatsApp: 'WhatsApp भेजें',
  printReceipt: 'प्रिंट / PDF',
  copyBillText: 'कॉपी करें',
  clearBill: 'खाली करें',
  viewCart: 'बिल देखें',
  roomLabel: 'कमरा',
  historyHeading: 'कमरे के अनुसार बिल हिस्ट्री',
  historySubheading: 'हर कमरे के अलग सेव किए गए बिल, पेमेंट स्थिति और WhatsApp शेयर।',
  allRooms: 'सभी कमरे',
  noSavedBills: 'अभी कोई सेव किया गया बिल नहीं है।',
  noRoomBills: 'इस कमरे का अभी कोई बिल सेव नहीं है।',
  markPaid: 'Paid करें',
  markUnpaid: 'Unpaid करें',
  paid: 'Paid',
  unpaid: 'Unpaid',
  reopenBill: 'खोलें',
  deleteBill: 'हटाएँ',
  menuDataHeading: 'मेनू, बैकअप और सेटिंग्स',
  menuEditorTab: 'मेनू व रेट बदलें',
  backupRestoreTab: 'बैकअप व ऐप',
  searchMenuPlaceholder: 'रेट बदलने के लिए आइटम खोजें...',
  addNewItem: 'नया आइटम जोड़ें',
  resetOriginalMenu: 'मूल रेट वापस करें',
  itemNameLabel: 'खाने / पीने का नाम',
  categoryLabel: 'कैटेगरी',
  newCategoryLabel: 'या नई कैटेगरी लिखें',
  priceLabel: 'रेट (₹)',
  save: 'सेव करें',
  cancel: 'रद्द करें',
  confirm: 'पुष्टि करें',
  restoreOriginal: 'मूल रेट',
  edited: 'बदला गया',
  backupHeading: 'पूरे डेटा का बैकअप लें',
  backupDescription: 'सभी कमरे, बदले हुए मेनू रेट, चालू ऑर्डर और सेव किए गए बिल एक फ़ाइल में सेव करें।',
  downloadBackup: 'बैकअप फ़ाइल डाउनलोड करें',
  copyBackupJson: 'बैकअप टेक्स्ट कॉपी करें',
  restoreHeading: 'बैकअप से डेटा वापस लाएँ',
  restoreDescription: 'इस या किसी अन्य Android फ़ोन पर सेव की गई JSON बैकअप फ़ाइल चुनें।',
  chooseBackupFile: 'बैकअप JSON फ़ाइल चुनें',
  pasteBackupJson: 'या बैकअप JSON टेक्स्ट पेस्ट करें',
  replaceAllData: 'पूरा डेटा बदलें',
  mergeBackupData: 'पुराने डेटा में जोड़ें',
  installApp: 'Android ऐप इंस्टॉल करें',
  installOnIOS: 'iPhone पर इंस्टॉल करें',
  offlineBanner: 'ऑफ़लाइन मोड — सभी बिल और बदलाव इसी डिवाइस में सेव हो रहे हैं।',
  languageLabel: 'ऐप की भाषा',
  billsCount: 'बिल',
  openOrdersCount: 'चालू ऑर्डर',
};

export function getTranslations(lang: Language): Translations {
  return lang === 'hi' ? HI : EN;
}
