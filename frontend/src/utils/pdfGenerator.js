import { jsPDF } from 'jspdf';
import { buildInvoiceLayout } from './invoiceLayout';

// Load an image URL (or data URL) as a data URL that jsPDF can embed.
async function toDataUrl(src) {
  if (!src) return null;
  if (src.startsWith('data:')) return src;
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// Export the invoice as a PDF laid out to match the printed invoice form.
export async function generatePDF(data) {
  const layout = buildInvoiceLayout(data);
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  doc.setDrawColor(0, 0, 0);
  doc.setTextColor(0, 0, 0);

  for (const el of layout.elements) {
    if (el.type === 'rect') {
      doc.setLineWidth(el.lw);
      doc.rect(el.x, el.y, el.w, el.h);
    } else if (el.type === 'line') {
      doc.setLineWidth(el.lw);
      doc.line(el.x1, el.y1, el.x2, el.y2);
    } else if (el.type === 'box') {
      doc.setLineWidth(0.3);
      doc.rect(el.x, el.y, el.s, el.s);
      if (el.checked) {
        doc.setLineWidth(0.4);
        doc.line(el.x + 0.6, el.y + 0.6, el.x + el.s - 0.6, el.y + el.s - 0.6);
        doc.line(el.x + el.s - 0.6, el.y + 0.6, el.x + 0.6, el.y + el.s - 0.6);
      }
    } else if (el.type === 'text') {
      const family = el.serif ? 'times' : 'helvetica';
      if (el.runs) {
        let cx = el.x;
        el.runs.forEach((run) => {
          doc.setFont(family, run.bold ? 'bold' : 'normal');
          doc.setFontSize(run.size);
          doc.text(run.text, cx, el.y);
          cx += doc.getTextWidth(run.text);
        });
      } else {
        doc.setFont(family, el.bold ? 'bold' : 'normal');
        doc.setFontSize(el.size);
        doc.text(el.text, el.x, el.y, { align: el.align });
      }
    } else if (el.type === 'image') {
      const dataUrl = await toDataUrl(el.src);
      if (dataUrl) doc.addImage(dataUrl, 'PNG', el.x, el.y, el.w, el.h);
    }
  }

  const fileName = `Invoice-${data.invoiceNumber || new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

// Generate consolidated invoice PDF with vehicle info for each original invoice
export function generateConsolidatedPDF({
  consolidatedInvoice,
  originalInvoices,
  customer,
  settings
}) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let yPosition = margin;

  const addText = (text, options = {}) => {
    const {
      size = 11,
      bold = false,
      color = [0, 0, 0],
      align = 'left',
      maxWidth = pageWidth - margin * 2
    } = options;

    doc.setFontSize(size);
    doc.setTextColor(...color);
    if (bold) doc.setFont(undefined, 'bold');
    else doc.setFont(undefined, 'normal');

    const lines = doc.splitTextToSize(text, maxWidth);
    doc.text(lines, align === 'right' ? pageWidth - margin : margin, yPosition, { align });
    yPosition += lines.length * 6 + 2;
  };

  const addLine = () => {
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 4;
  };

  // Header - Business Info
  addText(settings?.businessName || 'Your Detailing Business', { size: 16, bold: true });
  addText(
    (settings?.address || '') +
    (settings?.city ? `, ${settings.city}` : '') +
    (settings?.state ? `, ${settings.state}` : '') +
    (settings?.zipCode ? ` ${settings.zipCode}` : ''),
    { size: 10, color: [100, 100, 100] }
  );

  if (settings?.phone) {
    addText(`Phone: ${settings.phone}`, { size: 10, color: [100, 100, 100] });
  }
  if (settings?.email) {
    addText(`Email: ${settings.email}`, { size: 10, color: [100, 100, 100] });
  }

  yPosition += 6;
  addLine();
  yPosition += 4;

  // Title
  doc.setFontSize(24);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(41, 128, 185);
  doc.text('INVOICE', pageWidth - margin, yPosition - 8, { align: 'right' });
  doc.setTextColor(0, 0, 0);

  yPosition += 8;

  // Invoice Details
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  addText('Invoice #: ' + (consolidatedInvoice.invoiceNumber || 'TBD'), { size: 10 });
  addText('Date: ' + new Date(consolidatedInvoice.invoiceDate).toLocaleDateString(), { size: 10 });

  const dueDate = new Date(consolidatedInvoice.invoiceDate);
  dueDate.setDate(dueDate.getDate() + (settings?.paymentTerms || 14));

  yPosition += 8;
  addText('BILL TO', { size: 11, bold: true });
  addText(customer?.name || 'Unknown Customer', { size: 11, bold: true });
  if (customer?.email) addText(customer.email, { size: 10 });
  if (customer?.phone) addText(customer.phone, { size: 10 });
  if (customer?.address) addText(customer.address, { size: 10 });

  yPosition += 6;
  addLine();
  yPosition += 4;

  // Vehicle Information for all original invoices
  addText('VEHICLES', { size: 11, bold: true });
  yPosition += 2;

  originalInvoices.forEach((invoice) => {
    if (yPosition > pageHeight - 60) {
      doc.addPage();
      yPosition = margin;
    }

    // Invoice number
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text(`Invoice #${invoice.invoiceNumber || 'N/A'}`, margin, yPosition);
    yPosition += 6;

    // Vehicle info indented under invoice number
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(0, 0, 0);

    const vehicleInfo = [
      ['Year', invoice.year || 'Not specified'],
      ['Make', invoice.make || 'Not specified'],
      ['Model', invoice.model || 'Not specified'],
      ['VIN', invoice.vin || 'Not specified'],
      ['Color', invoice.color || 'Not specified']
    ];

    vehicleInfo.forEach(([label, value]) => {
      doc.setFont(undefined, 'bold');
      doc.text(label + ':', margin + 10, yPosition);
      doc.setFont(undefined, 'normal');
      doc.text(String(value), margin + 35, yPosition);
      yPosition += 5;
    });

    yPosition += 3;
  });

  yPosition += 2;
  addLine();
  yPosition += 8;

  // ===== SERVICE DETAILS SECTION =====
  doc.setFontSize(13);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text('SERVICE DETAILS', margin, yPosition);
  yPosition += 8;

  // Define table structure
  const tableLeft = margin;
  const tableRight = pageWidth - margin;
  const tableWidth = tableRight - tableLeft;

  const col1X = tableLeft;
  const col2X = tableLeft + (tableWidth * 0.50);
  const col3X = tableLeft + (tableWidth * 0.62);
  const col4X = tableRight - 20;

  // Header row
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text('Service', col1X, yPosition);
  doc.text('Qty', col2X, yPosition);
  doc.text('Unit Price', col3X, yPosition);
  doc.text('Total', col4X, yPosition, { align: 'right' });

  yPosition += 1;
  doc.setDrawColor(100, 100, 100);
  doc.setLineWidth(0.5);
  doc.line(tableLeft, yPosition, tableRight, yPosition);
  yPosition += 7;

  // Service rows - all services from all invoices
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(0, 0, 0);

  originalInvoices.forEach((invoice) => {
    (invoice.items || []).forEach((service) => {
      // Page break check
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = margin;
      }

      const qty = service.quantity || 1;
      const serviceName = service.name || service.serviceName || 'Service';
      const unitPrice = parseFloat(service.rate || service.defaultPrice || service.price || 0).toFixed(2);
      const lineTotal = (parseFloat(unitPrice) * qty).toFixed(2);
      const invoiceNum = invoice.invoiceNumber || 'N/A';

      // Service name with invoice number
      const serviceWithInvoice = `${serviceName} (${invoiceNum})`;
      doc.text(serviceWithInvoice, col1X, yPosition);
      doc.text(qty.toString(), col2X, yPosition);
      doc.text(`${settings?.currency || '$'}${unitPrice}`, col3X, yPosition);
      doc.text(`${settings?.currency || '$'}${lineTotal}`, col4X, yPosition, { align: 'right' });

      yPosition += 6;

      if (service.description) {
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        doc.text(service.description, col1X + 3, yPosition);
        yPosition += 4;
        doc.setFontSize(9);
        doc.setTextColor(0, 0, 0);
      }

      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.1);
      doc.line(tableLeft, yPosition, tableRight, yPosition);
      yPosition += 3;
    });
  });

  yPosition += 3;

  // ===== SUMMARY SECTION =====
  // Note: No tax recalculation for consolidated invoices
  // Each original invoice already includes tax in its total
  const summaryLabelX = pageWidth - margin - 70;
  const summaryValueX = pageWidth - margin - 2;

  doc.setLineWidth(0.5);
  doc.setDrawColor(50, 50, 50);
  doc.line(summaryLabelX, yPosition - 1.5, summaryValueX, yPosition - 1.5);

  doc.setFont(undefined, 'bold');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text('TOTAL DUE:', summaryLabelX, yPosition + 3);
  doc.text(`${settings?.currency || '$'}${parseFloat(consolidatedInvoice.total || 0).toFixed(2)}`, summaryValueX, yPosition + 3, { align: 'right' });

  // Save
  const fileName = `Invoice-${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}
