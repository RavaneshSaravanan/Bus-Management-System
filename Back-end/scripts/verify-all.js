const mongoose = require('mongoose');
const env = require('../src/config/env');
const app = require('../src/app');
const User = require('../src/models/User');
const Bus = require('../src/models/Bus');
const RouteModel = require('../src/models/Route');
const Shift = require('../src/models/Shift');
const Setting = require('../src/models/Setting');
const { ROLES } = require('../src/config/constants');
const { seedUsers, seedMasterData } = require('../src/scripts/seed');

let server;
const PORT = 5098;
const BASE = `http://127.0.0.1:${PORT}/api`;

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    passCount++;
    console.log(`  [PASS] ${message}`);
  } else {
    failCount++;
    console.error(`  [FAIL] ${message}`);
  }
}

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

async function runVerification() {
  console.log('====================================================');
  console.log('  BUS MANAGEMENT SYSTEM — FULL INTEGRATION TEST SUITE');
  console.log('====================================================\n');

  // 1. Database Connection & Seeding
  console.log('1. DATABASE CONNECTION & SEED VERIFICATION');
  await mongoose.connect(env.mongoUri);
  assert(mongoose.connection.readyState === 1, 'MongoDB connection established');
  await seedMasterData();
  await seedUsers();

  // Verify accounts in DB
  const saDoc = await User.findOne({ username: 'superadmin' });
  const adDoc = await User.findOne({ username: 'admin' });
  const seDoc = await User.findOne({ username: 'security' });

  assert(!!saDoc && saDoc.role === ROLES.SUPER_ADMIN, 'superadmin account exists with role SUPER_ADMIN');
  assert(!!adDoc && adDoc.role === ROLES.ADMIN, 'admin account exists with role ADMIN');
  assert(!!seDoc && seDoc.role === ROLES.SECURITY, 'security account exists with role SECURITY');

  // Start HTTP Server
  server = app.listen(PORT);
  console.log(`\n2. AUTHENTICATION & DEFAULT ACCOUNTS LOGIN`);

  // 2. Login as Super Admin
  const saLogin = await request('POST', '/auth/login', { username: 'superadmin', password: 'superadmin123' });
  assert(saLogin.status === 200 && saLogin.data.token, 'Super Admin logs in with superadmin / superadmin123');
  const SA_TOKEN = saLogin.data?.token;
  assert(saLogin.data?.user?.role === 'SUPER_ADMIN', 'Super Admin received role SUPER_ADMIN in user profile');

  // Login as Admin
  const adLogin = await request('POST', '/auth/login', { username: 'admin', password: 'admin123' });
  assert(adLogin.status === 200 && adLogin.data.token, 'Admin logs in with admin / admin123');
  const AD_TOKEN = adLogin.data?.token;
  assert(adLogin.data?.user?.role === 'ADMIN', 'Admin received role ADMIN in user profile');

  // Login as Security
  const seLogin = await request('POST', '/auth/login', { username: 'security', password: 'security123' });
  assert(seLogin.status === 200 && seLogin.data.token, 'Security logs in with security / security123');
  const SE_TOKEN = seLogin.data?.token;
  assert(seLogin.data?.user?.role === 'SECURITY', 'Security received role SECURITY in user profile');

  // Invalid login check
  const badLogin = await request('POST', '/auth/login', { username: 'superadmin', password: 'wrongpassword' });
  assert(badLogin.status === 401, 'Invalid password correctly rejected with 401');

  // 3. ROLE-BASED ACCESS CONTROL (RBAC)
  console.log(`\n3. ROLE-BASED ACCESS CONTROL (RBAC) & PERMISSIONS`);
  // Settings: SA allowed, Admin forbidden, Security forbidden
  const saSettings = await request('GET', '/settings', null, SA_TOKEN);
  assert(saSettings.status === 200, 'Super Admin can access /settings');
  const adSettings = await request('GET', '/settings', null, AD_TOKEN);
  assert(adSettings.status === 403, 'Admin is blocked from /settings (403 Forbidden)');
  const seSettings = await request('GET', '/settings', null, SE_TOKEN);
  assert(seSettings.status === 403, 'Security is blocked from /settings (403 Forbidden)');

  // Reports: SA & Admin allowed, Security forbidden
  const adReports = await request('GET', '/reports/daily', null, AD_TOKEN);
  assert(adReports.status === 200, 'Admin can access reports');
  const seReports = await request('GET', '/reports/daily', null, SE_TOKEN);
  assert(seReports.status === 403, 'Security is blocked from reports (403 Forbidden)');

  // Unauthenticated call
  const noAuth = await request('GET', '/dashboard/summary');
  assert(noAuth.status === 401, 'Unauthenticated access rejected with 401');

  // 4. FLEET, ROUTE & SHIFT MASTER DATA
  console.log(`\n4. FLEET BUSES & QR CODE ENGINE`);
  const testReg = `TEST-${Date.now().toString().slice(-5)}`;
  
  // Fetch existing route and shift
  const routesRes = await request('GET', '/routes', null, SA_TOKEN);
  assert(routesRes.status === 200 && routesRes.data.items.length > 0, 'Routes loaded successfully');
  const testRoute = routesRes.data.items[0];

  const shiftsRes = await request('GET', '/shifts', null, SA_TOKEN);
  assert(shiftsRes.status === 200 && shiftsRes.data.items.length > 0, 'Shifts loaded successfully');
  const testShift = shiftsRes.data.items[0];

  // Create Bus
  const busCreate = await request('POST', '/buses', {
    regNo: testReg,
    name: 'Test Electric Shuttle',
    routeId: testRoute._id,
    isActive: true,
  }, SA_TOKEN);
  assert(busCreate.status === 201 && busCreate.data.item?._id, `Bus ${testReg} registered successfully`);
  const testBusId = busCreate.data.item?._id;

  // Duplicate registration check
  const dupBus = await request('POST', '/buses', { regNo: testReg }, SA_TOKEN);
  assert(dupBus.status === 409, 'Duplicate bus registration prevented (409 Conflict)');

  // Generate & Fetch QR Code
  const qrRes = await request('GET', `/buses/${testBusId}/qr`, null, SA_TOKEN);
  assert(qrRes.status === 200 && qrRes.data.dataUrl && qrRes.data.code, 'QR code successfully generated as PNG data URL');
  const qrCodeString = qrRes.data.code;

  // 5. GATE SCANNER WORKFLOW (LOOKUP, IN, OUT, HEADCOUNT)
  console.log(`\n5. GATE SCANNER IN/OUT TRANSACTIONS & HEADCOUNT`);
  
  // Gate lookup by QR code string
  const lookup = await request('GET', `/gate/lookup?code=${encodeURIComponent(qrCodeString)}`, null, SE_TOKEN);
  assert(lookup.status === 200 && lookup.data.bus?.regNo === testReg, 'Gate lookup identified bus by QR code');
  assert(lookup.data.bus?.nextType === 'IN', 'Initial state expects IN');

  // Check IN
  const scanIn = await request('POST', '/gate/record', {
    busId: testBusId,
    routeId: testRoute._id,
    shiftId: testShift._id,
    headcount: 32,
    expectedType: 'IN',
    source: 'QR',
  }, SE_TOKEN);
  assert(scanIn.status === 201 && scanIn.data.transaction?.type === 'IN', 'Bus checked IN successfully with 32 passengers');

  // Verify duplicate window block when rapid re-scan occurs
  const dupScan = await request('POST', '/gate/record', {
    busId: testBusId,
    routeId: testRoute._id,
    shiftId: testShift._id,
    headcount: 30,
    expectedType: 'OUT',
    source: 'QR',
  }, SE_TOKEN);
  assert(dupScan.status === 409 && dupScan.data.code === 'DUPLICATE_SCAN', 'Duplicate scan within protection window blocked (409 DUPLICATE_SCAN)');

  // Now temporarily set duplicateScanWindowSeconds to 0 to simulate time elapsed for immediate exit
  await request('PUT', '/settings', { duplicateScanWindowSeconds: 0 }, SA_TOKEN);

  // Check OUT (completes round-trip)
  const scanOut = await request('POST', '/gate/record', {
    busId: testBusId,
    routeId: testRoute._id,
    shiftId: testShift._id,
    headcount: 28,
    expectedType: 'OUT',
    source: 'QR',
  }, SE_TOKEN);
  assert(scanOut.status === 201 && scanOut.data.transaction?.type === 'OUT', 'Bus checked OUT successfully with 28 passengers');
  assert(scanOut.data.transaction?.tripCompleted === true, 'Round-trip marked as completed upon exit');

  // Restore duplicate window setting
  await request('PUT', '/settings', { duplicateScanWindowSeconds: 30 }, SA_TOKEN);

  // 6. DASHBOARD & REPORT METRICS
  console.log(`\n6. DASHBOARD METRICS & REAL-TIME STATS`);
  const dashSummary = await request('GET', '/dashboard/summary', null, SA_TOKEN);
  assert(dashSummary.status === 200, 'Dashboard summary returns live database statistics');
  assert(dashSummary.data.totalBuses > 0, `Total registered buses: ${dashSummary.data.totalBuses}`);
  assert(dashSummary.data.headcountToday >= 60, `Headcount tracked: ${dashSummary.data.headcountToday}`);
  assert(dashSummary.data.tripsToday >= 1, `Completed trips: ${dashSummary.data.tripsToday}`);

  // Test reports
  const dailyReport = await request('GET', '/reports/daily', null, SA_TOKEN);
  assert(dailyReport.status === 200 && Array.isArray(dailyReport.data.rows), 'Daily Report generated with verified rows');

  // Cleanup test bus
  await Bus.deleteOne({ _id: testBusId });
  console.log(`\nCleaned up test bus ${testReg}`);

  console.log('\n====================================================');
  console.log(`TEST SUMMARY: ${passCount} PASSED, ${failCount} FAILED`);
  console.log('====================================================\n');

  server.close();
  await mongoose.disconnect();
  process.exit(failCount === 0 ? 0 : 1);
}

runVerification().catch((err) => {
  console.error('Fatal test error:', err);
  if (server) server.close();
  process.exit(1);
});
