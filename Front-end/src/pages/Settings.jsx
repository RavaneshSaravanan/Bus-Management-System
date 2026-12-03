import { useEffect, useRef, useState } from 'react';
import { ImageUp, Save, Trash2, Palette, ShieldCheck, Clock, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useSettings } from '../context/SettingsContext';
import { useConfirm } from '../components/Confirm';
import { Field, PageHeader, Spinner } from '../components/ui';

const TIMEZONES = [
  'Asia/Kolkata', 
  'Asia/Dubai', 
  'Asia/Singapore', 
  'Asia/Dhaka', 
  'Asia/Colombo', 
  'Europe/London', 
  'America/New_York', 
  'UTC'
];

export default function Settings() {
  const { refresh } = useSettings();
  const confirm = useConfirm();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const file = useRef();

  useEffect(() => { 
    api.get('/settings')
      .then((r) => setS(r.data))
      .catch((e) => toast.error(errMsg(e))); 
  }, []);

  if (!s) return <Spinner label="Loading system settings…" />;

  const setVal = (k, v) => setS({ ...s, [k]: v });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.put('/settings', {
        appName: s.appName, 
        primaryColor: s.primaryColor, 
        secondaryColor: s.secondaryColor, 
        timezone: s.timezone,
        duplicateScanWindowSeconds: Number(s.duplicateScanWindowSeconds), 
        securityCanCorrect: s.securityCanCorrect,
        maxHeadcount: Number(s.maxHeadcount), 
        headcountBasis: s.headcountBasis,
      });
      setS(r.data);
      await refresh();
      toast.success('System settings saved successfully');
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  const upload = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('logo', f);
    try { 
      const r = await api.post('/settings/logo', fd); 
      setS(r.data); 
      await refresh(); 
      toast.success('Company logo updated'); 
    } catch (err) { 
      toast.error(errMsg(err)); 
    }
    e.target.value = '';
  };

  const removeLogo = async () => {
    if (!(await confirm({ 
      title: 'Remove Company Logo?', 
      message: 'The official logo will be removed from the login screen, application sidebar, and exported PDF reports.', 
      danger: true, 
      confirmText: 'Remove Logo' 
    }))) return;

    try { 
      const r = await api.delete('/settings/logo'); 
      setS(r.data); 
      await refresh(); 
      toast.success('Logo removed');
    } catch (err) { 
      toast.error(errMsg(err)); 
    }
  };

  return (
    <>
      <PageHeader 
        title="Settings" 
        subtitle="Configure application parameters and company branding" 
      />

      {/* BRANDING SECTION */}
      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Palette size={18} style={{ color: 'var(--primary)' }} />
          Company Branding
        </h2>
        <p className="muted" style={{ marginBottom: 16 }}>
          Upload corporate logo (PNG or JPEG, up to 2 MB) for the portal and PDF reports.
        </p>

        <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="logo-preview">
            {s.logoUrl ? (
              <img src={s.logoUrl} alt="Company logo" />
            ) : (
              <span className="muted" style={{ fontSize: 13 }}>No custom logo uploaded</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input ref={file} type="file" accept="image/png,image/jpeg" hidden onChange={upload} />
            <button type="button" className="btn btn-primary" onClick={() => file.current.click()}>
              <ImageUp size={16} /> {s.logoUrl ? 'Replace Logo' : 'Upload Logo'}
            </button>
            {s.logoUrl && (
              <button type="button" className="btn btn-danger" onClick={removeLogo}>
                <Trash2 size={16} /> Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={save}>
        {/* APPEARANCE SECTION */}
        <div className="card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={18} style={{ color: 'var(--primary)' }} />
            Application Theme & System Locale
          </h2>

          <div className="grid2">
            <Field label="Application Title" hint="Displayed in browser title & navigation" required>
              <input 
                value={s.appName} 
                onChange={(e) => setVal('appName', e.target.value)} 
                maxLength={60} 
                required 
              />
            </Field>

            <Field label="Facility Time Zone" hint="Used for daily boundaries, timestamps and analytics" required>
              <select value={s.timezone} onChange={(e) => setVal('timezone', e.target.value)}>
                {[...new Set([s.timezone, ...TIMEZONES])].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>

            <Field label="Primary Brand Colour">
              <div className="color-row">
                <input 
                  type="color" 
                  value={s.primaryColor} 
                  onChange={(e) => setVal('primaryColor', e.target.value)} 
                  style={{ width: 70 }} 
                />
                <code>{s.primaryColor}</code>
              </div>
            </Field>

            <Field label="Secondary Theme Colour">
              <div className="color-row">
                <input 
                  type="color" 
                  value={s.secondaryColor} 
                  onChange={(e) => setVal('secondaryColor', e.target.value)} 
                  style={{ width: 70 }} 
                />
                <code>{s.secondaryColor}</code>
              </div>
            </Field>
          </div>

          <button 
            type="button" 
            className="btn btn-sm" 
            style={{ marginTop: 8 }}
            onClick={() => setS({ ...s, primaryColor: '#7C3AED', secondaryColor: '#F5F3FF' })}
          >
            <RotateCcw size={14} /> Reset to Premium White &amp; Violet Theme
          </button>
        </div>

        {/* GATE RULES & POLICIES */}
        <div className="card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} style={{ color: 'var(--primary)' }} />
            Gate Validation Policies & Business Rules
          </h2>

          <div className="grid2">
            <Field 
              label="Duplicate Scan Prevention Window (Seconds)" 
              hint="Prevents rapid accidental double scans of the same bus (0 disables check)"
            >
              <input 
                type="number" 
                min="0" 
                max="3600" 
                value={s.duplicateScanWindowSeconds} 
                onChange={(e) => setVal('duplicateScanWindowSeconds', e.target.value)} 
              />
            </Field>

            <Field 
              label="Maximum Passenger Headcount per Entry" 
              hint="Upper bound safeguard against operator typo errors"
            >
              <input 
                type="number" 
                min="1" 
                max="1000" 
                value={s.maxHeadcount} 
                onChange={(e) => setVal('maxHeadcount', e.target.value)} 
              />
            </Field>

            <Field 
              label="Headcount Calculation Basis" 
              hint="Prevents double counting when passengers travel round-trip"
            >
              <select value={s.headcountBasis} onChange={(e) => setVal('headcountBasis', e.target.value)}>
                <option value="ALL">Count Both IN and OUT Scans</option>
                <option value="IN">Count IN Scans Only (Facility Arrivals)</option>
                <option value="OUT">Count OUT Scans Only (Facility Departures)</option>
              </select>
            </Field>
          </div>

          <label className="check" style={{ marginTop: 14 }}>
            <input 
              type="checkbox" 
              checked={s.securityCanCorrect} 
              onChange={(e) => setVal('securityCanCorrect', e.target.checked)} 
            /> 
            <span>
              Allow Gate Security Officers to manually correct IN/OUT status 
              (mandatory written reason required and saved to audit ledger)
            </span>
          </label>

          <div style={{ marginTop: 20 }}>
            <button className="btn btn-primary btn-lg" style={{ maxWidth: 260 }} disabled={busy}>
              <Save size={18} />
              <span>{busy ? 'Saving Settings…' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
