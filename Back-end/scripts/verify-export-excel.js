require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const ExcelJS = require('exceljs');
const { exportMovementExcel } = require('../src/services/export');
const Setting = require('../src/models/Setting');
const { Writable } = require('stream');

class MockResponse extends Writable {
  constructor() {
    super();
    this.chunks = [];
    this.headers = {};
    this.statusCode = 200;
  }
  _write(chunk, encoding, callback) {
    this.chunks.push(chunk);
    callback();
  }
  setHeader(k, v) {
    this.headers[k.toLowerCase()] = v;
  }
  getBuffer() {
    return Buffer.concat(this.chunks);
  }
}

async function run() {
  console.log('Connecting to database…');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected.');

  const settings = await Setting.get();
  const mockRes = new MockResponse();

  console.log('Generating Excel movement report via exportMovementExcel…');
  await exportMovementExcel({}, settings, mockRes);

  const buf = mockRes.getBuffer();
  console.log('Generated Excel file size:', buf.length, 'bytes');

  if (buf.length < 1000) {
    throw new Error('Generated Excel file is suspiciously small');
  }

  const contentDisp = mockRes.headers['content-disposition'];
  console.log('Content-Disposition:', contentDisp);
  if (!contentDisp || !contentDisp.includes('Bus_Movement_Report_')) {
    throw new Error(`Content-Disposition does not match expected filename: ${contentDisp}`);
  }

  // Parse with ExcelJS to inspect columns
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);

  const ws = wb.getWorksheet('Bus Movement Report');
  if (!ws) throw new Error('Worksheet "Bus Movement Report" not found in workbook');

  const expectedHeaders = [
    'Transaction ID',
    'Bus Number',
    'Route',
    'Route Distance (KM)',
    'Shift',
    'IN/OUT Status',
    'Date',
    'Time',
    'Headcount',
    'Security User',
    'Gate Information',
  ];

  const headerRow = ws.getRow(6);
  expectedHeaders.forEach((expected, i) => {
    const val = headerRow.getCell(i + 1).value;
    if (val !== expected) {
      throw new Error(`Column ${i + 1} header mismatch. Expected "${expected}", got "${val}"`);
    }
  });

  console.log('All 11 required columns verified successfully in Row 6:');
  expectedHeaders.forEach((h, i) => console.log(`  ${i + 1}. ${h}`));

  const views = ws.views || [];
  console.log('Worksheet views:', JSON.stringify(views));
  const hasFrozen = views.some(v => v.state === 'frozen' && v.ySplit === 6);
  if (!hasFrozen) {
    console.warn('Warning: Freeze pane check did not find exact match');
  } else {
    console.log('Header row frozen at row 6: YES');
  }

  console.log('AutoFilter settings:', JSON.stringify(ws.autoFilter));

  console.log('\nEXCEL VERIFICATION PASSED SUCCESSFULLY!\n');
  process.exit(0);
}

run().catch((e) => {
  console.error('FAILED:', e);
  process.exit(1);
});
