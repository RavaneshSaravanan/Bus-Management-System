import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../api';

const SettingsContext = createContext(null);
export const useSettings = () => useContext(SettingsContext);

const DEFAULTS = { appName: 'BUS MANAGEMENT SYSTEM', primaryColor: '#7c3aed', secondaryColor: '#f5f3ff', logoUrl: null, timezone: 'Asia/Kolkata' };

function applyTheme(s) {
  const root = document.documentElement.style;
  root.setProperty('--primary', s.primaryColor);
  root.setProperty('--secondary', s.secondaryColor);
  document.title = s.appName;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', s.primaryColor);
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULTS);

  const refresh = useCallback(async () => {
    try {
      const r = await api.get('/settings/public');
      setSettings({ ...DEFAULTS, ...r.data });
      applyTheme({ ...DEFAULTS, ...r.data });
    } catch { applyTheme(DEFAULTS); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return <SettingsContext.Provider value={{ settings, refresh }}>{children}</SettingsContext.Provider>;
}
