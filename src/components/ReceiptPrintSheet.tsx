import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Download,
  Loader2,
  Printer,
  Settings2,
  Wifi,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  getOrderDiscountSummary,
  type Order,
  type Restaurant,
} from '../types';
import { getStatusLabel, t } from '../i18n';
import { BottomSheet } from './BottomSheet';
import {
  createSampleTestOrder,
  formatReceiptDateTime,
  printOrderToThermalNetwork,
  renderReceiptToCanvas,
  type ThermalConnectionMode,
  type ThermalEscPosFormat,
  type ThermalPaperWidth,
  type ThermalPrinterSettings,
} from '../utils/thermalPrint';

interface ReceiptPrintSheetProps {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  order: Order | null;
  initialTab?: 'preview' | 'setup';
  settings: ThermalPrinterSettings;
  onChangeSettings: (next: ThermalPrinterSettings) => void;
}

const CONNECTION_OPTIONS: Array<{
  id: ThermalConnectionMode;
  title: string;
  desc: string;
}> = [
  {
    id: 'system',
    title: 'Wi-Fi / LAN System Print',
    desc: 'Uses your phone/PC print dialog (Android Print Service, RawBT, iOS AirPrint, Windows/Mac LAN printer).',
  },
  {
    id: 'rawbt_ws',
    title: 'Android RawBT (Silent Wi-Fi / LAN)',
    desc: 'Sends ESC/POS directly via ws://localhost:40213 with Myanmar/Thai graphic rendering and zero popups.',
  },
  {
    id: 'epson_epos',
    title: 'Epson Wi-Fi / LAN (ePOS-Print)',
    desc: 'Direct network print to Epson TM Wi-Fi/Ethernet printers at your printer LAN IP.',
  },
  {
    id: 'http_bridge',
    title: 'LAN Print Bridge (IP : 9100)',
    desc: 'Sends raw ESC/POS + Printer IP/Port to a local LAN print relay service on your shop computer.',
  },
];

export function ReceiptPrintSheet({
  open,
  onClose,
  restaurant,
  order,
  initialTab = 'preview',
  settings,
  onChangeSettings,
}: ReceiptPrintSheetProps) {
  const [sheetTab, setSheetTab] = useState<'preview' | 'setup'>(
    order ? initialTab : 'setup'
  );
  const [printing, setPrinting] = useState(false);
  const [savingPng, setSavingPng] = useState(false);
  const [printStatus, setPrintStatus] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);
  const [systemPrintOrder, setSystemPrintOrder] = useState<Order | null>(null);
  const dynamicPageStyleRef = useRef<HTMLStyleElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSheetTab(order ? initialTab : 'setup');
    setPrintStatus(null);
    setPrintError(null);
  }, [open, order?.id, initialTab]);

  useEffect(() => {
    const onAfterPrint = () => {
      if (dynamicPageStyleRef.current) {
        dynamicPageStyleRef.current.remove();
        dynamicPageStyleRef.current = null;
      }
      setSystemPrintOrder(null);
      setPrinting(false);
    };
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('afterprint', onAfterPrint);
      if (dynamicPageStyleRef.current) {
        dynamicPageStyleRef.current.remove();
        dynamicPageStyleRef.current = null;
      }
    };
  }, []);

  const targetOrder = useMemo(
    () => order || createSampleTestOrder(restaurant),
    [order, restaurant]
  );

  const activeConnectionMeta =
    CONNECTION_OPTIONS.find((opt) => opt.id === settings.connectionMode) ||
    CONNECTION_OPTIONS[0];

  function updateSetting<K extends keyof ThermalPrinterSettings>(
    key: K,
    value: ThermalPrinterSettings[K]
  ) {
    setPrintError(null);
    setPrintStatus(null);
    onChangeSettings({ ...settings, [key]: value });
  }

  function triggerSystemPrint(receiptOrder: Order) {
    if (dynamicPageStyleRef.current) {
      dynamicPageStyleRef.current.remove();
      dynamicPageStyleRef.current = null;
    }
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-thermal-page', 'true');
    const pageWidth = settings.paperWidth === '58mm' ? '58mm' : '80mm';
    styleEl.textContent = `@page { size: ${pageWidth} auto; margin: 2mm; }`;
    document.head.appendChild(styleEl);
    dynamicPageStyleRef.current = styleEl;

    setSystemPrintOrder(receiptOrder);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        try {
          window.print();
          setPrintStatus(
            `Opened Wi-Fi / LAN system print (${settings.paperWidth} thermal layout).`
          );
        } catch (err) {
          setPrintError(
            err instanceof Error ? err.message : 'Could not open system print dialog.'
          );
          if (dynamicPageStyleRef.current) {
            dynamicPageStyleRef.current.remove();
            dynamicPageStyleRef.current = null;
          }
          setSystemPrintOrder(null);
        } finally {
          setPrinting(false);
        }
      });
    });
  }

  async function handlePrint(receiptOrder: Order) {
    if (printing) return;
    setPrinting(true);
    setPrintError(null);
    setPrintStatus(null);

    if (settings.connectionMode === 'system') {
      triggerSystemPrint(receiptOrder);
      return;
    }

    try {
      const msg = await printOrderToThermalNetwork(restaurant, receiptOrder, settings);
      setPrintStatus(msg);
    } catch (err) {
      setPrintError(
        err instanceof Error ? err.message : 'Failed to send print job to printer.'
      );
    } finally {
      setPrinting(false);
    }
  }

  function handleSaveReceiptPng(receiptOrder: Order) {
    if (savingPng) return;
    setSavingPng(true);
    setPrintError(null);
    try {
      const canvas = renderReceiptToCanvas(restaurant, receiptOrder, settings);
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `voucher-${receiptOrder.orderNumber || 'receipt'}-${settings.paperWidth}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setPrintStatus('Saved crisp thermal voucher PNG image.');
    } catch (err) {
      setPrintError(
        err instanceof Error ? err.message : 'Could not export voucher PNG.'
      );
    } finally {
      setSavingPng(false);
    }
  }

  function renderThermalVoucherMarkup(receiptOrder: Order, forPrint = false) {
    const is58 = settings.paperWidth === '58mm';
    const totalItemsQty = receiptOrder.items.reduce((sum, item) => sum + item.quantity, 0);
    const widthClass = forPrint
      ? is58
        ? 'w-[54mm] mx-auto px-1 py-1 text-[10px]'
        : 'w-[74mm] mx-auto px-1.5 py-1 text-[11px]'
      : is58
        ? 'w-full max-w-[270px] mx-auto px-4 py-4 text-[11px]'
        : 'w-full max-w-[340px] mx-auto px-5 py-5 text-xs';

    return (
      <div
        className={`bg-white text-[#0B0D11] leading-snug ${widthClass} ${
          forPrint
            ? 'font-sans'
            : 'rounded-xl border border-[#D8D4CA] shadow-[0_8px_28px_rgba(11,13,17,0.14)]'
        }`}
      >
        {/* Header */}
        <div className="text-center space-y-0.5 pb-2.5 border-b-2 border-[#0B0D11]">
          <p className={`${is58 ? 'text-sm' : 'text-base'} font-extrabold tracking-tight text-[#0B0D11]`}>
            {restaurant.name}
          </p>
          {(restaurant.cuisine || restaurant.city) && (
            <p className="text-[10px] text-[#33363F]">
              {[restaurant.cuisine, restaurant.city].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>

        {/* Meta */}
        <div className="py-2 space-y-1 border-b border-dashed border-[#6B707B]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A4E59]">Receipt No</span>
            <span className="font-mono font-bold tabular-nums">{receiptOrder.orderNumber}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A4E59]">Table</span>
            <span className="font-mono font-bold tabular-nums">{receiptOrder.tableCode}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A4E59]">Status</span>
            <span className="font-mono font-bold uppercase">
              {getStatusLabel(receiptOrder.status)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#4A4E59]">Date</span>
            <span className="font-mono text-[10px] tabular-nums text-right">
              {formatReceiptDateTime(receiptOrder)}
            </span>
          </div>
          {receiptOrder.guestLabel?.trim() && (
            <div className="flex items-start justify-between gap-2">
              <span className="text-[#4A4E59] shrink-0">Guest</span>
              <span className="font-semibold text-right break-words">
                {receiptOrder.guestLabel.trim()}
              </span>
            </div>
          )}
        </div>

        {/* Column Header */}
        <div className="py-1.5 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider border-b border-dashed border-[#6B707B]">
          <span>Item</span>
          <span>Amount</span>
        </div>

        {/* Line Items */}
        <div className="py-2 space-y-1.5">
          {receiptOrder.items.map((item, idx) => {
            const hasItemPromo =
              typeof item.originalPrice === 'number' && item.originalPrice > item.price;
            return (
              <div key={`${item.itemId}-${idx}`} className="space-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold break-words min-w-0">
                    {item.quantity}× {item.name}
                  </span>
                  <span className="font-mono font-bold tabular-nums whitespace-nowrap shrink-0">
                    {formatCurrency(item.price * item.quantity, receiptOrder.currency)}
                  </span>
                </div>
                {(item.quantity > 1 || hasItemPromo) && (
                  <p className="font-mono text-[10px] text-[#4A4E59] pl-3">
                    @ {formatCurrency(item.price, receiptOrder.currency)}
                    {hasItemPromo && item.originalPrice !== undefined && (
                      <span className="line-through ml-1.5 opacity-75">
                        {formatCurrency(item.originalPrice, receiptOrder.currency)}
                      </span>
                    )}
                  </p>
                )}
                {settings.showItemNotes && item.note?.trim() && (
                  <p className="text-[10px] text-[#2A2D35] pl-3 italic break-words">
                    Note: {item.note.trim()}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {settings.showItemNotes && receiptOrder.note?.trim() && (
          <div className="py-1.5 border-t border-dashed border-[#6B707B] text-[10px] text-[#141720] break-words">
            <span className="font-bold">Order Note:</span> {receiptOrder.note.trim()}
          </div>
        )}

        {/* Total */}
        {(() => {
          const { originalSubtotal, discountTotal, hasDiscount } =
            getOrderDiscountSummary(receiptOrder);
          return (
            <div className="pt-2 pb-2 border-t-2 border-b border-[#0B0D11] space-y-1">
              <div className="flex items-center justify-between text-[10px] text-[#33363F]">
                <span>Items</span>
                <span className="font-mono font-semibold tabular-nums">{totalItemsQty}</span>
              </div>
              {hasDiscount && (
                <>
                  <div className="flex items-center justify-between text-[10px] text-[#33363F]">
                    <span>Subtotal</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(originalSubtotal, receiptOrder.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#0B0D11]">
                    <span>Promo Discount</span>
                    <span className="font-mono font-bold tabular-nums">
                      -{formatCurrency(discountTotal, receiptOrder.currency)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className={`${is58 ? 'text-xs' : 'text-sm'} font-extrabold tracking-tight`}>
                  TOTAL
                </span>
                <span className={`${is58 ? 'text-sm' : 'text-base'} font-mono font-extrabold tabular-nums`}>
                  {formatCurrency(receiptOrder.totalAmount, receiptOrder.currency)}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Footer */}
        <div className="pt-2.5 text-center space-y-1">
          {settings.footerText.trim() && (
            <p className="text-[11px] font-semibold text-[#0B0D11] break-words">
              {settings.footerText.trim()}
            </p>
          )}
          <p className="font-mono text-[9px] text-[#555A66]">Table Tap POS</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel="Thermal Receipt Printer"
      >
        {/* Header */}
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate">
                {order ? `Voucher · ${order.orderNumber}` : 'Wi-Fi / LAN Thermal Printer'}
              </h3>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                {settings.paperWidth} roll · {activeConnectionMeta.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label={t.close}
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-3 pb-1 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-xl">
            <button
              type="button"
              onClick={() => setSheetTab('preview')}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                sheetTab === 'preview'
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                  : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              <Printer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{order ? 'Voucher Preview' : 'Test Preview'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSheetTab('setup')}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                sheetTab === 'setup'
                  ? 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] shadow-xs'
                  : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Wi-Fi / LAN Setup</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 py-3.5 overflow-y-auto overscroll-contain space-y-3.5 flex-1">
          {printError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
              {printError}
            </div>
          )}

          {printStatus && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{printStatus}</span>
            </div>
          )}

          {sheetTab === 'preview' ? (
            <div className="space-y-3.5">
              {/* Quick Paper & Copies Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mr-1">
                    Paper:
                  </span>
                  {(['80mm', '58mm'] as ThermalPaperWidth[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => updateSetting('paperWidth', w)}
                      className={`h-7 px-2.5 rounded-lg font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                        settings.paperWidth === w
                          ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                          : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>

                {settings.connectionMode !== 'system' && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mr-0.5">
                      Copies:
                    </span>
                    {([1, 2] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateSetting('copies', c)}
                        className={`h-7 px-2 rounded-lg font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                          settings.copies === c
                            ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                            : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        {c}×
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Receipt Paper Preview */}
              <div className="py-3 px-2 rounded-2xl bg-[#ECEAE3]/70 dark:bg-[#0B0D11]/80 border border-[#E5E3DC] dark:border-white/[0.06]">
                {renderThermalVoucherMarkup(targetOrder, false)}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Connection Mode Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
                  Wi-Fi / LAN Printer Connection Mode
                </label>
                <div className="space-y-2">
                  {CONNECTION_OPTIONS.map((opt) => {
                    const selected = settings.connectionMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSetting('connectionMode', opt.id)}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-500/10 border-amber-500/55 dark:border-amber-400/55'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
                            <Wifi
                              className={`w-3.5 h-3.5 shrink-0 ${
                                selected
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[#7C808B]'
                              }`}
                            />
                            <span>{opt.title}</span>
                          </span>
                          {selected && (
                            <span className="w-5 h-5 rounded-full bg-amber-500 text-[#0B0D11] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[2.5]" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-1 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Network Fields when Network / Bridge mode selected */}
              {(settings.connectionMode === 'epson_epos' ||
                settings.connectionMode === 'http_bridge') && (
                <div className="p-3.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                        Printer LAN IP Address
                      </label>
                      <input
                        type="text"
                        value={settings.printerIp}
                        onChange={(e) => updateSetting('printerIp', e.target.value)}
                        placeholder="192.168.1.100"
                        className="w-full h-10 px-3 font-mono text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                        Port
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        value={settings.printerPort}
                        onChange={(e) =>
                          updateSetting(
                            'printerPort',
                            Math.max(1, Math.min(65535, Number(e.target.value) || 9100))
                          )
                        }
                        className="w-full h-10 px-3 font-mono text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {settings.connectionMode === 'http_bridge' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                        Local LAN Bridge Endpoint URL
                      </label>
                      <input
                        type="url"
                        value={settings.bridgeUrl}
                        onChange={(e) => updateSetting('bridgeUrl', e.target.value)}
                        placeholder="http://localhost:9100/print"
                        className="w-full h-10 px-3 font-mono text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Paper Width & ESC/POS Encoding */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
                    Thermal Roll Width
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: '80mm', label: '80mm (POS)' },
                        { id: '58mm', label: '58mm (Mini)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSetting('paperWidth', opt.id)}
                        className={`h-9 px-2.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                          settings.paperWidth === opt.id
                            ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-transparent'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {settings.connectionMode !== 'system' &&
                  settings.connectionMode !== 'epson_epos' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1.5">
                        ESC/POS Rendering
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'raster', label: 'Graphic (MM/TH)' },
                            { id: 'text', label: 'Plain Text' },
                          ] as Array<{ id: ThermalEscPosFormat; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateSetting('escposFormat', opt.id)}
                            className={`h-9 px-2 text-[11px] font-bold rounded-xl border transition-colors cursor-pointer ${
                              settings.escposFormat === opt.id
                                ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-transparent'
                                : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {/* Footer Note */}
              <div>
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                  Voucher Footer Message
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={settings.footerText}
                  onChange={(e) => updateSetting('footerText', e.target.value)}
                  placeholder="Thank you for dining with us!"
                  className="w-full h-10 px-3 text-xs bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Switches */}
              <div className="bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl divide-y divide-[#E5E3DC] dark:divide-white/[0.06]">
                <label className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs font-medium text-[#141720] dark:text-[#F5F3EE]">
                    Show Dish &amp; Order Notes on Receipt
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.showItemNotes}
                    onChange={(e) => updateSetting('showItemNotes', e.target.checked)}
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                </label>

                {settings.connectionMode !== 'system' && (
                  <>
                    <label className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
                      <span className="text-xs font-medium text-[#141720] dark:text-[#F5F3EE]">
                        Auto-Cut Paper After Printing
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.autoCut}
                        onChange={(e) => updateSetting('autoCut', e.target.checked)}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </label>
                    <label className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
                      <span className="text-xs font-medium text-[#141720] dark:text-[#F5F3EE]">
                        Open Cash Drawer on Print
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.openDrawer}
                        onChange={(e) => updateSetting('openDrawer', e.target.checked)}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </label>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            disabled={savingPng}
            onClick={() => handleSaveReceiptPng(targetOrder)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Save PNG</span>
          </button>

          <button
            type="button"
            disabled={printing}
            onClick={() => void handlePrint(targetOrder)}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer whitespace-nowrap"
          >
            {printing ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Printer className="w-4 h-4 shrink-0" />
            )}
            <span>
              {printing
                ? 'Printing...'
                : order && sheetTab === 'preview'
                  ? 'Print Voucher'
                  : 'Test Print Voucher'}
            </span>
          </button>
        </div>
      </BottomSheet>

      {/* Dedicated Hidden Print Container for Browser/OS Wi-Fi & LAN Thermal Printing */}
      {systemPrintOrder &&
        createPortal(
          <div className="receipt-print-area hidden print:block">
            {renderThermalVoucherMarkup(systemPrintOrder, true)}
          </div>,
          document.body
        )}
    </>
  );
}
