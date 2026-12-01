// Shared layout for the printed-style invoice form.
// Used by both the PDF export (jsPDF) and the on-screen preview (SVG), so the
// two always match. All coordinates are millimetres on US Letter (215.9 x 279.4).

export const PAGE_W = 215.9;
export const PAGE_H = 279.4;

const L = 12.7;   // left edge of the form
const R = 201.9;  // right edge of the form
const THIN = 0.25;
const HEAVY = 0.5;

// Detail options printed on the form, and the service names that tick each box.
// "Others" is ticked automatically when a service matches none of the other options.
const DETAIL_OPTIONS = [
  { label: 'Wash Only',   match: /wash\s*only/i,   row: 1, box: 21.2,  text: 28.3  },
  { label: '2 Ways',      match: /\b2\s*ways?\b/i, row: 1, box: 67.6,  text: 74.7  },
  { label: '3 Ways',      match: /\b3\s*ways?\b/i, row: 1, box: 99.5,  text: 106.9 },
  { label: 'Wax',         match: /^wax$/i,         row: 1, box: 129.2, text: 136.3 },
  { label: 'Buff + Wax',  match: /buff/i,          row: 1, box: 151.4, text: 158.5 },
  { label: 'Remove Wrap', match: /wrap/i,          row: 2, box: 21.2,  text: 28.3  },
  { label: 'Clay',        match: /clay/i,          row: 2, box: 67.6,  text: 74.7  },
  { label: 'Interior',    match: /interior/i,      row: 2, box: 99.1,  text: 106.5 },
  { label: 'Others',      match: null,            row: 2, box: 129.5, text: 137.0 },
];

export const DETAIL_OPTION_LABELS = DETAIL_OPTIONS.map((o) => o.label);

export const PAYMENT_METHODS = ['Credit Card', 'Check', 'Cash'];

const ROW_Y = { 1: 137.9, 2: 145.6 }; // vertical centre of each detail-option row
const POLICY_RUNS = [
  { text: 'WC Auto Spa Policy: ', bold: true, size: 11 },
  { text: 'NOT RESPONSIBLE FOR ANY ENGINE DAMAGE DURING CLEANING', bold: false, size: 8.5 },
];

function formatDate(value) {
  const d = value ? new Date(value) : new Date();
  const safe = isNaN(d.getTime()) ? new Date() : d;
  return {
    mm: String(safe.getMonth() + 1).padStart(2, '0'),
    dd: String(safe.getDate()).padStart(2, '0'),
    yyyy: String(safe.getFullYear()),
  };
}

// Simple word wrap by character count (keeps layout identical in every renderer).
function wrapText(text, maxChars) {
  const lines = [];
  String(text || '').split('\n').forEach((para) => {
    let current = '';
    para.split(/\s+/).filter(Boolean).forEach((word) => {
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxChars && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    });
    lines.push(current);
  });
  return lines;
}

export function buildInvoiceLayout({
  settings,
  vehicle = {},
  customer = {},
  services = [],
  detailOptions,
  paymentMethod,
  invoiceDate,
  notes,
  total = 0,
  invoiceNumber,
  logoSrc,
  currency,
}) {
  const els = [];
  const money = `${currency || settings?.currency || '$'}${Number(total || 0).toFixed(2)}`;

  const rect = (x, y, w, h, lw = THIN) => els.push({ type: 'rect', x, y, w, h, lw });
  const line = (x1, y1, x2, y2, lw = THIN) => els.push({ type: 'line', x1, y1, x2, y2, lw });
  const doubleRect = (x, y, w, h) => { rect(x, y, w, h, HEAVY); rect(x + 0.9, y + 0.9, w - 1.8, h - 1.8, THIN); };
  const text = (x, y, value, opts = {}) => els.push({
    type: 'text', x, y, text: value, size: opts.size || 11,
    bold: !!opts.bold, serif: !!opts.serif, align: opts.align || 'left',
  });
  const box = (x, y, checked) => els.push({ type: 'box', x, y, s: 3.4, checked: !!checked });

  // ----- Header: business name, address, logo -----
  const CX = 108;
  text(CX, 14, settings?.businessName || 'Your Detailing Business', { size: 24, bold: true, serif: true, align: 'center' });
  const cityLine = [settings?.city, [settings?.state, settings?.zipCode].filter(Boolean).join(' ')]
    .filter(Boolean).join(', ');
  const headerLines = [
    settings?.address,
    cityLine,
    settings?.email,
    settings?.phone ? `Tel: ${settings.phone}` : '',
  ].filter(Boolean);
  headerLines.forEach((v, i) => text(CX, 27.2 + i * 7.2, v, { size: 12, align: 'center' }));
  els.push({ type: 'image', x: 160.5, y: 11.5, w: 40, h: 40, src: settings?.logo || logoSrc || '/invoice-logo.png' });

  // ----- Main form box -----
  doubleRect(L, 52, R - L, 100);
  [60.8, 76.0, 87.7, 99.5, 111.3, 123.1].forEach((y) => line(L, y, R, y));

  const d = formatDate(invoiceDate);
  const vehicleStr = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ');
  const last6 = String(vehicle.vin || '').slice(-6);

  // Invoice number and date
  text(16.3, 58.3, `Invoice # ${invoiceNumber || ''}`, { size: 12 });
  text(142.3, 58.3, 'Date:', { size: 12 });
  text(156.6, 58.3, d.mm, { size: 12, align: 'center' });
  text(161.4, 58.3, '/', { size: 12, align: 'center' });
  text(170.7, 58.3, d.dd, { size: 12, align: 'center' });
  text(180.0, 58.3, '/', { size: 12, align: 'center' });
  text(191.0, 58.3, d.yyyy, { size: 12, align: 'center' });

  // Customer, vehicle, VIN, stock, plate
  text(16.3, 66.8, "Customer's Name:", { size: 12, bold: true });
  text(66.0, 66.8, customer.name || '', { size: 12 });

  text(16.3, 81.5, 'VEHICLE:', { size: 12, bold: true });
  text(42.0, 81.5, vehicleStr, { size: 12 });
  text(134.8, 81.5, 'Color:', { size: 12, bold: true });
  text(153.0, 81.5, vehicle.color || '', { size: 12 });

  text(16.3, 93.5, 'Last 6 of the Vin -', { size: 12, bold: true });
  text(64.0, 93.5, last6, { size: 12 });

  text(16.3, 105.2, 'Stock #', { size: 12, bold: true });

  text(16.3, 117.0, 'License Plate:', { size: 12, bold: true });

  // Detail options
  text(16.3, 129.8, 'Detail Option:', { size: 12, bold: true });
  const serviceNames = services.map((s) => s.name || '');
  const matchedAny = (re) => serviceNames.some((n) => re.test(n));
  const otherNames = DETAIL_OPTIONS.filter((o) => o.match).map((o) => o.match);
  const unmatched = serviceNames.some((n) => n && !otherNames.some((re) => re.test(n)));
  // Prefer the boxes the user ticked; fall back to matching service names for older invoices.
  const ticked = Array.isArray(detailOptions) ? new Set(detailOptions) : null;
  DETAIL_OPTIONS.forEach((o) => {
    const checked = ticked
      ? ticked.has(o.label)
      : o.match ? matchedAny(o.match) : unmatched;
    const y = ROW_Y[o.row];
    box(o.box, y - 1.7, checked);
    text(o.text, y + 1.5, o.label, { size: 11 });
  });

  // ----- Payment box -----
  doubleRect(L, 160.5, R - L, 29.6);
  line(104.4, 160.5, 104.4, 190.1);
  line(114.9, 160.5, 114.9, 190.1);
  line(164.0, 160.5, 164.0, 190.1);
  line(L, 174.4, 104.4, 174.4);
  line(114.9, 181.6, R, 181.6);

  text(58.5, 172.4, 'PAYMENT METHOD', { size: 14, bold: true, align: 'center' });
  box(16.9, 177.0, paymentMethod === 'Credit Card');
  text(22.0, 180.2, 'CREDIT CARD', { size: 11 });
  box(66.7, 177.0, paymentMethod === 'Check');
  text(73.1, 180.2, 'CHECK', { size: 11 });
  box(16.9, 184.2, paymentMethod === 'Cash');
  text(23.0, 187.4, 'CASH', { size: 11 });

  text(139.5, 172.4, 'AMOUNT', { size: 13, align: 'center' });
  text(166.5, 172.4, '$', { size: 13 });
  text(139.5, 187.4, 'BALANCE DUE', { size: 12, align: 'center' });
  text(199.0, 187.4, money, { size: 12, bold: true, align: 'right' });

  // ----- Detailed by / date / note -----
  doubleRect(L, 195.5, R - L, 52.5);
  line(L, 210.4, R, 210.4);
  text(16.3, 201.5, 'Detailed By:', { size: 12, bold: true });
  text(134.6, 201.5, 'Date:', { size: 12 });
  text(154.0, 201.5, d.mm, { size: 12, align: 'center' });
  text(164.4, 201.5, '/', { size: 12, align: 'center' });
  text(174.2, 201.5, d.dd, { size: 12, align: 'center' });
  text(183.9, 201.5, '/', { size: 12, align: 'center' });
  text(193.0, 201.5, d.yyyy, { size: 12, align: 'center' });

  text(16.3, 215.9, 'Note:', { size: 12, bold: true });
  wrapText(notes, 100).slice(0, 5).forEach((ln, i) => text(16.3, 222.0 + i * 4.6, ln, { size: 10 }));

  // ----- Total -----
  rect(157.0, 248.0, R - 157.0, 9.6);
  text(152.1, 254.0, 'TOTAL', { size: 12, bold: true, align: 'right' });
  text((157.0 + R) / 2, 254.0, money, { size: 13, bold: true, align: 'center' });

  // ----- Policy -----
  els.push({ type: 'text', x: L, y: 263.5, runs: POLICY_RUNS, align: 'left', size: 11, serif: false, bold: false });

  return { width: PAGE_W, height: PAGE_H, elements: els };
}
