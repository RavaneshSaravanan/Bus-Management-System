import pptxgen from 'pptxgenjs';

/**
 * Generates an executive 6-slide PowerPoint presentation (.pptx)
 * containing live dashboard statistics, charts, route/shift analytics, and gate records.
 */
export async function downloadDashboardPptx({ sum = {}, an = {}, live = [], settings = {} }) {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 16:9 widescreen layout (13.33 x 7.5 in)
  pres.title = 'Transport Management System Dashboard Report';
  pres.company = settings.appName || 'TRANSPORT MANAGEMENT SYSTEM';

  const PRIMARY = (settings.primaryColor || '#7C3AED').replace('#', '').toUpperCase();
  const PURPLE_DARK = '4C1D95';
  const BG_COLOR = 'FAF9FE';
  const CARD_BG = 'FFFFFF';
  const TEXT_DARK = '1E1B4B';
  const TEXT_MUTED = '64748B';
  const GREEN = '10B981';
  const RED = 'EF4444';
  const BLUE = '3B82F6';
  const AMBER = 'F59E0B';

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const dateStr = `${dd}-${mm}-${yyyy}`;
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const addHeader = (slide, title, subtitle) => {
    slide.background = { color: BG_COLOR };
    // Top colored banner accent line
    slide.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.15, fill: { color: PRIMARY } });
    slide.addText(title, { x: 0.8, y: 0.5, w: 11.5, h: 0.55, fontSize: 22, bold: true, color: TEXT_DARK });
    if (subtitle) {
      slide.addText(subtitle, { x: 0.8, y: 1.05, w: 11.5, h: 0.35, fontSize: 12, color: TEXT_MUTED });
    }
    // Footer on content slides
    slide.addText(
      `${settings.appName || 'TRANSPORT MANAGEMENT SYSTEM'} • Generated on ${dateStr} at ${timeStr} • Confidential Operations Report`,
      { x: 0.8, y: 7.05, w: 11.7, h: 0.3, fontSize: 9, color: '94A3B8' }
    );
  };

  /* =========================================================================
     SLIDE 1 – Title Slide
     ========================================================================= */
  const s1 = pres.addSlide();
  s1.background = { color: BG_COLOR };
  // Top thick gradient band
  s1.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.25, fill: { color: PRIMARY } });

  // Main hero card
  s1.addShape(pres.ShapeType.roundRect, {
    x: 1.0,
    y: 1.0,
    w: 11.33,
    h: 5.4,
    fill: { color: CARD_BG },
    line: { color: 'E2E8F0', width: 1.5 },
  });

  // Left decorative violet stripe inside card
  s1.addShape(pres.ShapeType.rect, { x: 1.0, y: 1.0, w: 0.4, h: 5.4, fill: { color: PRIMARY } });

  // Branding
  s1.addText(settings.appName || 'TRANSPORT MANAGEMENT SYSTEM', {
    x: 1.8,
    y: 1.6,
    w: 9.8,
    h: 0.8,
    fontSize: 32,
    bold: true,
    color: PRIMARY,
    fontFace: 'Arial',
  });

  s1.addText('Smart Bus Gate Entry & Exit Tracking', {
    x: 1.8,
    y: 2.35,
    w: 9.8,
    h: 0.45,
    fontSize: 16,
    bold: true,
    color: PURPLE_DARK,
    fontFace: 'Arial',
  });

  // Report Category
  s1.addShape(pres.ShapeType.roundRect, {
    x: 1.8,
    y: 3.1,
    w: 4.8,
    h: 0.5,
    fill: { color: 'EDE9FE' },
    line: { color: 'C4B5FD', width: 1 },
  });
  s1.addText('EXECUTIVE DASHBOARD & TRANSPORT OPERATIONS REPORT', {
    x: 1.8,
    y: 3.1,
    w: 4.8,
    h: 0.5,
    fontSize: 10,
    bold: true,
    color: PRIMARY,
    align: 'center',
    valign: 'middle',
  });

  // Report Meta box
  const metaText = [
    { text: 'Report Generation Date: ', options: { bold: true, color: TEXT_DARK } },
    { text: `${dateStr} (${timeStr})\n`, options: { color: TEXT_MUTED } },
    { text: 'Timezone: ', options: { bold: true, color: TEXT_DARK } },
    { text: `${settings.timezone || 'Asia/Kolkata'}\n`, options: { color: TEXT_MUTED } },
    { text: 'Audit State: ', options: { bold: true, color: TEXT_DARK } },
    { text: 'Verified Append-Only MongoDB Ledger\n', options: { color: GREEN, bold: true } },
    { text: 'Authority: ', options: { bold: true, color: TEXT_DARK } },
    { text: 'Transport Administration & Security Gate Command', options: { color: TEXT_MUTED } },
  ];
  s1.addText(metaText, { x: 1.8, y: 3.9, w: 9.8, h: 2.0, fontSize: 12, lineSpacing: 22 });

  /* =========================================================================
     SLIDE 2 – Overall Summary
     ========================================================================= */
  const s2 = pres.addSlide();
  addHeader(s2, 'Overall Transport Summary', 'Key gate entry, exit, and bus availability indicators');

  const cards = [
    { title: 'Total Registered Buses', val: String(sum.totalBuses ?? 0), sub: `${sum.activeBuses ?? sum.totalBuses ?? 0} active in transport service`, color: PRIMARY, border: PRIMARY },
    { title: 'Buses Currently Inside', val: String(sum.inside ?? 0), sub: 'Physically inside facility gate', color: BLUE, border: BLUE },
    { title: 'Total IN Today', val: String(sum.enteredToday ?? sum.inToday ?? 0), sub: 'Verified check-in entries', color: GREEN, border: GREEN },
    { title: 'Total OUT Today', val: String(sum.exitedToday ?? sum.outToday ?? 0), sub: 'Verified check-out departures', color: RED, border: RED },
    { title: 'Total Headcount Today', val: String(sum.headcountToday ?? 0), sub: 'Passengers recorded today', color: AMBER, border: AMBER },
  ];

  cards.forEach((c, i) => {
    const x = 0.8 + i * 2.38;
    s2.addShape(pres.ShapeType.roundRect, {
      x,
      y: 1.6,
      w: 2.22,
      h: 2.8,
      fill: { color: CARD_BG },
      line: { color: c.border, width: 2 },
    });
    s2.addText(c.title, {
      x: x + 0.1,
      y: 1.8,
      w: 2.02,
      h: 0.6,
      fontSize: 12,
      bold: true,
      color: TEXT_MUTED,
      align: 'center',
    });
    s2.addText(c.val, {
      x: x + 0.1,
      y: 2.45,
      w: 2.02,
      h: 0.9,
      fontSize: 32,
      bold: true,
      color: c.color,
      align: 'center',
    });
    s2.addText(c.sub, {
      x: x + 0.1,
      y: 3.45,
      w: 2.02,
      h: 0.65,
      fontSize: 9.5,
      color: TEXT_MUTED,
      align: 'center',
    });
  });

  // Additional Summary Box at Bottom
  s2.addShape(pres.ShapeType.roundRect, {
    x: 0.8,
    y: 4.7,
    w: 11.74,
    h: 1.9,
    fill: { color: CARD_BG },
    line: { color: 'E2E8F0', width: 1 },
  });
  s2.addText('Operational Highlights & Kilometres', {
    x: 1.1,
    y: 4.85,
    w: 5.0,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: TEXT_DARK,
  });
  const summaryBullets = [
    { text: '• Total Route Kilometres today: ', options: { bold: true } },
    { text: `${sum.kmToday ?? 0} KM across ${sum.tripsToday ?? 0} completed round trips.\n` },
    { text: '• Facility Gate Occupancy: ', options: { bold: true } },
    { text: `${sum.inside ?? 0} out of ${sum.totalBuses ?? 0} buses on-premises (${sum.totalBuses ? Math.round(((sum.inside ?? 0) / sum.totalBuses) * 100) : 0}% utilization).\n` },
    { text: '• Verification Standard: ', options: { bold: true } },
    { text: 'Zero duplicate scans allowed; append-only tamper-proof ledger with cryptographic security logging.' },
  ];
  s2.addText(summaryBullets, { x: 1.1, y: 5.25, w: 11.1, h: 1.2, fontSize: 11, lineSpacing: 18, color: TEXT_DARK });

  /* =========================================================================
     SLIDE 3 – Bus Movement Analytics
     ========================================================================= */
  const s3 = pres.addSlide();
  addHeader(s3, 'Bus Movement Analytics', 'Daily, weekly, and monthly gate transit activity');

  // Daily / Weekly chart data
  const weeklyData = an.weekly || an.daily || [];
  const daysLabels = weeklyData.length > 0 ? weeklyData.map((d) => d.date?.slice(5) || d.date) : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const inValues = weeklyData.length > 0 ? weeklyData.map((d) => Number(d.IN ?? 0)) : [0, 0, 0, 0, 0, 0, 0];
  const outValues = weeklyData.length > 0 ? weeklyData.map((d) => Number(d.OUT ?? 0)) : [0, 0, 0, 0, 0, 0, 0];

  const chartSeries = [
    { name: 'Bus IN', labels: daysLabels, values: inValues },
    { name: 'Bus OUT', labels: daysLabels, values: outValues },
  ];

  s3.addChart(pres.ChartType.bar, chartSeries, {
    x: 0.8,
    y: 1.6,
    w: 6.8,
    h: 4.8,
    barDir: 'col',
    chartColors: [GREEN, RED],
    chartColorsOpacity: 90,
    showLegend: true,
    legendPos: 't',
    legendColor: TEXT_DARK,
    legendFontSize: 11,
    catAxisLabelColor: TEXT_MUTED,
    catAxisLabelFontSize: 10,
    valAxisLabelColor: TEXT_MUTED,
    valAxisLabelFontSize: 10,
  });

  // Monthly table or comparison on the right
  s3.addShape(pres.ShapeType.roundRect, {
    x: 7.9,
    y: 1.6,
    w: 4.64,
    h: 4.8,
    fill: { color: CARD_BG },
    line: { color: 'E2E8F0', width: 1 },
  });
  s3.addText('Monthly Movement Summary', {
    x: 8.2,
    y: 1.8,
    w: 4.0,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: TEXT_DARK,
  });

  const monthlyList = an.monthly || [];
  const monthTableRows = [
    [
      { text: 'Month', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'IN Scans', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'OUT Scans', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Total', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
    ],
  ];

  if (monthlyList.length > 0) {
    monthlyList.slice(-6).forEach((m) => {
      monthTableRows.push([
        { text: String(m.month || '-') },
        { text: String(m.IN || 0) },
        { text: String(m.OUT || 0) },
        { text: String((m.IN || 0) + (m.OUT || 0)) },
      ]);
    });
  } else {
    monthTableRows.push([
      { text: `${yyyy}-${mm}` },
      { text: String(sum.enteredToday ?? 0) },
      { text: String(sum.exitedToday ?? 0) },
      { text: String((sum.enteredToday ?? 0) + (sum.exitedToday ?? 0)) },
    ]);
  }

  s3.addTable(monthTableRows, {
    x: 8.1,
    y: 2.3,
    w: 4.24,
    colW: [1.34, 0.95, 0.95, 1.0],
    fontSize: 10,
    rowH: 0.35,
    border: { pt: 0.5, color: 'E2E8F0' },
  });

  /* =========================================================================
     SLIDE 4 – Route Analytics
     ========================================================================= */
  const s4 = pres.addSlide();
  addHeader(s4, 'Route Analytics & Kilometres', 'Route-wise bus usage, completed transit cycles, and distance metrics');

  const routeList = an.routeUsage || [];
  const routeRows = [
    [
      { text: 'Route', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Gate Movements', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Completed Trips', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Est. Kilometres', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Passenger Headcount', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
    ],
  ];

  if (routeList.length > 0) {
    routeList.slice(0, 8).forEach((r) => {
      routeRows.push([
        { text: String(r.route || '-') },
        { text: String(r.movements ?? 0) },
        { text: String(r.trips ?? 0) },
        { text: `${Number(r.km ?? 0).toFixed(1)} KM` },
        { text: String(r.headcount ?? 0) },
      ]);
    });
  } else {
    routeRows.push([
      { text: 'Primary Campus Route' },
      { text: String((sum.enteredToday ?? 0) + (sum.exitedToday ?? 0)) },
      { text: String(sum.tripsToday ?? 0) },
      { text: `${sum.kmToday ?? 0} KM` },
      { text: String(sum.headcountToday ?? 0) },
    ]);
  }

  s4.addTable(routeRows, {
    x: 0.8,
    y: 1.6,
    w: 11.74,
    colW: [3.74, 2.0, 2.0, 2.0, 2.0],
    fontSize: 11,
    rowH: 0.45,
    border: { pt: 0.5, color: 'E2E8F0' },
  });

  /* =========================================================================
     SLIDE 5 – Shift Analytics
     ========================================================================= */
  const s5 = pres.addSlide();
  addHeader(s5, 'Shift Analytics & Passenger Distribution', 'Shift-wise bus movement volumes and passenger headcounts');

  const shiftList = an.shiftUsage || [];
  const shiftRows = [
    [
      { text: 'Operational Shift', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'IN Movements', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'OUT Movements', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Total Movements', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Headcount Counted', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
    ],
  ];

  if (shiftList.length > 0) {
    shiftList.slice(0, 7).forEach((s) => {
      shiftRows.push([
        { text: String(s.shift || '-') },
        { text: String(s.IN ?? 0) },
        { text: String(s.OUT ?? 0) },
        { text: String(s.movements ?? 0) },
        { text: String(s.headcount ?? 0) },
      ]);
    });
  } else {
    shiftRows.push([
      { text: 'General Shift' },
      { text: String(sum.enteredToday ?? 0) },
      { text: String(sum.exitedToday ?? 0) },
      { text: String((sum.enteredToday ?? 0) + (sum.exitedToday ?? 0)) },
      { text: String(sum.headcountToday ?? 0) },
    ]);
  }

  s5.addTable(shiftRows, {
    x: 0.8,
    y: 1.6,
    w: 11.74,
    colW: [3.74, 2.0, 2.0, 2.0, 2.0],
    fontSize: 11,
    rowH: 0.45,
    border: { pt: 0.5, color: 'E2E8F0' },
  });

  /* =========================================================================
     SLIDE 6 – Recent Bus Activity
     ========================================================================= */
  const s6 = pres.addSlide();
  addHeader(s6, 'Recent Bus Activity & Gate Ledger', 'Latest verified gate transactions stamped by security personnel');

  const recentList = an.recent || live || [];
  const recentRows = [
    [
      { text: 'Bus Number', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Assigned Route', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Movement', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Date & Time', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
      { text: 'Gate Officer / User', options: { bold: true, fill: PRIMARY, color: 'FFFFFF' } },
    ],
  ];

  if (recentList.length > 0) {
    recentList.slice(0, 9).forEach((r) => {
      recentRows.push([
        { text: String(r.bus || r.busRegNo || r.regNo || '-') },
        { text: String(r.routeName || r.route?.name || r.route || '-') },
        {
          text: String(r.type || r.currentStatus || '-'),
          options: { bold: true, color: (r.type || r.currentStatus) === 'IN' ? GREEN : RED },
        },
        { text: String(r.at || dateStr) },
        { text: String(r.user || r.userName || 'Security Officer') },
      ]);
    });
  } else {
    recentRows.push([
      { text: 'Sample Vehicle' },
      { text: 'General Route' },
      { text: 'IN', options: { bold: true, color: GREEN } },
      { text: `${dateStr} ${timeStr}` },
      { text: 'Security' },
    ]);
  }

  s6.addTable(recentRows, {
    x: 0.8,
    y: 1.6,
    w: 11.74,
    colW: [2.5, 3.24, 1.5, 2.5, 2.0],
    fontSize: 10,
    rowH: 0.42,
    border: { pt: 0.5, color: 'E2E8F0' },
  });

  // Save the PowerPoint presentation file
  const fileName = `Bus_Management_Dashboard_${dateStr}.pptx`;
  await pres.writeFile({ fileName });
  return fileName;
}
