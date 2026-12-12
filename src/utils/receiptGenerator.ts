import type { DemoPresetId } from '../types/forensic';

interface PresetReceiptSpec {
  id: DemoPresetId;
  label: string;
  statusBarTime: string;
  receiptTime: string;
  receiptDate: string;
  transactionId: string;
  recipient: string;
  recipientBank: string;
  senderAccount: string;
  statusText: string;
  tamperedAmount?: boolean;
  disguisedProcessing?: boolean;
}

const PRESET_SPECS: Record<DemoPresetId, PresetReceiptSpec> = {
  genuine: {
    id: 'genuine',
    label: 'Genuine Transfer',
    statusBarTime: '14:10',
    receiptTime: '14:08',
    receiptDate: '12 Dec 2026',
    transactionId: 'TXN-89420194',
    recipient: 'Ali Traders',
    recipientBank: 'HBL Business · •••• 4821',
    senderAccount: 'Usman K. · •••• 9104',
    statusText: 'Completed',
  },
  edited_amount: {
    id: 'edited_amount',
    label: 'Edited Amount Scam',
    statusBarTime: '14:14',
    receiptTime: '14:12',
    receiptDate: '12 Dec 2026',
    transactionId: 'TXN-89420195',
    recipient: 'Ali Traders',
    recipientBank: 'HBL Business · •••• 4821',
    senderAccount: 'Usman K. · •••• 9104',
    statusText: 'Completed',
    tamperedAmount: true,
  },
  clock_trap: {
    id: 'clock_trap',
    label: 'Clock & Status Trap',
    statusBarTime: '13:50',
    receiptTime: '14:25',
    receiptDate: '12 Dec 2026',
    transactionId: 'TXN-89420196',
    recipient: 'Ali Traders',
    recipientBank: 'HBL Business · •••• 4821',
    senderAccount: 'Usman K. · •••• 9104',
    statusText: 'Processing',
    disguisedProcessing: true,
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function generatePresetReceiptImage(presetId: DemoPresetId): {
  dataUrl: string;
  base64: string;
  mimeType: string;
  sourceName: string;
} {
  const spec = PRESET_SPECS[presetId];
  const width = 440;
  const height = 780;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('HTML5 Canvas 2D context is unavailable.');
  }

  ctx.scale(scale, scale);

  // Outer phone screen background (realistic light-mode mobile wallet screenshot)
  ctx.fillStyle = '#F3F5F9';
  ctx.fillRect(0, 0, width, height);

  // Top Android/iOS style status bar
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, 42);

  // Phone Status-Bar Clock (left)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 14px "Inter", "Roboto", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.statusBarTime, 22, 22);

  // Signal bars, Wi-Fi text, Battery icon (right)
  ctx.fillStyle = '#E2E8F0';
  for (let i = 0; i < 4; i++) {
    const barH = 4 + i * 2.5;
    ctx.fillRect(width - 92 + i * 5, 27 - barH, 3, barH);
  }
  ctx.font = '600 11px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('5G', width - 56, 22);

  // Battery outline + fill
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.4;
  drawRoundedRect(ctx, width - 48, 15, 24, 13, 3);
  ctx.stroke();
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(width - 46, 17, 17, 9);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(width - 24, 19, 2, 5);

  // Mobile banking app top header bar
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 42, width, 58);

  // App logo circle
  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.arc(36, 71, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 13px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M', 36, 71.5);

  // Bank title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 16px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MeezanPay Digital', 60, 71);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 12px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('e-Receipt', width - 22, 71);

  // Main white receipt card
  const cardX = 20;
  const cardY = 120;
  const cardW = width - 40;
  const cardH = 576;

  // Subtle drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  drawRoundedRect(ctx, cardX, cardY + 3, cardW, cardH, 16);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.stroke();

  // Green checkmark badge (even on Clock & Status Trap where Processing is disguised in green!)
  ctx.fillStyle = '#DCFCE7';
  ctx.beginPath();
  ctx.arc(width / 2, cardY + 52, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#16A34A';
  ctx.beginPath();
  ctx.arc(width / 2, cardY + 52, 20, 0, Math.PI * 2);
  ctx.fill();

  // White checkmark stroke
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, cardY + 52);
  ctx.lineTo(width / 2 - 2, cardY + 58);
  ctx.lineTo(width / 2 + 9, cardY + 46);
  ctx.stroke();

  // Headline & Status Pill
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 18px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Money Transfer', width / 2, cardY + 98);

  // Status badge (styled green for both Completed and disguised Processing)
  const badgeW = 112;
  const badgeH = 26;
  const badgeX = width / 2 - badgeW / 2;
  const badgeY = cardY + 114;
  ctx.fillStyle = '#DCFCE7';
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 13);
  ctx.fill();

  ctx.fillStyle = '#15803D';
  ctx.font = '600 12px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(spec.statusText, width / 2, badgeY + 13.5);

  // Amount Section
  const amountY = cardY + 174;
  if (!spec.tamperedAmount) {
    // Clean genuine amount
    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px "Inter", "Roboto", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('PKR', width / 2 - 42, amountY + 2);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 38px "Inter", "Roboto", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('5,000', width / 2 - 34, amountY);
  } else {
    // Tampered amount: originally "PKR 500", crudely patched to "PKR 5,000"
    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px "Inter", "Roboto", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('PKR', width / 2 - 42, amountY + 2);

    // Draw original "500"
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 38px "Inter", "Roboto", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('500', width / 2 - 34, amountY);

    // Paint subtle rectangular off-color compression patch over the "00" area to splice ",000"
    const patchX = width / 2 - 14;
    const patchY = amountY - 22;
    ctx.fillStyle = '#EEF2F7';
    ctx.fillRect(patchX, patchY, 108, 44);

    // Subtle JPEG-like patch border artifact
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(patchX, patchY, 108, 44);

    // Draw ",00" in original font, then splice the final "0" in a mismatched font, weight, and 2.5px baseline offset
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 38px "Inter", "Roboto", sans-serif';
    ctx.fillText(',00', width / 2 - 12, amountY);

    // Mismatched spliced extra '0': different font family (Georgia / serif-like or Courier), heavier/darker, 2.5px shifted down
    ctx.fillStyle = '#020617';
    ctx.font = '800 40px "Georgia", "Times New Roman", serif';
    ctx.fillText('0', width / 2 + 49, amountY + 2.5);
  }

  // Divider line
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + 24, cardY + 216);
  ctx.lineTo(cardX + cardW - 24, cardY + 216);
  ctx.stroke();

  // Key-Value Detail Rows
  const rows: Array<[string, string]> = [
    ['Recipient', spec.recipient],
    ['Destination Account', spec.recipientBank],
    ['From Account', spec.senderAccount],
    ['Transaction ID', spec.transactionId],
    ['Date & Time', `${spec.receiptDate} · ${spec.receiptTime}`],
    ['Fee', 'PKR 0.00'],
  ];

  let rowY = cardY + 252;
  for (let i = 0; i < rows.length; i++) {
    const [k, v] = rows[i];
    ctx.fillStyle = '#64748B';
    ctx.font = '500 13px "Inter", "Roboto", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(k, cardX + 24, rowY);

    ctx.fillStyle = '#0F172A';
    ctx.font = k === 'Transaction ID'
      ? '600 13px "JetBrains Mono", "Roboto Mono", monospace'
      : '600 13px "Inter", "Roboto", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v, cardX + cardW - 24, rowY);

    if (i < rows.length - 1) {
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 24, rowY + 23);
      ctx.lineTo(cardX + cardW - 24, rowY + 23);
      ctx.stroke();
    }
    rowY += 46;
  }

  // Footer note on receipt
  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, cardX + 20, cardY + cardH - 58, cardW - 40, 38, 8);
  ctx.fill();

  ctx.fillStyle = '#64748B';
  ctx.font = '500 11px "Inter", "Roboto", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Electronically generated receipt · Reference ID verified', width / 2, cardY + cardH - 39);

  // Bottom Android gesture bar
  ctx.fillStyle = '#CBD5E1';
  drawRoundedRect(ctx, width / 2 - 58, height - 22, 116, 4, 2);
  ctx.fill();

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] ?? '';

  return {
    dataUrl,
    base64,
    mimeType: 'image/png',
    sourceName: `${spec.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
  };
}
