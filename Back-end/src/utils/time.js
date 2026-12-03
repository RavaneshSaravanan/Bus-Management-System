const { DateTime } = require('luxon');

const now = (tz) => DateTime.now().setZone(tz);

// from/to are 'YYYY-MM-DD' strings in the application timezone. Returns an inclusive JS Date range.
function dayRange(from, to, tz, defaults) {
  const parse = (s, fallback) => {
    if (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const d = DateTime.fromISO(s, { zone: tz });
      if (d.isValid) return d;
    }
    return fallback;
  };
  const today = now(tz);
  const f = parse(from, defaults?.from || today);
  const t = parse(to, defaults?.to || today);
  return { start: f.startOf('day').toJSDate(), end: t.endOf('day').toJSDate(), from: f.toISODate(), to: t.toISODate() };
}

const toZone = (date, tz) => DateTime.fromJSDate(new Date(date)).setZone(tz);
const fmt = (date, tz, pattern = 'dd LLL yyyy, HH:mm:ss') => (date ? toZone(date, tz).toFormat(pattern) : '');
const dayKey = (date, tz) => toZone(date, tz).toFormat('yyyy-LL-dd');
const monthKey = (date, tz) => toZone(date, tz).toFormat('yyyy-LL');
const hourKey = (date, tz) => toZone(date, tz).toFormat('HH');

function duration(from, to = new Date()) {
  const mins = Math.max(0, Math.round((new Date(to) - new Date(from)) / 60000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

module.exports = { now, dayRange, fmt, dayKey, monthKey, hourKey, duration, DateTime };
