const pptxgen = require('d:/Multimedia/Projects/Bus Transport Management/Bus Transport Management/Front-end/node_modules/pptxgenjs');

async function test() {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = 'Transport Management System Dashboard';

  // Slide 1 - Title
  const s1 = pres.addSlide();
  s1.background = { color: 'FAF9FE' };
  s1.addText('TRANSPORT MANAGEMENT SYSTEM', { x: 0.8, y: 1.8, fontSize: 32, bold: true, color: '7C3AED' });
  s1.addText('Smart Bus Gate Entry & Exit Tracking', { x: 0.8, y: 2.6, fontSize: 16, color: '64748B' });
  s1.addText('Dashboard Report', { x: 0.8, y: 3.5, fontSize: 24, bold: true, color: '1E1B4B' });
  s1.addText('Report generation date: 18-11-2026', { x: 0.8, y: 4.4, fontSize: 14, color: '7C3AED' });

  // Slide 2 - Overall Summary
  const s2 = pres.addSlide();
  s2.addText('Overall Transport Summary', { x: 0.8, y: 0.6, fontSize: 22, bold: true, color: '1E1B4B' });
  s2.addText('Key gate entry, exit, and bus availability indicators', { x: 0.8, y: 1.1, fontSize: 13, color: '64748B' });
  
  const cards = [
    { title: 'Total Registered Buses', val: '24' },
    { title: 'Buses Currently Inside', val: '8' },
    { title: 'Total IN Today', val: '32' },
    { title: 'Total OUT Today', val: '24' },
    { title: 'Total Headcount', val: '840' }
  ];
  cards.forEach((c, i) => {
    const x = 0.8 + i * 2.35;
    s2.addShape(pres.ShapeType.roundRect, { x, y: 1.8, w: 2.2, h: 2.4, fill: { color: 'FFFFFF' }, line: { color: '7C3AED', width: 1.5 } });
    s2.addText(c.title, { x: x + 0.1, y: 2.0, w: 2.0, h: 0.6, fontSize: 12, bold: true, color: '64748B', align: 'center' });
    s2.addText(c.val, { x: x + 0.1, y: 2.7, w: 2.0, h: 0.8, fontSize: 28, bold: true, color: '7C3AED', align: 'center' });
  });

  // Slide 3 - Movement Analytics
  const s3 = pres.addSlide();
  s3.addText('Bus Movement Analytics', { x: 0.8, y: 0.6, fontSize: 22, bold: true, color: '1E1B4B' });
  const chartData = [
    { name: 'Bus IN', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], values: [18, 22, 25, 20, 24, 15, 10] },
    { name: 'Bus OUT', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], values: [16, 20, 24, 19, 23, 14, 9] }
  ];
  s3.addChart(pres.ChartType.bar, chartData, { x: 0.8, y: 1.6, w: 11.5, h: 5.0, barDir: 'col', chartColors: ['10B981', 'EF4444'] });

  // Slide 4 - Route Analytics
  const s4 = pres.addSlide();
  s4.addText('Route Analytics & Fuel Kilometres', { x: 0.8, y: 0.6, fontSize: 22, bold: true, color: '1E1B4B' });
  const routeRows = [
    [{ text: 'Route Name', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Bus Movements', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Completed Trips', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Est. Kilometres', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Headcount', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } }],
    [{ text: 'North Campus Shuttle' }, { text: '18' }, { text: '9' }, { text: '225.0 KM' }, { text: '360' }],
    [{ text: 'South Factory Express' }, { text: '14' }, { text: '7' }, { text: '140.0 KM' }, { text: '280' }]
  ];
  s4.addTable(routeRows, { x: 0.8, y: 1.6, w: 11.5, colW: [3.5, 2.0, 2.0, 2.0, 2.0] });

  // Slide 5 - Shift Analytics
  const s5 = pres.addSlide();
  s5.addText('Shift Analytics & Passenger Distribution', { x: 0.8, y: 0.6, fontSize: 22, bold: true, color: '1E1B4B' });
  const shiftRows = [
    [{ text: 'Shift Name', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'IN Scans', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'OUT Scans', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Total Movements', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Headcount', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } }],
    [{ text: 'General Morning (06:00 - 14:00)' }, { text: '16' }, { text: '4' }, { text: '20' }, { text: '420' }],
    [{ text: 'Evening Shift (14:00 - 22:00)' }, { text: '8' }, { text: '12' }, { text: '20' }, { text: '350' }]
  ];
  s5.addTable(shiftRows, { x: 0.8, y: 1.6, w: 11.5, colW: [3.5, 2.0, 2.0, 2.0, 2.0] });

  // Slide 6 - Recent Activity
  const s6 = pres.addSlide();
  s6.addText('Recent Bus Activity & Gate Ledger', { x: 0.8, y: 0.6, fontSize: 22, bold: true, color: '1E1B4B' });
  const recentRows = [
    [{ text: 'Bus Number', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Transit Route', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Movement', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Date & Time', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } },
     { text: 'Gate Officer', options: { bold: true, fill: '7C3AED', color: 'FFFFFF' } }],
    [{ text: 'TN 45 AB 1001' }, { text: 'North Campus' }, { text: 'IN' }, { text: '18-11-2026, 08:30' }, { text: 'Security Officer' }],
    [{ text: 'TN 45 AB 1002' }, { text: 'South Factory' }, { text: 'OUT' }, { text: '18-11-2026, 08:35' }, { text: 'Security Officer' }]
  ];
  s6.addTable(recentRows, { x: 0.8, y: 1.6, w: 11.5, colW: [2.5, 3.0, 1.5, 2.5, 2.0] });

  const buf = await pres.write('nodebuffer');
  console.log('Presentation generated successfully! Size:', buf.length);
}

test().catch(e => console.error('Error:', e));
