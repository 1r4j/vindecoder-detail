import { useState } from 'react';
import { generatePDF } from '../utils/pdfGenerator';
import { buildInvoiceLayout, PAGE_W, PAGE_H } from '../utils/invoiceLayout';

// Convert a point size (as used in the layout) to SVG user units (mm).
const ptToMm = (pt) => pt * 0.3528;

function renderElement(el, i) {
  if (el.type === 'rect') {
    return <rect key={i} x={el.x} y={el.y} width={el.w} height={el.h} fill="none" stroke="#000" strokeWidth={el.lw} />;
  }
  if (el.type === 'line') {
    return <line key={i} x1={el.x1} y1={el.y1} x2={el.x2} y2={el.y2} stroke="#000" strokeWidth={el.lw} />;
  }
  if (el.type === 'box') {
    const s = el.s;
    return (
      <g key={i}>
        <rect x={el.x} y={el.y} width={s} height={s} fill="none" stroke="#000" strokeWidth={0.3} />
        {el.checked && (
          <path
            d={`M${el.x + 0.6} ${el.y + 0.6} L${el.x + s - 0.6} ${el.y + s - 0.6} M${el.x + s - 0.6} ${el.y + 0.6} L${el.x + 0.6} ${el.y + s - 0.6}`}
            stroke="#000"
            strokeWidth={0.4}
          />
        )}
      </g>
    );
  }
  if (el.type === 'image') {
    return <image key={i} href={el.src} x={el.x} y={el.y} width={el.w} height={el.h} preserveAspectRatio="xMidYMid meet" />;
  }
  if (el.type === 'text') {
    const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start';
    const family = el.serif
      ? "'Times New Roman', Times, serif"
      : 'Calibri, Carlito, Arial, Helvetica, sans-serif';
    if (el.runs) {
      return (
        <text key={i} x={el.x} y={el.y} fontFamily={family} fontSize={ptToMm(el.size)} fill="#000">
          {el.runs.map((r, j) => (
            <tspan key={j} fontWeight={r.bold ? 'bold' : 'normal'} fontSize={ptToMm(r.size)}>{r.text}</tspan>
          ))}
        </text>
      );
    }
    return (
      <text
        key={i}
        x={el.x}
        y={el.y}
        textAnchor={anchor}
        fontFamily={family}
        fontSize={ptToMm(el.size)}
        fontWeight={el.bold ? 'bold' : 'normal'}
        fill="#000"
      >
        {el.text}
      </text>
    );
  }
  return null;
}

export default function InvoicePreview({
  vehicle,
  customer,
  services,
  invoiceDate,
  serviceDate,
  notes,
  detailOptions,
  paymentMethod,
  subtotal,
  tax,
  total,
  settings,
  invoiceNumber,
  onBack,
  onConfirm,
  loading
}) {
  const [exporting, setExporting] = useState(false);

  const invoiceData = {
    vehicle,
    customer,
    services,
    detailOptions,
    paymentMethod,
    invoiceDate,
    serviceDate,
    notes,
    subtotal,
    tax,
    total,
    settings,
    invoiceNumber
  };

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      await generatePDF(invoiceData);
    } catch (err) {
      console.error('Failed to export PDF:', err);
    } finally {
      setExporting(false);
    }
  };

  const layout = buildInvoiceLayout({
    ...invoiceData,
    currency: settings?.currency || '$',
    logoSrc: '/invoice-logo.png'
  });

  return (
    <div className="page-container">
      <h2 className="page-title">Review Invoice</h2>

      <div className="content-card">
        <div className="invoice-preview" style={{ padding: 0 }}>
          <svg
            viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}
            role="img"
            aria-label={`Invoice ${invoiceNumber || ''}`}
            style={{ display: 'block', width: '100%', height: 'auto', background: '#fff' }}
          >
            <rect x="0" y="0" width={PAGE_W} height={PAGE_H} fill="#fff" />
            {layout.elements.map(renderElement)}
          </svg>
        </div>

        <div className="action-buttons">
          <button className="btn-secondary" onClick={onBack} disabled={loading || exporting}>
            Back to Edit
          </button>
          <button className="btn-secondary" onClick={handleExportPDF} disabled={loading || exporting}>
            {exporting ? <span className="loading"></span> : '📄 Export PDF'}
          </button>
          <button className="btn-primary" onClick={onConfirm} disabled={loading || exporting}>
            {loading ? <span className="loading"></span> : '✓ Save Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}
