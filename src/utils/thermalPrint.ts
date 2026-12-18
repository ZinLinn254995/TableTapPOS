import {
  formatCurrency,
  getOrderDiscountSummary,
  type Order,
  type Restaurant,
} from '../types';
import { getStatusLabel } from '../i18n';

export type ThermalPaperWidth = '80mm' | '58mm';
export type ThermalConnectionMode = 'system' | 'http_bridge' | 'epson_epos' | 'rawbt_ws';
export type ThermalEscPosFormat = 'raster' | 'text';

export interface ThermalPrinterSettings {
  paperWidth: ThermalPaperWidth;
  connectionMode: ThermalConnectionMode;
  printerIp: string;
  printerPort: number;
  bridgeUrl: string;
  escposFormat: ThermalEscPosFormat;
  copies: 1 | 2;
  autoCut: boolean;
  openDrawer: boolean;
  showItemNotes: boolean;
  footerText: string;
}

export const DEFAULT_THERMAL_PRINTER_SETTINGS: ThermalPrinterSettings = {
  paperWidth: '80mm',
  connectionMode: 'system',
  printerIp: '192.168.1.100',
  printerPort: 9100,
  bridgeUrl: 'http://localhost:9100/print',
  escposFormat: 'raster',
  copies: 1,
  autoCut: true,
  openDrawer: false,
  showItemNotes: true,
  footerText: 'Thank you for dining with us!',
};

const STORAGE_KEY_PREFIX = 'tabletap_thermal_printer_';
const STORAGE_KEY_GLOBAL = 'tabletap_thermal_printer_default';

export function loadThermalPrinterSettings(restaurantId?: string): ThermalPrinterSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_THERMAL_PRINTER_SETTINGS;
  }
  try {
    const raw =
      (restaurantId && window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${restaurantId}`)) ||
      window.localStorage.getItem(STORAGE_KEY_GLOBAL);
    if (!raw) return DEFAULT_THERMAL_PRINTER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ThermalPrinterSettings>;
    const portNum = Number(parsed.printerPort);
    return {
      paperWidth: parsed.paperWidth === '58mm' ? '58mm' : '80mm',
      connectionMode:
        parsed.connectionMode === 'http_bridge' ||
        parsed.connectionMode === 'epson_epos' ||
        parsed.connectionMode === 'rawbt_ws'
          ? parsed.connectionMode
          : 'system',
      printerIp:
        typeof parsed.printerIp === 'string' && parsed.printerIp.trim()
          ? parsed.printerIp.trim()
          : DEFAULT_THERMAL_PRINTER_SETTINGS.printerIp,
      printerPort:
        Number.isFinite(portNum) && portNum >= 1 && portNum <= 65535
          ? Math.round(portNum)
          : DEFAULT_THERMAL_PRINTER_SETTINGS.printerPort,
      bridgeUrl:
        typeof parsed.bridgeUrl === 'string' && parsed.bridgeUrl.trim()
          ? parsed.bridgeUrl.trim()
          : DEFAULT_THERMAL_PRINTER_SETTINGS.bridgeUrl,
      escposFormat: parsed.escposFormat === 'text' ? 'text' : 'raster',
      copies: parsed.copies === 2 ? 2 : 1,
      autoCut: typeof parsed.autoCut === 'boolean' ? parsed.autoCut : true,
      openDrawer: typeof parsed.openDrawer === 'boolean' ? parsed.openDrawer : false,
      showItemNotes: typeof parsed.showItemNotes === 'boolean' ? parsed.showItemNotes : true,
      footerText:
        typeof parsed.footerText === 'string'
          ? parsed.footerText.slice(0, 120)
          : DEFAULT_THERMAL_PRINTER_SETTINGS.footerText,
    };
  } catch {
    return DEFAULT_THERMAL_PRINTER_SETTINGS;
  }
}

export function saveThermalPrinterSettings(
  settings: ThermalPrinterSettings,
  restaurantId?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(settings);
    if (restaurantId) {
      window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${restaurantId}`, serialized);
    }
    window.localStorage.setItem(STORAGE_KEY_GLOBAL, serialized);
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

export function formatReceiptDateTime(order: Order): string {
  const date =
    order.createdAt && typeof order.createdAt.toDate === 'function'
      ? order.createdAt.toDate()
      : new Date();
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = text.replace(/\r\n/g, '\n');
  const paragraphs = clean.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = '';
      }

      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        let chunk = '';
        for (const ch of Array.from(word)) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [''];
}

export function renderReceiptToCanvas(
  restaurant: Restaurant,
  order: Order,
  settings: ThermalPrinterSettings
): HTMLCanvasElement {
  const is58 = settings.paperWidth === '58mm';
  const width = is58 ? 384 : 576;
  const padX = is58 ? 14 : 22;
  const innerWidth = width - padX * 2;
  const sansFont =
    '"Plus Jakarta Sans", "Pyidaungsu", "Myanmar Text", "Sukhumvit Set", "Thonburi", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Could not initialize receipt canvas.');
  }

  const titleSize = is58 ? 24 : 30;
  const subSize = is58 ? 15 : 18;
  const metaSize = is58 ? 16 : 19;
  const itemSize = is58 ? 17 : 20;
  const noteSize = is58 ? 14 : 17;
  const totalSize = is58 ? 22 : 27;
  const footerSize = is58 ? 15 : 18;
  const smallSize = is58 ? 13 : 15;

  const titleLH = Math.round(titleSize * 1.45);
  const subLH = Math.round(subSize * 1.5);
  const metaLH = Math.round(metaSize * 1.55);
  const itemLH = Math.round(itemSize * 1.55);
  const noteLH = Math.round(noteSize * 1.55);
  const totalLH = Math.round(totalSize * 1.45);
  const footerLH = Math.round(footerSize * 1.55);

  type DrawOp = (ctx: CanvasRenderingContext2D) => void;
  const ops: DrawOp[] = [];
  let y = is58 ? 16 : 22;

  const addDashedRule = () => {
    const lineY = y + 8;
    ops.push((ctx) => {
      ctx.save();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(padX, lineY);
      ctx.lineTo(width - padX, lineY);
      ctx.stroke();
      ctx.restore();
    });
    y += 18;
  };

  const addSolidRule = () => {
    const lineY = y + 8;
    ops.push((ctx) => {
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(padX, lineY);
      ctx.lineTo(width - padX, lineY);
      ctx.stroke();
      ctx.restore();
    });
    y += 18;
  };

  // Header: Restaurant Name
  mCtx.font = `800 ${titleSize}px ${sansFont}`;
  const shopLines = wrapCanvasText(mCtx, restaurant.name || 'Restaurant', innerWidth);
  for (const line of shopLines) {
    const drawY = y;
    ops.push((ctx) => {
      ctx.font = `800 ${titleSize}px ${sansFont}`;
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(line, width / 2, drawY);
    });
    y += titleLH;
  }

  const subParts = [restaurant.cuisine, restaurant.city].filter(Boolean).join(' · ');
  if (subParts) {
    mCtx.font = `500 ${subSize}px ${sansFont}`;
    const subLines = wrapCanvasText(mCtx, subParts, innerWidth);
    for (const line of subLines) {
      const drawY = y;
      ops.push((ctx) => {
        ctx.font = `500 ${subSize}px ${sansFont}`;
        ctx.fillStyle = '#111111';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(line, width / 2, drawY);
      });
      y += subLH;
    }
  }

  addSolidRule();

  // Receipt Meta rows
  const addMetaRow = (left: string, right: string, boldRight = false) => {
    const drawY = y;
    ops.push((ctx) => {
      ctx.fillStyle = '#000000';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${metaSize}px ${sansFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(left, padX, drawY);

      ctx.font = `${boldRight ? '800' : '600'} ${metaSize}px ${monoFont}`;
      ctx.textAlign = 'right';
      ctx.fillText(right, width - padX, drawY);
    });
    y += metaLH;
  };

  addMetaRow('Receipt No', order.orderNumber || '-', true);
  addMetaRow('Table', order.tableCode || '-', true);
  addMetaRow('Status', getStatusLabel(order.status).toUpperCase(), true);
  addMetaRow('Date', formatReceiptDateTime(order), false);

  if (order.guestLabel?.trim()) {
    mCtx.font = `600 ${metaSize}px ${sansFont}`;
    const guestText = `Guest: ${order.guestLabel.trim()}`;
    const guestLines = wrapCanvasText(mCtx, guestText, innerWidth);
    for (const line of guestLines) {
      const drawY = y;
      ops.push((ctx) => {
        ctx.font = `600 ${metaSize}px ${sansFont}`;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(line, padX, drawY);
      });
      y += metaLH;
    }
  }

  addDashedRule();

  // Column Headings
  {
    const drawY = y;
    ops.push((ctx) => {
      ctx.fillStyle = '#000000';
      ctx.textBaseline = 'top';
      ctx.font = `800 ${smallSize}px ${monoFont}`;
      ctx.textAlign = 'left';
      ctx.fillText('ITEM', padX, drawY);
      ctx.textAlign = 'right';
      ctx.fillText('AMOUNT', width - padX, drawY);
    });
    y += Math.round(smallSize * 1.5);
  }

  addDashedRule();

  // Line Items
  const amtReserve = is58 ? 116 : 164;
  const itemTextWidth = innerWidth - amtReserve;
  let totalQty = 0;

  for (const item of order.items) {
    totalQty += item.quantity;
    const lineAmount = formatCurrency(item.price * item.quantity, order.currency);
    const label = `${item.quantity}x ${item.name}`;

    mCtx.font = `700 ${itemSize}px ${sansFont}`;
    const itemLines = wrapCanvasText(mCtx, label, itemTextWidth);

    itemLines.forEach((line, idx) => {
      const drawY = y;
      ops.push((ctx) => {
        ctx.fillStyle = '#000000';
        ctx.textBaseline = 'top';
        ctx.font = `700 ${itemSize}px ${sansFont}`;
        ctx.textAlign = 'left';
        ctx.fillText(line, padX, drawY);

        if (idx === 0) {
          ctx.font = `700 ${itemSize}px ${monoFont}`;
          ctx.textAlign = 'right';
          ctx.fillText(lineAmount, width - padX, drawY);
        }
      });
      y += itemLH;
    });

    const hasItemPromo =
      typeof item.originalPrice === 'number' && item.originalPrice > item.price;
    if (item.quantity > 1 || hasItemPromo) {
      const unitStr =
        hasItemPromo && item.originalPrice !== undefined
          ? `@ ${formatCurrency(item.price, order.currency)} (Reg ${formatCurrency(item.originalPrice, order.currency)})`
          : `@ ${formatCurrency(item.price, order.currency)}`;
      const drawY = y - 2;
      ops.push((ctx) => {
        ctx.font = `500 ${smallSize}px ${monoFont}`;
        ctx.fillStyle = '#222222';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`  ${unitStr}`, padX, drawY);
      });
      y += Math.round(smallSize * 1.35);
    }

    if (settings.showItemNotes && item.note?.trim()) {
      mCtx.font = `500 ${noteSize}px ${sansFont}`;
      const noteLines = wrapCanvasText(mCtx, `Note: ${item.note.trim()}`, innerWidth - 14);
      for (const nLine of noteLines) {
        const drawY = y;
        ops.push((ctx) => {
          ctx.font = `500 ${noteSize}px ${sansFont}`;
          ctx.fillStyle = '#111111';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(`  ${nLine}`, padX, drawY);
        });
        y += noteLH;
      }
    }

    y += 4;
  }

  if (settings.showItemNotes && order.note?.trim()) {
    addDashedRule();
    mCtx.font = `600 ${noteSize}px ${sansFont}`;
    const orderNoteLines = wrapCanvasText(mCtx, `Order Note: ${order.note.trim()}`, innerWidth);
    for (const line of orderNoteLines) {
      const drawY = y;
      ops.push((ctx) => {
        ctx.font = `600 ${noteSize}px ${sansFont}`;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(line, padX, drawY);
      });
      y += noteLH;
    }
  }

  addSolidRule();

  // Item count + Subtotal/Promo Discount + Total
  {
    const drawY = y;
    ops.push((ctx) => {
      ctx.fillStyle = '#111111';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${metaSize}px ${sansFont}`;
      ctx.textAlign = 'left';
      ctx.fillText('Items', padX, drawY);
      ctx.font = `700 ${metaSize}px ${monoFont}`;
      ctx.textAlign = 'right';
      ctx.fillText(String(totalQty), width - padX, drawY);
    });
    y += metaLH;
  }

  {
    const { originalSubtotal, discountTotal, hasDiscount } = getOrderDiscountSummary(order);
    if (hasDiscount) {
      addMetaRow('Subtotal', formatCurrency(originalSubtotal, order.currency), false);
      addMetaRow('Promo Discount', `-${formatCurrency(discountTotal, order.currency)}`, true);
    }
  }

  {
    const totalFormatted = formatCurrency(order.totalAmount, order.currency);
    const drawY = y + 2;
    ops.push((ctx) => {
      ctx.fillStyle = '#000000';
      ctx.textBaseline = 'top';
      ctx.font = `800 ${totalSize}px ${sansFont}`;
      ctx.textAlign = 'left';
      ctx.fillText('TOTAL', padX, drawY);
      ctx.font = `800 ${totalSize}px ${monoFont}`;
      ctx.textAlign = 'right';
      ctx.fillText(totalFormatted, width - padX, drawY);
    });
    y += totalLH + 4;
  }

  addDashedRule();

  // Footer message
  const footerClean = settings.footerText.trim();
  if (footerClean) {
    mCtx.font = `600 ${footerSize}px ${sansFont}`;
    const footerLines = wrapCanvasText(mCtx, footerClean, innerWidth);
    for (const line of footerLines) {
      const drawY = y;
      ops.push((ctx) => {
        ctx.font = `600 ${footerSize}px ${sansFont}`;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(line, width / 2, drawY);
      });
      y += footerLH;
    }
    y += 4;
  }

  {
    const drawY = y;
    ops.push((ctx) => {
      ctx.font = `500 ${smallSize}px ${monoFont}`;
      ctx.fillStyle = '#333333';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('Table Tap POS', width / 2, drawY);
    });
    y += Math.round(smallSize * 1.5);
  }

  const totalHeight = y + (is58 ? 24 : 32);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create thermal receipt graphic.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalHeight);

  for (const op of ops) {
    op(ctx);
  }

  return canvas;
}

/**
 * Encodes a rendered white-background receipt canvas into ESC/POS Raster Bit-Image bands (GS v 0).
 * Using raster bit-images preserves 100% accurate Myanmar Unicode, Thai, and English glyph shaping
 * across virtually all Wi-Fi / LAN ESC/POS thermal printers.
 */
export function buildEscPosRasterBytes(
  canvas: HTMLCanvasElement,
  settings: ThermalPrinterSettings
): Uint8Array {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not read receipt canvas pixel buffer.');
  }

  const width = canvas.width;
  const height = canvas.height;
  const widthBytes = Math.ceil(width / 8);
  const imageData = ctx.getImageData(0, 0, width, height).data;

  const chunks: Uint8Array[] = [];
  // Initialize printer + center alignment
  chunks.push(new Uint8Array([0x1b, 0x40, 0x1b, 0x61, 0x01]));

  const bandHeight = 256;
  for (let startY = 0; startY < height; startY += bandHeight) {
    const sliceHeight = Math.min(bandHeight, height - startY);
    const header = new Uint8Array([
      0x1d,
      0x76,
      0x30,
      0x00,
      widthBytes & 0xff,
      (widthBytes >> 8) & 0xff,
      sliceHeight & 0xff,
      (sliceHeight >> 8) & 0xff,
    ]);
    const raster = new Uint8Array(widthBytes * sliceHeight);

    for (let dy = 0; dy < sliceHeight; dy += 1) {
      const y = startY + dy;
      const rowOffset = dy * widthBytes;
      for (let x = 0; x < width; x += 1) {
        const px = (y * width + x) * 4;
        const alpha = imageData[px + 3];
        const luma =
          0.299 * imageData[px] + 0.587 * imageData[px + 1] + 0.114 * imageData[px + 2];
        if (alpha > 128 && luma < 175) {
          raster[rowOffset + (x >> 3)] |= 0x80 >> (x & 7);
        }
      }
    }

    chunks.push(header, raster);
  }

  // Feed 4 lines so tear/cutter clears footer
  chunks.push(new Uint8Array([0x1b, 0x64, 0x04]));

  if (settings.openDrawer) {
    chunks.push(new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]));
  }
  if (settings.autoCut) {
    chunks.push(new Uint8Array([0x1d, 0x56, 0x42, 0x00]));
  }

  return concatUint8Arrays(chunks);
}

function padTwoColumns(left: string, right: string, widthCols: number): string {
  const cleanLeft = left.trim();
  const cleanRight = right.trim();
  if (cleanLeft.length + cleanRight.length + 1 <= widthCols) {
    const spaces = widthCols - cleanLeft.length - cleanRight.length;
    return `${cleanLeft}${' '.repeat(spaces)}${cleanRight}`;
  }
  const availableLeft = Math.max(4, widthCols - cleanRight.length - 1);
  return `${cleanLeft.slice(0, availableLeft)} ${cleanRight}`;
}

export function buildEscPosTextBytes(
  restaurant: Restaurant,
  order: Order,
  settings: ThermalPrinterSettings
): Uint8Array {
  const cols = settings.paperWidth === '58mm' ? 32 : 48;
  const divider = '-'.repeat(cols);
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];

  const pushText = (txt: string) => chunks.push(encoder.encode(txt));

  // Reset
  chunks.push(new Uint8Array([0x1b, 0x40]));
  // Center + Bold + Double Size
  chunks.push(new Uint8Array([0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01, 0x1d, 0x21, 0x11]));
  pushText(`${restaurant.name}\n`);
  // Normal size + Bold off
  chunks.push(new Uint8Array([0x1d, 0x21, 0x00, 0x1b, 0x45, 0x00]));
  const sub = [restaurant.cuisine, restaurant.city].filter(Boolean).join(' · ');
  if (sub) pushText(`${sub}\n`);

  // Left align
  chunks.push(new Uint8Array([0x1b, 0x61, 0x00]));
  pushText(`${divider}\n`);
  pushText(`${padTwoColumns('Receipt', order.orderNumber, cols)}\n`);
  pushText(`${padTwoColumns('Table', order.tableCode, cols)}\n`);
  pushText(`${padTwoColumns('Status', getStatusLabel(order.status).toUpperCase(), cols)}\n`);
  pushText(`${padTwoColumns('Date', formatReceiptDateTime(order), cols)}\n`);
  if (order.guestLabel?.trim()) {
    pushText(`Guest: ${order.guestLabel.trim()}\n`);
  }
  pushText(`${divider}\n`);

  for (const item of order.items) {
    const amt = formatCurrency(item.price * item.quantity, order.currency);
    pushText(`${padTwoColumns(`${item.quantity}x ${item.name}`, amt, cols)}\n`);
    if (settings.showItemNotes && item.note?.trim()) {
      pushText(`  Note: ${item.note.trim()}\n`);
    }
  }

  if (settings.showItemNotes && order.note?.trim()) {
    pushText(`${divider}\n`);
    pushText(`Order Note: ${order.note.trim()}\n`);
  }

  pushText(`${divider}\n`);
  {
    const { originalSubtotal, discountTotal, hasDiscount } = getOrderDiscountSummary(order);
    if (hasDiscount) {
      pushText(
        `${padTwoColumns('Subtotal', formatCurrency(originalSubtotal, order.currency), cols)}\n`
      );
      pushText(
        `${padTwoColumns('Promo Discount', `-${formatCurrency(discountTotal, order.currency)}`, cols)}\n`
      );
    }
  }
  chunks.push(new Uint8Array([0x1b, 0x45, 0x01, 0x1d, 0x21, 0x01]));
  pushText(`${padTwoColumns('TOTAL', formatCurrency(order.totalAmount, order.currency), cols)}\n`);
  chunks.push(new Uint8Array([0x1d, 0x21, 0x00, 0x1b, 0x45, 0x00]));
  pushText(`${divider}\n`);

  chunks.push(new Uint8Array([0x1b, 0x61, 0x01]));
  if (settings.footerText.trim()) {
    pushText(`${settings.footerText.trim()}\n`);
  }
  pushText('Table Tap POS\n');
  chunks.push(new Uint8Array([0x1b, 0x64, 0x04]));

  if (settings.openDrawer) {
    chunks.push(new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]));
  }
  if (settings.autoCut) {
    chunks.push(new Uint8Array([0x1d, 0x56, 0x42, 0x00]));
  }

  return concatUint8Arrays(chunks);
}

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return window.btoa(binary);
}

function repeatEscPosCopies(singleCopy: Uint8Array, copies: 1 | 2): Uint8Array {
  if (copies <= 1) return singleCopy;
  return concatUint8Arrays([singleCopy, singleCopy]);
}

function buildEpsonEposXml(
  canvas: HTMLCanvasElement,
  settings: ThermalPrinterSettings
): string {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not read receipt canvas.');
  const width = canvas.width;
  const height = canvas.height;
  const widthBytes = Math.ceil(width / 8);
  const imageData = ctx.getImageData(0, 0, width, height).data;
  const raster = new Uint8Array(widthBytes * height);

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * widthBytes;
    for (let x = 0; x < width; x += 1) {
      const px = (y * width + x) * 4;
      const alpha = imageData[px + 3];
      const luma =
        0.299 * imageData[px] + 0.587 * imageData[px + 1] + 0.114 * imageData[px + 2];
      if (alpha > 128 && luma < 175) {
        raster[rowOffset + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  const base64Raster = uint8ToBase64(raster);
  const singleBlock = [
    '<text align="center"/>',
    `<image width="${width}" height="${height}" color="color_1" mode="mono">${base64Raster}</image>`,
    '<feed line="3"/>',
    settings.openDrawer ? '<pulse drawer="drawer_1" time="pulse_100"/>' : '',
    settings.autoCut ? '<cut type="feed"/>' : '',
  ]
    .filter(Boolean)
    .join('');

  const repeatedBlocks = settings.copies === 2 ? `${singleBlock}${singleBlock}` : singleBlock;

  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">' +
    '<s:Body>' +
    '<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">' +
    repeatedBlocks +
    '</epos-print>' +
    '</s:Body>' +
    '</s:Envelope>'
  );
}

async function sendViaRawbtWebSocket(base64Payload: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket('ws://localhost:40213/');
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      reject(
        new Error(
          'RawBT WebSocket (ws://localhost:40213) did not respond. Open the RawBT app with its WebSocket server enabled, or switch to System Print.'
        )
      );
    }, 5500);

    ws.onopen = () => {
      try {
        ws.send(base64Payload);
        window.setTimeout(() => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          ws.close();
          resolve();
        }, 250);
      } catch (err) {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        reject(err instanceof Error ? err : new Error('Failed to transmit to RawBT.'));
      }
    };

    ws.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(
        new Error(
          'Could not connect to RawBT on this device (ws://localhost:40213). Start RawBT or use Wi-Fi System Print.'
        )
      );
    };
  });
}

export async function printOrderToThermalNetwork(
  restaurant: Restaurant,
  order: Order,
  settings: ThermalPrinterSettings
): Promise<string> {
  const canvas = renderReceiptToCanvas(restaurant, order, settings);

  if (settings.connectionMode === 'epson_epos') {
    const cleanHost = settings.printerIp.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (!cleanHost) {
      throw new Error('Please enter your Epson Wi-Fi / LAN printer IP address.');
    }
    const protocol = window.location.protocol === 'https:' ? 'https' : 'http';
    const endpoint = `${protocol}://${cleanHost}/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000`;
    const xml = buildEpsonEposXml(canvas, settings);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: '""',
        },
        body: xml,
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Epson printer responded with status ${res.status}.`);
      }
      const responseText = await res.text();
      if (responseText.includes('success="false"')) {
        throw new Error('Epson printer rejected the job. Check paper cover and printer status.');
      }
      return `Sent to Epson LAN printer (${cleanHost}).`;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`Timed out reaching Epson printer at ${cleanHost}.`);
      }
      if (err instanceof TypeError) {
        throw new Error(
          `Browser could not reach ${endpoint}. Ensure printer HTTPS/CORS is enabled on your Wi-Fi printer, or use System Print / LAN Bridge.`
        );
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  const singleBytes =
    settings.escposFormat === 'text'
      ? buildEscPosTextBytes(restaurant, order, settings)
      : buildEscPosRasterBytes(canvas, settings);
  const finalBytes = repeatEscPosCopies(singleBytes, settings.copies);
  const escposBase64 = uint8ToBase64(finalBytes);

  if (settings.connectionMode === 'rawbt_ws') {
    await sendViaRawbtWebSocket(escposBase64);
    return `Sent ESC/POS voucher to RawBT (${settings.paperWidth}).`;
  }

  if (settings.connectionMode === 'http_bridge') {
    const cleanUrl = settings.bridgeUrl.trim();
    if (!cleanUrl) {
      throw new Error('Please enter your Local LAN Print Bridge URL (e.g. http://localhost:9100/print).');
    }
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8500);
    try {
      const res = await fetch(cleanUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          host: settings.printerIp.trim(),
          port: settings.printerPort,
          paperWidthMm: settings.paperWidth === '58mm' ? 58 : 80,
          copies: settings.copies,
          orderNumber: order.orderNumber,
          tableCode: order.tableCode,
          escposBase64,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Print bridge returned HTTP ${res.status}.`);
      }
      return `Sent to LAN printer ${settings.printerIp}:${settings.printerPort}.`;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('LAN Print Bridge timed out. Check printer power & Wi-Fi connection.');
      }
      if (err instanceof TypeError) {
        throw new Error(
          `Could not connect to Print Bridge (${cleanUrl}). Start your local LAN print relay or use Wi-Fi System Print.`
        );
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  throw new Error('System print mode uses browser print dialog.');
}

export function createSampleTestOrder(restaurant: Restaurant): Order {
  return {
    id: 'test-receipt',
    restaurantId: restaurant.id,
    orderNumber: 'TEST-001',
    tableCode: 'T-01',
    guestLabel: 'Printer Test',
    note: 'Wi-Fi / LAN Thermal Printer Test Print',
    items: [
      {
        itemId: 'test-1',
        name: 'Signature Dish / မုန့်ဟင်းခါး',
        price: 4500,
        quantity: 2,
        note: 'No chili',
      },
      {
        itemId: 'test-2',
        name: 'Iced Thai Tea / ชาเย็น',
        price: 2500,
        quantity: 1,
        note: '',
      },
    ],
    totalAmount: 11500,
    currency: restaurant.currency,
    status: 'paid',
    createdAt: null,
    updatedAt: null,
  };
}
