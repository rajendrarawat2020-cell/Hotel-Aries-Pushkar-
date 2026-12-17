import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  Copy,
  Download,
  Globe,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Translations } from '../data/translations';
import { HotelAriesState, Language, MenuItem, Room } from '../types/billing';
import { copyTextToClipboard, downloadJsonFile, formatDateTime, formatRupees } from '../utils/billFormat';
import {
  createBackupPayload,
  ParsedBackupPreview,
  parseAndValidateBackup,
} from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

interface MenuAndDataViewProps {
  state: HotelAriesState;
  t: Translations;
  onDeleteRoom: (roomId: string) => void;
  onUpdateMenuItem: (itemId: string, name: string, price: number) => void;
  onResetSingleMenuItem: (itemId: string) => void;
  onDeleteCustomMenuItem: (itemId: string) => void;
  onAddMenuItem: (category: string, name: string, price: number) => { ok: boolean; error?: string };
  onResetAllMenuToOriginal: () => void;
  onDeleteAllMenu: () => void;
  onRestoreReplace: (preview: ParsedBackupPreview) => void;
  onRestoreMerge: (preview: ParsedBackupPreview) => void;
  onChangeLanguage: (lang: Language) => void;
  onNotify: (message: string) => void;
}

export const MenuAndDataView: React.FC<MenuAndDataViewProps> = ({
  state,
  t,
  onDeleteRoom,
  onUpdateMenuItem,
  onResetSingleMenuItem,
  onDeleteCustomMenuItem,
  onAddMenuItem,
  onResetAllMenuToOriginal,
  onDeleteAllMenu,
  onRestoreReplace,
  onRestoreMerge,
  onChangeLanguage,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'menu' | 'backup' | 'deleteRoom'>('menu');
  const [selectedDeleteRoomId, setSelectedDeleteRoomId] = useState(state.rooms[0]?.id || '');
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);

  // Menu editor state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [newItemCategory, setNewItemCategory] = useState(state.categoriesOrder[0] || 'Indian Food');
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [addItemError, setAddItemError] = useState('');
  const [confirmResetAllOpen, setConfirmResetAllOpen] = useState(false);
  const [confirmDeleteAllMenuOpen, setConfirmDeleteAllMenuOpen] = useState(false);


  // Backup / Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [pasteJsonOpen, setPasteJsonOpen] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [restorePreview, setRestorePreview] = useState<ParsedBackupPreview | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.menu.filter((item) => {
      const catMatch = categoryFilter === 'ALL' || item.category === categoryFilter;
      if (!catMatch) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    });
  }, [state.menu, searchQuery, categoryFilter]);

  const groupedMenu = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const cat of state.categoriesOrder) {
      map.set(cat, []);
    }
    for (const item of filteredMenu) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category)!.push(item);
    }
    return Array.from(map.entries()).filter(([, items]) => items.length > 0);
  }, [filteredMenu, state.categoriesOrder]);

  const openTabsCount = useMemo(
    () => Object.values(state.drafts).filter((lines) => lines.length > 0).length,
    [state.drafts]
  );

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCategory = customCategoryInput.trim() || newItemCategory;
    const priceNum = Number(newItemPrice);
    if (!targetCategory) {
      setAddItemError('Select or enter a category.');
      return;
    }
    if (!newItemName.trim()) {
      setAddItemError('Enter a food or drink name.');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum < 0 || newItemPrice.trim() === '') {
      setAddItemError('Enter a valid price in ₹.');
      return;
    }
    const res = onAddMenuItem(targetCategory, newItemName.trim(), Math.round(priceNum));
    if (!res.ok) {
      setAddItemError(res.error || 'Could not add item.');
      return;
    }
    setNewItemName('');
    setNewItemPrice('');
    setCustomCategoryInput('');
    setAddItemError('');
    setShowAddItemModal(false);
  };

  const handleExportMenuExcel = async () => {
    const rows = state.menu.map((item) => ({ Category: item.category, 'Item Name': item.name, Price: item.price }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [{ wch: 24 }, { wch: 32 }, { wch: 12 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Menu & Prices');
    const fileName = `hotel-aries-menu-${new Date().toISOString().slice(0, 10)}.xlsx`;

    try {
      if (Capacitor.isNativePlatform()) {
        // Android WebView cannot reliably download XLSX files through the browser download API.
        // Write the workbook to the app cache, then open the native Android share/save sheet.
        const base64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Cache,
          recursive: true,
        });
        await Share.share({
          title: 'Hotel Aries Menu Excel',
          text: 'Hotel Aries menu and prices Excel file',
          files: [savedFile.uri],
          dialogTitle: 'Save or share Excel file',
        });
        onNotify('Excel file is ready. Choose Files or Drive to save it.');
        return;
      }

      // Keep the existing browser download behavior for the PWA.
      XLSX.writeFile(workbook, fileName);
      onNotify('Menu Excel file exported successfully.');
    } catch (error) {
      onNotify(error instanceof Error ? `Excel export failed: ${error.message}` : 'Excel export failed. Please try again.');
    }
  };

  const handleImportMenuExcel = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const workbook = XLSX.read(reader.result, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!sheet) throw new Error('Excel sheet is empty.');
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        if (!rows.length) throw new Error('Excel file has no menu rows.');
        let added = 0;
        let updated = 0;
        let skipped = 0;
        for (const row of rows) {
          const values = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase(), value]));
          const category = String(values.category ?? values.categories ?? '').trim();
          const name = String(values['item name'] ?? values.item ?? values.name ?? values['menu item'] ?? '').trim();
          const rawPrice = values.price ?? values.rate ?? values['selling price'];
          const price = Number(String(rawPrice).replace(/[₹,\\s]/g, ''));
          if (!category || !name || rawPrice === '' || !Number.isFinite(price) || price < 0) { skipped++; continue; }
          const existing = state.menu.find((item) => item.category.toLowerCase() === category.toLowerCase() && item.name.toLowerCase() === name.toLowerCase());
          if (existing) {
            if (existing.name !== name || existing.price !== Math.round(price)) onUpdateMenuItem(existing.id, name, Math.round(price));
            updated++;
          } else {
            const result = onAddMenuItem(category, name, Math.round(price));
            if (result.ok) added++; else skipped++;
          }
        }
        onNotify(`Excel import complete: ${added} added, ${updated} updated, ${skipped} skipped.`);
      } catch (error) {
        onNotify(error instanceof Error ? `Excel import failed: ${error.message}` : 'Excel import failed. Check the file format.');
      }
    };
    reader.onerror = () => onNotify('Could not read the selected Excel file.');
    reader.readAsArrayBuffer(file);
    event.target.value = '';
  };

  const handleDownloadBackup = () => {
    const payload = createBackupPayload(state);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(
      `hotel-aries-backup-${dateStamp}.json`,
      JSON.stringify(payload, null, 2)
    );
    onNotify(`Backup saved as hotel-aries-backup-${dateStamp}.json`);
  };

  const handleCopyBackup = async () => {
    const payload = createBackupPayload(state);
    const ok = await copyTextToClipboard(JSON.stringify(payload));
    onNotify(ok ? 'Backup JSON copied to clipboard.' : 'Could not copy backup text.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const result = parseAndValidateBackup(content);
      if (result.ok) {
        setRestorePreview(result.data);
        setRestoreError('');
      } else {
        setRestorePreview(null);
        setRestoreError(result.error);
      }
    };
    reader.onerror = () => {
      setRestorePreview(null);
      setRestoreError('Failed to read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleValidatePasted = () => {
    const result = parseAndValidateBackup(pastedJson);
    if (result.ok) {
      setRestorePreview(result.data);
      setRestoreError('');
    } else {
      setRestorePreview(null);
      setRestoreError(result.error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14221d]">
            {t.menuDataHeading}
          </h1>
          <p className="mt-1 text-sm text-[#5b6962]">
            {state.categoriesOrder.length} categories · {state.menu.length} menu items ·{' '}
            {state.rooms.length} rooms
          </p>
        </div>

        {/* Clean Segmented Sub-Tab Control */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#e7ede9] self-start sm:self-auto"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'menu'}
            onClick={() => setSubTab('menu')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'menu'
                ? 'bg-white text-[#173b32] shadow-xs'
                : 'text-[#5b6962] hover:text-[#14221d]'
            }`}
          >
            Edit Menu &amp; Prices
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'backup'}
            onClick={() => setSubTab('backup')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'backup'
                ? 'bg-white text-[#173b32] shadow-xs'
                : 'text-[#5b6962] hover:text-[#14221d]'
            }`}
          >
            Backup &amp; App
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'deleteRoom'} onClick={() => setSubTab('deleteRoom')} className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${subTab === 'deleteRoom' ? 'bg-white text-[#173b32] shadow-xs' : 'text-[#5b6962] hover:text-[#14221d]'}`}>
            Delete Room
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: EDITABLE MENU & PRICES */}
      {subTab === 'menu' && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white border border-[#dfe5e0] p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="relative md:col-span-5">
                <Search className="w-4 h-4 text-[#5b6962] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchMenuPlaceholder}
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm text-[#14221d] focus:outline-none focus:bg-white focus:border-[#173b32]"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter menu category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm text-[#14221d] focus:outline-none focus:bg-white focus:border-[#173b32]"
                >
                  <option value="ALL">
                    {t.allCategories} ({state.categoriesOrder.length})
                  </option>
                  {state.categoriesOrder.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4 flex items-center gap-2 justify-end flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddItemModal(true);
                    setAddItemError('');
                  }}
                  className="flex-1 md:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[#173b32] text-white text-xs font-semibold hover:bg-[#112c25] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {t.addNewItem}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetAllOpen(true)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-medium text-[#5b6962] hover:bg-[#f5f6f2] hover:text-[#14221d] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.resetOriginalMenu}
                </button>
              </div>
            </div>
          </section>

          {/* Grouped Editable Menu Lists */}
          {groupedMenu.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#dfe5e0] p-10 text-center text-sm text-[#5b6962]">
              No menu items match your filter.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedMenu.map(([category, items]) => (
                <section
                  key={category}
                  className="rounded-2xl bg-white border border-[#dfe5e0] overflow-hidden"
                >
                  <div className="px-4 sm:px-5 py-3 bg-[#f5f6f2] border-b border-[#dfe5e0] flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#14221d]">{category}</h2>
                    <span className="text-xs font-mono text-[#5b6962] tabular-nums">
                      {items.length} {t.itemsCount}
                    </span>
                  </div>

                  <div className="divide-y divide-[#edf0ed]">
                    {items.map((item) => {
                      const isModified =
                        item.isOriginal &&
                        (item.price !== item.originalPrice || item.name !== item.originalName);

                      return (
                        <div
                          key={item.id}
                          className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4"
                        >
                          <div className="flex-1 min-w-0">
                            <input
                              type="text"
                              aria-label={`Dish name for ${item.name}`}
                              value={item.name}
                              onChange={(e) =>
                                onUpdateMenuItem(item.id, e.target.value, item.price)
                              }
                              className="w-full min-h-[42px] px-3 rounded-xl border border-transparent hover:border-[#dfe5e0] focus:border-[#173b32] focus:bg-white bg-transparent text-sm font-medium text-[#14221d] focus:outline-none transition-colors"
                            />
                            {isModified && item.originalPrice !== undefined && (
                              <p className="px-3 text-xs text-[#b88b3b]">
                                {t.edited} · Original: {item.originalName} (₹
                                {formatRupees(item.originalPrice)})
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 pl-3 sm:pl-0">
                            <div className="relative w-28 shrink-0">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#5b6962]">
                                ₹
                              </span>
                              <input
                                type="number"
                                min={0}
                                aria-label={`Price for ${item.name}`}
                                value={item.price}
                                onChange={(e) => {
                                  const nextPrice = Math.max(0, Number(e.target.value) || 0);
                                  onUpdateMenuItem(item.id, item.name, nextPrice);
                                }}
                                className="w-full min-h-[42px] pl-7 pr-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] focus:bg-white focus:border-[#173b32] font-mono text-sm font-semibold text-right tabular-nums text-[#14221d] focus:outline-none"
                              />
                            </div>

                            {isModified && (
                              <button
                                type="button"
                                onClick={() => onResetSingleMenuItem(item.id)}
                                title="Restore original name and rate"
                                className="min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] bg-white text-xs font-medium text-[#173b32] hover:bg-[#edf3ef] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                {t.restoreOriginal}
                              </button>
                            )}


                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: BACKUP, RESTORE, INSTALL & LANGUAGE */}
      {subTab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Export / Backup Card */}
          <section className="rounded-2xl bg-white border border-[#dfe5e0] p-5 sm:p-6 flex flex-col justify-between space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#14221d]">{t.backupHeading}</h2>
              <p className="mt-1.5 text-sm text-[#5b6962] leading-relaxed">
                {t.backupDescription}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <input ref={excelInputRef} type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={handleImportMenuExcel} className="hidden" />
                <button type="button" onClick={() => excelInputRef.current?.click()} className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-semibold text-[#173b32] hover:bg-[#edf3ef] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />Import Menu
                </button>
                <button type="button" onClick={handleExportMenuExcel} className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] bg-white text-xs font-semibold text-[#173b32] hover:bg-[#edf3ef] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <Download className="w-3.5 h-3.5" />Export Menu
                </button>
                <button type="button" onClick={() => setConfirmDeleteAllMenuOpen(true)} className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#f2cbc5] bg-[#fff5f4] text-xs font-semibold text-[#a32d20] hover:bg-[#ffe8e5] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <Trash2 className="w-3.5 h-3.5" />Delete Menu
                </button>
              </div>

              <div className="mt-4 pt-4 border-t border-[#edf0ed] grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#5b6962]">{t.navRooms}</span>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#14221d] tabular-nums">
                    {state.rooms.length}
                  </p>
                </div>
                <div>
                  <span className="text-[#5b6962]">Menu Items</span>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#14221d] tabular-nums">
                    {state.menu.length}
                  </p>
                </div>
                <div>
                  <span className="text-[#5b6962]">Saved Bills</span>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#173b32] tabular-nums">
                    {state.bills.length}
                  </p>
                </div>
                <div>
                  <span className="text-[#5b6962]">{t.openOrdersCount}</span>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#b88b3b] tabular-nums">
                    {openTabsCount}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#173b32] text-white text-sm font-semibold hover:bg-[#112c25] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {t.downloadBackup}
              </button>
              <button
                type="button"
                onClick={handleCopyBackup}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm font-medium text-[#14221d] hover:bg-[#edf3ef] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4 text-[#5b6962]" />
                {t.copyBackupJson}
              </button>
            </div>
          </section>

          {/* Restore Card */}
          <section className="rounded-2xl bg-white border border-[#dfe5e0] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#14221d]">{t.restoreHeading}</h2>
              <p className="mt-1.5 text-sm text-[#5b6962] leading-relaxed">
                {t.restoreDescription}
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#173b32] bg-white text-[#173b32] text-sm font-semibold hover:bg-[#edf3ef] inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                {t.chooseBackupFile}
              </button>

              <button
                type="button"
                onClick={() => setPasteJsonOpen((v) => !v)}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-xs font-medium text-[#14221d] hover:bg-[#edf3ef] whitespace-nowrap"
              >
                {t.pasteBackupJson}
              </button>
            </div>

            {pasteJsonOpen && (
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={pastedJson}
                  onChange={(e) => setPastedJson(e.target.value)}
                  placeholder='{"app":"Hotel Aries Food Billing", ...}'
                  className="w-full p-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] font-mono text-xs text-[#14221d] focus:outline-none focus:bg-white focus:border-[#173b32]"
                />
                <button
                  type="button"
                  onClick={handleValidatePasted}
                  className="min-h-[42px] px-4 rounded-xl bg-[#173b32] text-white text-xs font-semibold hover:bg-[#112c25]"
                >
                  Validate Backup Text
                </button>
              </div>
            )}

            {restoreError && (
              <p className="text-xs font-medium text-[#a32d20]">{restoreError}</p>
            )}

            {restorePreview && (
              <div className="pt-4 border-t border-[#dfe5e0] space-y-3">
                <p className="text-xs font-semibold text-[#173b32]">
                  Backup Verified · {formatDateTime(restorePreview.exportedAt)}
                </p>
                <p className="text-xs text-[#5b6962] tabular-nums">
                  {restorePreview.roomCount} rooms · {restorePreview.menuItemCount} menu items ·{' '}
                  {restorePreview.billCount} saved bills · {restorePreview.draftRoomsCount} open tabs
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreMerge(restorePreview);
                      setRestorePreview(null);
                      setPastedJson('');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#173b32] text-white text-xs font-semibold hover:bg-[#112c25] whitespace-nowrap"
                  >
                    {t.mergeBackupData}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReplaceOpen(true)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#f2cbc5] bg-[#fff5f4] text-xs font-semibold text-[#a32d20] hover:bg-[#ffe8e5] whitespace-nowrap"
                  >
                    {t.replaceAllData}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Android App Install & Language Card */}
          <section className="lg:col-span-2 rounded-2xl bg-white border border-[#dfe5e0] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <h2 className="text-base font-bold text-[#14221d]">
                Android App &amp; {t.languageLabel}
              </h2>
              <p className="text-xs text-[#5b6962] max-w-xl">
                Install Hotel Aries Food Billing onto your Android home screen for instant full-screen offline billing at reception or dining tables.
              </p>
              <div className="pt-1">
                <PWAInstallButton t={t} />
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              <Globe className="w-4 h-4 text-[#5b6962]" />
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#e7ede9]">
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    state.language === 'en'
                      ? 'bg-white text-[#173b32] shadow-xs'
                      : 'text-[#5b6962] hover:text-[#14221d]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('hi')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    state.language === 'hi'
                      ? 'bg-white text-[#173b32] shadow-xs'
                      : 'text-[#5b6962] hover:text-[#14221d]'
                  }`}
                >
                  हिंदी
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {subTab === 'deleteRoom' && (
        <section className="max-w-2xl rounded-2xl bg-white border border-[#dfe5e0] p-5 sm:p-6 space-y-4">
          <div><h2 className="text-lg font-bold text-[#a32d20]">Delete Room</h2><p className="mt-1 text-sm text-[#5b6962]">Room aur uska unsaved running order delete hoga. Saved bills History mein safe rahenge.</p></div>
          {state.rooms.length === 0 ? <p className="text-sm text-[#5b6962]">No rooms available to delete.</p> : <>
            <label htmlFor="delete-room-select" className="block text-xs font-semibold text-[#5b6962]">Select Room</label>
            <select id="delete-room-select" value={state.rooms.some((room) => room.id === selectedDeleteRoomId) ? selectedDeleteRoomId : state.rooms[0].id} onChange={(e) => setSelectedDeleteRoomId(e.target.value)} className="w-full min-h-[46px] px-3 rounded-xl border border-[#dfe5e0] bg-white text-sm">{state.rooms.map((room) => <option key={room.id} value={room.id}>Room {room.name}{room.guestName ? ' · ' + room.guestName : ''}</option>)}</select>
            <button type="button" onClick={() => setDeletingRoom(state.rooms.find((room) => room.id === selectedDeleteRoomId) || state.rooms[0])} className="min-h-[44px] px-5 rounded-xl bg-[#fff5f4] border border-[#f2cbc5] text-[#a32d20] text-sm font-semibold inline-flex items-center gap-2"><Trash2 className="w-4 h-4" />Delete Selected Room</button>
          </>}
        </section>
      )}
      <ConfirmDialog open={Boolean(deletingRoom)} title={`Delete Room ${deletingRoom?.name || ''}?`} description={`Delete Room ${deletingRoom?.name || ''} and its unsaved running order? Saved bills for this room will remain in History. This cannot be undone.`} confirmLabel="Delete Room" cancelLabel={t.cancel} destructive onConfirm={() => { if (deletingRoom) onDeleteRoom(deletingRoom.id); setDeletingRoom(null); }} onCancel={() => setDeletingRoom(null)} />


      {/* Add Menu Item Modal */}
      {showAddItemModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddItemSubmit}
            className="w-full max-w-md rounded-2xl bg-white border border-[#dfe5e0] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#14221d]">{t.addNewItem}</h3>
              <button
                type="button"
                onClick={() => setShowAddItemModal(false)}
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#5b6962] hover:bg-[#edf3ef]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="new-item-cat" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.categoryLabel}
              </label>
              <select
                id="new-item-cat"
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm text-[#14221d]"
              >
                {state.categoriesOrder.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-item-custom-cat" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.newCategoryLabel}
              </label>
              <input
                id="new-item-custom-cat"
                type="text"
                value={customCategoryInput}
                onChange={(e) => setCustomCategoryInput(e.target.value)}
                placeholder="Optional new category name"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-white text-sm text-[#14221d]"
              />
            </div>

            <div>
              <label htmlFor="new-item-name" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.itemNameLabel}
              </label>
              <input
                id="new-item-name"
                type="text"
                value={newItemName}
                onChange={(e) => {
                  setNewItemName(e.target.value);
                  setAddItemError('');
                }}
                placeholder="e.g. Paneer Tikka"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-white text-sm text-[#14221d]"
              />
            </div>

            <div>
              <label htmlFor="new-item-price" className="block text-xs font-medium text-[#5b6962] mb-1">
                {t.priceLabel}
              </label>
              <input
                id="new-item-price"
                type="number"
                min={0}
                value={newItemPrice}
                onChange={(e) => {
                  setNewItemPrice(e.target.value);
                  setAddItemError('');
                }}
                placeholder="220"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#dfe5e0] bg-white font-mono text-sm text-[#14221d]"
              />
            </div>

            {addItemError && <p className="text-xs font-medium text-[#a32d20]">{addItemError}</p>}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAddItemModal(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#dfe5e0] text-sm font-medium text-[#14221d]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#173b32] text-white text-sm font-semibold hover:bg-[#112c25]"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteAllMenuOpen}
        title="Delete Entire Menu?"
        description="This will remove every menu item and category from the current menu. Rooms, active room orders, and saved bills in History will remain unchanged. You can import a menu from Excel or restore the original menu later."
        confirmLabel="Delete Entire Menu"
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          onDeleteAllMenu();
          setConfirmDeleteAllMenuOpen(false);
        }}
        onCancel={() => setConfirmDeleteAllMenuOpen(false)}
      />

      <ConfirmDialog
        open={confirmResetAllOpen}
        title={t.resetOriginalMenu}
        description="Restore all 17 categories and 150 original Hotel Aries Pushkar menu names and prices? Any custom items you added will remain intact."
        confirmLabel={t.resetOriginalMenu}
        cancelLabel={t.cancel}
        onConfirm={() => {
          onResetAllMenuToOriginal();
          setConfirmResetAllOpen(false);
        }}
        onCancel={() => setConfirmResetAllOpen(false)}
      />

      <ConfirmDialog
        open={confirmReplaceOpen}
        title={t.replaceAllData}
        description="Replace all current rooms, menu prices, active tabs, and saved bills on this device with the selected backup file?"
        confirmLabel={t.replaceAllData}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (restorePreview) {
            onRestoreReplace(restorePreview);
            setRestorePreview(null);
            setPastedJson('');
          }
          setConfirmReplaceOpen(false);
        }}
        onCancel={() => setConfirmReplaceOpen(false)}
      />
    </div>
  );
};
