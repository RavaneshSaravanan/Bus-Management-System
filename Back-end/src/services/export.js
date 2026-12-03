const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { DateTime } = require('luxon');
const BusTransaction = require('../models/BusTransaction');
const Bus = require('../models/Bus');
const RouteModel = require('../models/Route');
const Shift = require('../models/Shift');
const User = require('../models/User');
const { buildMatch, routeMap, round } = require('./stats');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

function logoInfo(settings) {
  if (!settings.logoFile) return null;
  const p = path.join(UPLOAD_DIR, path.basename(settings.logoFile));
  if (!fs.existsSync(p)) return null;
  const ext = path.extname(p).toLowerCase();
  return { path: p, ext: ext === '.png' ? 'png' : 'jpeg' };
}

const hex = (c) => (c || '#7c3aed').replace('#', '').toUpperCase();

async function toExcel(report, settings, res, filename) {
  const wb = new ExcelJS.Workbook();
  wb.creator = settings.appName;
  const ws = wb.addWorksheet(report.title.slice(0, 31), { views: [{ state: 'frozen', ySplit: 6 }] });
  const logo = logoInfo(settings);
  if (logo) {
    const id = wb.addImage({ buffer: fs.readFileSync(logo.path), extension: logo.ext });
    ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 110, height: 44 } });
  }
  const ncol = Math.max(report.columns.length, 4);
  ws.getCell('C1').value = settings.appName;
  ws.getCell('C1').font = { bold: true, size: 14, color: { argb: 'FF' + hex(settings.primaryColor) } };
  ws.getCell('C2').value = report.title;
  ws.getCell('C2').font = { bold: true, size: 12 };
  ws.getCell('C3').value = report.filters;
  ws.getCell('C4').value = `Generated: ${report.generatedAt}`;
  ws.getCell('C4').font = { color: { argb: 'FF6B7280' } };

  const headerRow = ws.getRow(6);
  report.columns.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.label;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + hex(settings.primaryColor) } };
    cell.alignment = { horizontal: c.align === 'right' ? 'right' : 'left', vertical: 'middle', wrapText: true };
  });
  headerRow.height = 22;

  report.rows.forEach((r, ri) => {
    const row = ws.getRow(7 + ri);
    report.columns.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      const raw = r[c.key] ?? '';
      let val = raw;
      if (typeof raw === 'string' && /^\d+\s*(pax|passengers)?$/i.test(raw.trim())) {
        const parsed = parseInt(raw, 10);
        if (!isNaN(parsed)) val = parsed;
      }
      cell.value = val;
      cell.alignment = { horizontal: c.align === 'right' ? 'right' : 'left', vertical: 'middle', wrapText: true };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } } };
      if (typeof val === 'number') {
        cell.numFmt = Number.isInteger(val) ? '#,##0' : '#,##0.0';
      }
      if (ri % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9F8FF' } };
    });
  });

  let r = 7 + report.rows.length + 1;
  report.summary.forEach((s) => {
    ws.getCell(r, 1).value = s.label;
    ws.getCell(r, 1).font = { bold: true };
    ws.getCell(r, 2).value = s.value;
    ws.getCell(r, 2).alignment = { horizontal: 'left' };
    r += 1;
  });
  if (report.notes?.length) {
    r += 1;
    report.notes.forEach((n) => {
      ws.getCell(r, 1).value = `${n.label}: ${n.value}`;
      ws.getCell(r, 1).font = { italic: true, color: { argb: 'FF6B7280' } };
      r += 1;
    });
  }
  for (let i = 1; i <= ncol; i += 1) {
    const col = report.columns[i - 1];
    const longest = Math.max((col?.label || '').length, ...report.rows.slice(0, 200).map((x) => String(x[col?.key] ?? '').length), 8);
    ws.getColumn(i).width = Math.min(longest + 3, 45);
  }
  if (report.rows.length) {
    ws.autoFilter = { from: { row: 6, column: 1 }, to: { row: 6 + report.rows.length, column: report.columns.length } };
  }
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
}

async function exportMovementExcel(query, settings, res) {
  const tz = settings.timezone || 'Asia/Kolkata';
  const { match, from, to } = buildMatch(query, tz);
  const rmap = await routeMap();
  const txns = await BusTransaction.find(match).sort({ timestamp: -1 }).limit(50000).lean();

  const wb = new ExcelJS.Workbook();
  wb.creator = settings.appName || 'TRANSPORT MANAGEMENT SYSTEM';
  const ws = wb.addWorksheet('Bus Movement Report', {
    views: [{ state: 'frozen', ySplit: 6 }],
  });

  const logo = logoInfo(settings);
  if (logo) {
    try {
      const id = wb.addImage({ buffer: fs.readFileSync(logo.path), extension: logo.ext });
      ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 110, height: 44 } });
    } catch { /* ignore logo read error */ }
  }

  const primaryArgb = 'FF' + hex(settings.primaryColor || '#7C3AED');
  ws.getCell('C1').value = settings.appName || 'TRANSPORT MANAGEMENT SYSTEM';
  ws.getCell('C1').font = { bold: true, size: 14, color: { argb: primaryArgb } };

  ws.getCell('C2').value = 'Bus Movement Report';
  ws.getCell('C2').font = { bold: true, size: 12 };

  // Filter criteria string
  const filterParts = [`Period: ${from} to ${to}`];
  if (query.busId) {
    const bus = await Bus.findById(query.busId).select('regNo').lean().catch(() => null);
    if (bus) filterParts.push(`Bus: ${bus.regNo}`);
  }
  if (query.routeId) {
    const route = rmap.get(String(query.routeId));
    if (route) filterParts.push(`Route: ${route.name}`);
  }
  if (query.shiftId) {
    const shift = await Shift.findById(query.shiftId).select('name').lean().catch(() => null);
    if (shift) filterParts.push(`Shift: ${shift.name}`);
  }
  if (query.status === 'IN' || query.status === 'OUT') {
    filterParts.push(`Status: ${query.status}`);
  }
  if (query.userId) {
    const u = await User.findById(query.userId).select('name').lean().catch(() => null);
    if (u) filterParts.push(`Officer: ${u.name}`);
  }
  ws.getCell('C3').value = filterParts.join('  |  ');

  const nowDt = DateTime.now().setZone(tz);
  ws.getCell('C4').value = `Generated: ${nowDt.toFormat('dd-LL-yyyy HH:mm:ss')} (${tz})`;
  ws.getCell('C4').font = { color: { argb: 'FF6B7280' } };

  // Row 6: Column headers (Removed: Recorded By / Security User, Entry Type / Gate Info)
  const columns = [
    { label: 'Transaction ID', width: 28, align: 'center' },
    { label: 'Bus Number', width: 18, align: 'center' },
    { label: 'Route', width: 22, align: 'left' },
    { label: 'Route Distance (KM)', width: 20, align: 'right' },
    { label: 'Shift', width: 20, align: 'left' },
    { label: 'Movement', width: 16, align: 'center' },
    { label: 'Date', width: 14, align: 'center' },
    { label: 'Time', width: 14, align: 'center' },
    { label: 'Headcount', width: 14, align: 'right' },
  ];

  const headerRow = ws.getRow(6);
  headerRow.height = 24;
  columns.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.label;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
    cell.alignment = { horizontal: c.align, vertical: 'middle', wrapText: true };
  });

  let totalIn = 0;
  let totalOut = 0;
  let totalHeadcount = 0;
  let totalKm = 0;

  txns.forEach((t, ri) => {
    const row = ws.getRow(7 + ri);
    const r = rmap.get(String(t.route));
    const dist = r?.distanceKm ?? 0;
    const dt = DateTime.fromJSDate(t.timestamp, { zone: tz });
    const hc = t.isCorrection ? 0 : (t.headcount || 0);

    if (t.type === 'IN') totalIn += 1;
    if (t.type === 'OUT') totalOut += 1;
    totalHeadcount += hc;
    if (t.type === 'OUT' && t.tripCompleted) {
      const tr = rmap.get(String(t.tripRoute));
      totalKm += tr?.distanceKm ?? dist;
    }

    const vals = [
      t._id.toString(),
      t.busRegNo,
      t.routeName || r?.name || '-',
      dist,
      t.shiftName || '-',
      t.type,
      dt.toFormat('dd-LL-yyyy'),
      dt.toFormat('HH:mm:ss'),
      hc,
    ];

    vals.forEach((v, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = v;
      cell.alignment = { horizontal: columns[ci].align, vertical: 'middle' };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } } };

      if (ci === 3) cell.numFmt = '#,##0.0';
      if (ci === 8) cell.numFmt = '#,##0';

      if (ci === 5) {
        cell.font = { bold: true, color: { argb: v === 'IN' ? 'FF15803D' : 'FFB91C1C' } };
      }

      if (ri % 2) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9F8FF' } };
      }
    });
  });

  ws.autoFilter = {
    from: { row: 6, column: 1 },
    to: { row: Math.max(6, 6 + txns.length), column: columns.length },
  };

  columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.width;
  });

  let r = 7 + txns.length + 1;
  const summaryEntries = [
    { label: 'Total Movement Records', value: txns.length },
    { label: 'Total IN Movements', value: totalIn },
    { label: 'Total OUT Movements', value: totalOut },
    { label: 'Total Passenger Headcount', value: totalHeadcount },
    { label: 'Total Completed Route Kilometres', value: `${round(totalKm)} KM` },
  ];

  summaryEntries.forEach((s) => {
    ws.getCell(r, 1).value = s.label;
    ws.getCell(r, 1).font = { bold: true, size: 10 };
    ws.getCell(r, 2).value = s.value;
    ws.getCell(r, 2).font = { bold: true, size: 10 };
    ws.getCell(r, 2).alignment = { horizontal: 'left' };
    r += 1;
  });

  const fileDate = nowDt.toFormat('dd-LL-yyyy');
  const filename = `Bus_Movement_Report_${fileDate}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
}

function toPdf(report, settings, res, filename) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 30, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
  doc.pipe(res);

  const primary = settings.primaryColor || '#7c3aed';
  const left = 30;
  const width = doc.page.width - 60;
  const bottom = doc.page.height - 45;

  const logo = logoInfo(settings);
  let textX = left;
  if (logo) {
    try {
      doc.image(logo.path, left, 26, { fit: [90, 40] });
      textX = left + 100;
    } catch { /* ignore unreadable logo */ }
  }
  doc.fillColor(primary).font('Helvetica-Bold').fontSize(15).text(settings.appName, textX, 28, { lineBreak: false });
  doc.fillColor('#111827').fontSize(12).text(report.title, textX, 47, { lineBreak: false });
  doc.fillColor('#6b7280').font('Helvetica').fontSize(8).text(report.filters, textX, 64, { width: width - (textX - left), lineBreak: false });
  doc.text(`Generated: ${report.generatedAt}`, textX, 75, { lineBreak: false });
  let y = 95;

  const cols = report.columns;
  // proportional widths based on content length
  const weights = cols.map((c) => Math.min(Math.max(c.label.length, ...report.rows.slice(0, 100).map((r) => String(r[c.key] ?? '').length), 5), 38));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => (w / totalW) * width);
  const fs0 = cols.length > 9 ? 6.5 : 7.5;
  const rowH = 16;

  const cut = (text, w) => {
    const s = String(text ?? '');
    const max = Math.max(3, Math.floor((w - 6) / (fs0 * 0.52)));
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
  };
  const header = () => {
    doc.rect(left, y, width, rowH + 2).fill(primary);
    let x = left;
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(fs0);
    cols.forEach((c, i) => {
      doc.text(cut(c.label, widths[i]), x + 3, y + 5, { width: widths[i] - 6, align: c.align === 'right' ? 'right' : 'left', lineBreak: false });
      x += widths[i];
    });
    y += rowH + 2;
  };
  header();
  doc.font('Helvetica').fontSize(fs0);
  report.rows.forEach((r, ri) => {
    if (y + rowH > bottom) {
      doc.addPage();
      y = 35;
      header();
      doc.font('Helvetica').fontSize(fs0);
    }
    if (ri % 2) doc.rect(left, y, width, rowH).fill('#f8f7ff');
    let x = left;
    doc.fillColor('#111827');
    cols.forEach((c, i) => {
      doc.text(cut(r[c.key], widths[i]), x + 3, y + 5, { width: widths[i] - 6, align: c.align === 'right' ? 'right' : 'left', lineBreak: false });
      x += widths[i];
    });
    y += rowH;
  });
  if (!report.rows.length) {
    doc.fillColor('#6b7280').text('No records found for the selected filters.', left, y + 8, { lineBreak: false });
    y += 30;
  }

  y += 14;
  const needed = (report.summary.length + (report.notes?.length || 0) + 2) * 12;
  if (y + needed > bottom) { doc.addPage(); y = 35; }
  doc.fillColor(primary).font('Helvetica-Bold').fontSize(9).text('Summary', left, y, { lineBreak: false });
  y += 14;
  doc.fillColor('#111827').fontSize(8.5);
  report.summary.forEach((s) => {
    doc.font('Helvetica-Bold').text(`${s.label}: `, left, y, { continued: true, lineBreak: false }).font('Helvetica').text(String(s.value), { lineBreak: false });
    y += 12;
  });
  (report.notes || []).forEach((n) => {
    doc.fillColor('#6b7280').font('Helvetica-Oblique').text(`${n.label}: ${n.value}`, left, y, { lineBreak: false });
    y += 11;
  });

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(i);
    doc.fillColor('#9ca3af').font('Helvetica').fontSize(7.5).text(`${settings.appName}  -  Page ${i + 1} of ${range.count}`, left, doc.page.height - 28, { width, align: 'center', lineBreak: false });
  }
  doc.end();
}

module.exports = { toExcel, toPdf, exportMovementExcel };
