export const fmtDateTime = (iso, tz) =>
  iso ? new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(iso)) : '-';

export const fmtTime = (d, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d);
export const fmtDate = (d, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(d);

export const todayStr = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined }).format(new Date());
export const daysAgoStr = (n, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined }).format(new Date(Date.now() - n * 86400000));

export const ROLE_LABEL = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Admin', SECURITY: 'Security' };
export const num = (n) => (n === null || n === undefined ? '-' : Number(n).toLocaleString('en-IN'));
