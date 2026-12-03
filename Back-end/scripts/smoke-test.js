/*
 * End-to-end workflow check against a RUNNING server (npm start in another terminal).
 *   BASE_URL=http://localhost:5000 SA_USER=superadmin SA_PASS=... node scripts/smoke-test.js
 * It creates its own test data (prefixed SMOKE) and checks the full gate workflow + permissions.
 */
const BASE = process.env.BASE_URL || 'http://localhost:5000';
const SA_USER = process.env.SA_USER || process.env.SUPERADMIN_USERNAME || 'superadmin';
const SA_PASS = process.env.SA_PASS || process.env.SUPERADMIN_PASSWORD;
if (!SA_PASS) { console.error('Set SA_PASS (Super Admin password)'); process.exit(1); }

let passed = 0; let failed = 0;
const ok = (cond, label, extra = '') => { if (cond) { passed += 1; console.log('  PASS', label); } else { failed += 1; console.log('  FAIL', label, extra); } };

async function call(method, url, { token, body, raw } = {}) {
  const res = await fetch(BASE + '/api' + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) return res;
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}

(async () => {
  const run = Date.now().toString().slice(-6);
  console.log('1. Login for all three roles');
  const sa = await call('POST', '/auth/login', { body: { username: SA_USER, password: SA_PASS } });
  ok(sa.status === 200 && sa.data.token, 'Super Admin login');
  const SAT = sa.data.token;
  const pwd = 'Smoke@1234';
  const admin = await call('POST', '/users', { token: SAT, body: { name: 'Smoke Admin', username: `smoke_admin_${run}`, password: pwd, role: 'ADMIN' } });
  const sec = await call('POST', '/users', { token: SAT, body: { name: 'Smoke Security', username: `smoke_sec_${run}`, password: pwd, role: 'SECURITY' } });
  ok(admin.status === 201 && sec.status === 201, 'Create Admin and Security users');
  ok(!JSON.stringify(sec.data).includes('passwordHash'), 'Password hash never returned');
  const AT = (await call('POST', '/auth/login', { body: { username: `smoke_admin_${run}`, password: pwd } })).data.token;
  const ST = (await call('POST', '/auth/login', { body: { username: `smoke_sec_${run}`, password: pwd } })).data.token;
  ok(AT && ST, 'Admin and Security login');
  ok((await call('POST', '/auth/login', { body: { username: SA_USER, password: 'wrong' } })).status === 401, 'Wrong password rejected');

  console.log('2. Settings, routes, shifts');
  await call('PUT', '/settings', { token: SAT, body: { duplicateScanWindowSeconds: 0 } });
  const route = await call('POST', '/routes', { token: SAT, body: { name: `SMOKE Route ${run}`, code: `SR${run}`, distanceKm: 18 } });
  const shift = await call('POST', '/shifts', { token: SAT, body: { name: `SMOKE Shift ${run}`, startTime: '06:00', endTime: '14:00' } });
  ok(route.status === 201 && shift.status === 201, 'Super Admin creates route and shift');
  ok((await call('POST', '/routes', { token: SAT, body: { name: `SMOKE Route ${run}`, code: `X${run}`, distanceKm: 5 } })).status === 409, 'Duplicate route name rejected');
  const routeId = route.data.item._id; const shiftId = shift.data.item._id;

  console.log('3. Bus creation and QR');
  const reg = `TN ${run.slice(0, 2)} AB ${run.slice(2)}`;
  const bus = await call('POST', '/buses', { token: SAT, body: { regNo: reg, name: 'Smoke bus', routeId } });
  ok(bus.status === 201, 'Create bus');
  const busId = bus.data.item._id;
  ok((await call('POST', '/buses', { token: SAT, body: { regNo: reg.replace(/ /g, '') } })).status === 409, 'Duplicate registration (any spacing) rejected');
  const qr = await call('GET', `/buses/${busId}/qr`, { token: SAT });
  ok(qr.status === 200 && qr.data.dataUrl.startsWith('data:image/png'), 'QR image generated');

  console.log('4. Role restrictions (enforced in the API)');
  ok((await call('POST', '/buses', { token: ST, body: { regNo: 'XX 11 YY 2222' } })).status === 403, 'Security cannot create bus');
  ok((await call('POST', '/routes', { token: AT, body: { name: 'nope', code: 'NO', distanceKm: 1 } })).status === 403, 'Admin cannot edit routes');
  ok((await call('PUT', '/settings', { token: AT, body: { primaryColor: '#000000' } })).status === 403, 'Admin cannot change settings');
  ok((await call('GET', '/reports/daily', { token: ST })).status === 403, 'Security cannot open reports');
  ok((await call('POST', '/users', { token: AT, body: { name: 'x', username: 'xxx', password: pwd, role: 'SUPER_ADMIN' } })).status === 403, 'Admin cannot create Super Admin');
  ok((await call('GET', '/dashboard/summary', { token: AT })).status === 200, 'Admin can open dashboard');
  ok((await call('GET', '/dashboard/summary')).status === 401, 'Unauthenticated request rejected');

  console.log('5. Scanner workflow: IN -> OUT -> IN');
  const look = await call('GET', `/gate/lookup?code=${encodeURIComponent(qr.data.code)}`, { token: ST });
  ok(look.status === 200 && look.data.bus.nextType === 'IN', 'Lookup says next scan is IN');
  const scan = (expectedType, headcount = 25) => call('POST', '/gate/record', { token: ST, body: { busId, routeId, shiftId, headcount, expectedType } });
  const s1 = await scan('IN'); ok(s1.status === 201 && s1.data.transaction.type === 'IN', 'First scan = IN');
  const s2 = await scan('OUT', 30); ok(s2.status === 201 && s2.data.transaction.type === 'OUT' && s2.data.transaction.tripCompleted, 'Second scan = OUT (trip completed)');
  const s3 = await scan('IN', 20); ok(s3.status === 201 && s3.data.transaction.type === 'IN', 'Third scan = IN');
  ok((await call('POST', '/gate/record', { token: ST, body: { busId, routeId, shiftId, headcount: -4 } })).status === 400, 'Negative headcount rejected');
  ok((await call('POST', '/gate/record', { token: ST, body: { busId, routeId, shiftId, headcount: 'abc' } })).status === 400, 'Non-numeric headcount rejected');
  const stale = await scan('IN'); ok(stale.status === 409, 'Stale screen (expected IN but bus is IN) rejected');

  console.log('6. Concurrency: 6 simultaneous scans, exactly one wins');
  const results = await Promise.all(Array.from({ length: 6 }, () => scan('OUT', 10)));
  ok(results.filter((r) => r.status === 201).length === 1, 'Only one concurrent scan accepted', JSON.stringify(results.map((r) => r.status)));

  console.log('7. Duplicate-scan window');
  await call('PUT', '/settings', { token: SAT, body: { duplicateScanWindowSeconds: 60 } });
  const d = await scan(undefined, 5); ok(d.status === 409 && d.data.code === 'DUPLICATE_SCAN', 'Rapid re-scan blocked by window');
  await call('PUT', '/settings', { token: SAT, body: { duplicateScanWindowSeconds: 0 } });

  console.log('8. Manual correction (audit trail, no overwrite)');
  const cur = (await call('GET', `/gate/bus/${busId}`, { token: ST })).data.bus.currentStatus;
  const fix = await call('POST', '/gate/correct', { token: ST, body: { busId, newStatus: cur === 'IN' ? 'OUT' : 'IN', reason: 'Left through the east gate' } });
  ok(fix.status === 201 && fix.data.transaction.isCorrection && fix.data.transaction.originalStatus === cur, 'Correction recorded with original value');
  ok((await call('POST', '/gate/correct', { token: ST, body: { busId, newStatus: 'IN', reason: 'x' } })).status === 400, 'Correction without a proper reason rejected');

  console.log('9. Dashboard, reports, exports');
  const sum = await call('GET', '/dashboard/summary', { token: AT });
  ok(sum.data.enteredToday >= 2 && sum.data.exitedToday >= 2 && sum.data.headcountToday >= 85, 'Dashboard counts reflect scans', JSON.stringify(sum.data));
  ok(sum.data.kmToday >= 18, 'Route km counted for completed trip', String(sum.data.kmToday));
  for (const t of ['daily', 'monthly', 'bus-history', 'route-wise', 'shift-wise', 'headcount', 'kilometres', 'inside', 'security-activity']) {
    const r = await call('GET', `/reports/${t}`, { token: AT });
    ok(r.status === 200 && Array.isArray(r.data.rows), `Report: ${t}`);
  }
  const km = await call('GET', `/reports/kilometres?busId=${busId}`, { token: AT });
  const val = (re) => km.data.summary.find((x) => re.test(x.label)).value;
  ok(val(/movements/i) === 4 && val(/completed trips/i) === 2 && val(/kilometres/i) === 36, 'IN,OUT,IN,OUT = 4 movements, 2 trips, 36 km (no double counting)', JSON.stringify(km.data.summary));
  const xl = await call('GET', '/reports/daily?format=xlsx', { token: AT, raw: true });
  ok(xl.status === 200 && (await xl.arrayBuffer()).byteLength > 1000, 'Excel export');
  const pdf = await call('GET', `/reports/bus-history?format=pdf&busId=${busId}`, { token: AT, raw: true });
  const pb = Buffer.from(await pdf.arrayBuffer());
  ok(pdf.status === 200 && pb.subarray(0, 4).toString() === '%PDF', 'PDF export');
  const logs = await call('GET', '/logs?limit=100', { token: SAT });
  ok(logs.data.items.some((l) => l.action === 'MANUAL_CORRECTION') && logs.data.items.some((l) => l.action === 'BUS_IN'), 'Activity log contains scans and correction');

  console.log('10. Dropdown changes reflect immediately');
  await call('PUT', `/routes/${routeId}`, { token: SAT, body: { isActive: false } });
  const opts = await call('GET', '/gate/options', { token: ST });
  ok(!opts.data.routes.some((r) => r._id === routeId), 'Deactivated route disappears from scanner dropdown');
  ok((await call('DELETE', `/routes/${routeId}`, { token: SAT })).status === 409, 'Route with history cannot be hard-deleted');

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

