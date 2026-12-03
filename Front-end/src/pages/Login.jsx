import { useState } from 'react';
import { Bus, Eye, EyeOff, Loader2, ShieldCheck, User, Lock, QrCode, Sparkles, CheckCircle2, HelpCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { errMsg } from '../api';
import Modal from '../components/Modal';

export default function Login() {
  const { login } = useAuth();
  const { settings } = useSettings();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showHelpModal, setShowHelpModal] = useState(false);

  const submit = async (e) => {
    if (e) e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please enter both username and password');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await login(username.trim().toLowerCase(), password);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const fillAccount = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="login-screen">
      <div className="login-container">
        {/* LEFT SECTION: Bus Transportation Illustration & Branding */}
        <div className="login-hero">
          <div className="login-hero-glow" />
          <div className="login-hero-glow-bottom" />
          <div className="login-hero-grid" />

          {/* Top Brand Tag */}
          <div className="login-hero-header">
            <div className="login-hero-logo">
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt="Logo" style={{ maxHeight: 32, maxWidth: 32, objectFit: 'contain' }} />
              ) : (
                <Bus size={28} />
              )}
            </div>
            <div>
              <div className="login-hero-brand-name">TRANSPORT MANAGEMENT SYSTEM</div>
              <div className="login-hero-brand-tag">Smart Bus Gate Entry & Exit Tracking</div>
            </div>
          </div>

          {/* Center Graphic & Slogan */}
          <div className="login-hero-center">
            <div>
              <h2>Intelligent Gate Control & Bus Tracking</h2>
              <p>
                Seamless QR-code validation, automated IN/OUT ledger recording, real-time route analytics, and passenger headcount monitoring for company transport operations.
              </p>
            </div>

            {/* Premium Bus Vector Illustration */}
            <div className="bus-illustration-wrap">
              <svg viewBox="0 0 540 260" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: 'auto' }}>
                <defs>
                  <linearGradient id="busBody" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#EDE9FE" />
                  </linearGradient>
                  <linearGradient id="busStripe" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#C084FC" />
                  </linearGradient>
                  <linearGradient id="windowGlass" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#1E1B4B" />
                    <stop offset="100%" stopColor="#312E81" />
                  </linearGradient>
                  <linearGradient id="roadGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#2E1065" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#1E1B4B" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="beamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#A855F7" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
                  </linearGradient>
                  <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="6" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>

                {/* Road and Perspective lines */}
                <path d="M 10 230 L 530 230" stroke="#DDD6FE" strokeWidth="2" strokeDasharray="8 8" opacity="0.4" />
                <path d="M 0 245 Q 270 240 540 245" stroke="#A78BFA" strokeWidth="4" opacity="0.6" />
                <rect x="0" y="246" width="540" height="14" fill="url(#roadGrad)" />

                {/* Laser Gate Sensor Post */}
                <rect x="495" y="65" width="10" height="175" rx="5" fill="#DDD6FE" opacity="0.9" />
                <circle cx="500" cy="75" r="9" fill="#10B981" filter="url(#glow)" />
                <circle cx="500" cy="75" r="4" fill="#FFFFFF" />
                {/* Scanner Beam */}
                <polygon points="500,75 350,90 350,170 500,85" fill="url(#beamGrad)" opacity="0.55" />
                <line x1="500" y1="80" x2="350" y2="130" stroke="#F43F5E" strokeWidth="2" strokeDasharray="4 4" filter="url(#glow)" />

                {/* Bus Shadow */}
                <ellipse cx="230" cy="235" rx="190" ry="12" fill="#1E1B4B" opacity="0.5" filter="url(#glow)" />

                {/* Bus Body */}
                <rect x="55" y="80" width="370" height="135" rx="28" fill="url(#busBody)" />
                <path d="M 370 80 Q 425 90 425 150 L 425 215 L 55 215 L 55 105 Q 55 80 85 80 Z" fill="url(#busBody)" />

                {/* Violet Transport Decal Stripe */}
                <path d="M 55 160 L 425 160 L 425 182 L 55 182 Z" fill="url(#busStripe)" />
                <text x="210" y="176" fill="#FFFFFF" fontSize="11" fontWeight="800" letterSpacing="2">SMART BUS TRANSIT</text>

                {/* Roof AC Unit */}
                <rect x="150" y="66" width="130" height="15" rx="7" fill="#F3E8FF" stroke="#C4B5FD" strokeWidth="1.5" />
                <rect x="170" y="71" width="90" height="5" rx="2.5" fill="#A78BFA" />

                {/* Front Windshield */}
                <path d="M 360 92 Q 405 100 412 148 L 360 148 Z" fill="url(#windowGlass)" />
                {/* Windshield Reflection */}
                <path d="M 370 98 L 365 142 L 380 142 L 392 105 Z" fill="#6366F1" opacity="0.4" />

                {/* Side Passenger Windows */}
                <rect x="75" y="94" width="60" height="52" rx="10" fill="url(#windowGlass)" />
                <rect x="145" y="94" width="60" height="52" rx="10" fill="url(#windowGlass)" />
                <rect x="215" y="94" width="60" height="52" rx="10" fill="url(#windowGlass)" />
                <rect x="285" y="94" width="60" height="52" rx="10" fill="url(#windowGlass)" />

                {/* Headlights */}
                <rect x="418" y="184" width="10" height="18" rx="4" fill="#FEF08A" filter="url(#glow)" />
                <polygon points="428,188 510,175 510,230 428,200" fill="#FEF08A" opacity="0.25" />

                {/* Front Wheel & Arch */}
                <ellipse cx="350" cy="215" rx="30" ry="30" fill="#0F172A" />
                <circle cx="350" cy="215" r="28" fill="#1E293B" stroke="#475569" strokeWidth="4" />
                <circle cx="350" cy="215" r="14" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="3" />
                <circle cx="350" cy="215" r="5" fill="#7C3AED" />

                {/* Rear Wheel & Arch */}
                <ellipse cx="130" cy="215" rx="30" ry="30" fill="#0F172A" />
                <circle cx="130" cy="215" r="28" fill="#1E293B" stroke="#475569" strokeWidth="4" />
                <circle cx="130" cy="215" r="14" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="3" />
                <circle cx="130" cy="215" r="5" fill="#7C3AED" />

                {/* Door Partition */}
                <line x1="352" y1="94" x2="352" y2="214" stroke="#CBD5E1" strokeWidth="2" />

                {/* Live Digital Destination Board */}
                <rect x="368" y="85" width="46" height="8" rx="3" fill="#0F172A" />
                <rect x="370" y="86.5" width="42" height="5" rx="2" fill="#22C55E" />
              </svg>
            </div>

            {/* Feature Badges */}
            <div className="login-hero-features">
              <div className="login-feature-card">
                <div className="feat-icon"><QrCode size={18} /></div>
                <div>Instant QR Gate Scan</div>
              </div>
              <div className="login-feature-card">
                <div className="feat-icon"><ShieldCheck size={18} /></div>
                <div>3-Tier Role Authorization</div>
              </div>
              <div className="login-feature-card">
                <div className="feat-icon"><CheckCircle2 size={18} /></div>
                <div>Live IN/OUT Ledger</div>
              </div>
              <div className="login-feature-card">
                <div className="feat-icon"><Sparkles size={18} /></div>
                <div>Real-Time Telemetry</div>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="login-hero-footer">
            <ShieldCheck size={16} />
            <span>Enterprise Security • Strict Database Audit Trail Enabled</span>
          </div>
        </div>

        {/* RIGHT SECTION: Elegant Login Form */}
        <div className="login-form-side">
          <div className="login-card-inner">
            <div className="login-header-group">
              <div className="login-brand-icon-box">
                {settings.logoUrl ? (
                  <img src={settings.logoUrl} alt="Logo" style={{ maxHeight: 38, maxWidth: 38, objectFit: 'contain' }} />
                ) : (
                  <Bus size={30} />
                )}
              </div>
              <h1>Welcome Back</h1>
              <p>Sign in to continue to your dashboard</p>
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                <div>{error}</div>
              </div>
            )}

            <form onSubmit={submit}>
              <div className="field">
                <label className="field-label" htmlFor="login-username">
                  Username
                </label>
                <div className="input-with-icon">
                  <input
                    id="login-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    placeholder="Enter your username"
                    required
                    autoFocus
                  />
                  <User className="input-icon" size={18} />
                </div>
              </div>

              <div className="field" style={{ marginTop: 16 }}>
                <label className="field-label" htmlFor="login-password">
                  Password
                </label>
                <div className="input-with-icon">
                  <input
                    id="login-password"
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                  />
                  <Lock className="input-icon" size={18} />
                  <button
                    type="button"
                    className="pw-toggle-btn"
                    onClick={() => setShow(!show)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="login-options-row">
                <label className="check" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>
                <span
                  className="forgot-pw-link"
                  onClick={() => setShowHelpModal(true)}
                  role="button"
                  tabIndex={0}
                >
                  Forgot password?
                </span>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={busy}
              >
                {busy ? (
                  <>
                    <Loader2 className="spin" size={20} />
                    <span>Signing in to Dashboard…</span>
                  </>
                ) : (
                  'Sign In to Dashboard'
                )}
              </button>
            </form>

            {/* Default Login Accounts Quick-Select for Easy Testing */}
            <div className="quick-accounts-box">
              <div className="quick-accounts-label">
                <HelpCircle size={14} />
                Default System Accounts (Click to Fill):
              </div>
              <div className="quick-accounts-chips">
                <button
                  type="button"
                  className="account-chip"
                  onClick={() => fillAccount('superadmin', 'superadmin123')}
                  title="Click to fill Super Admin credentials"
                >
                  👑 <b>Super Admin</b>
                </button>
                <button
                  type="button"
                  className="account-chip"
                  onClick={() => fillAccount('admin', 'admin123')}
                  title="Click to fill Admin credentials"
                >
                  💼 <b>Admin</b>
                </button>
                <button
                  type="button"
                  className="account-chip"
                  onClick={() => fillAccount('security', 'security123')}
                  title="Click to fill Security credentials"
                >
                  🛡️ <b>Security</b>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Guidance Modal */}
      {showHelpModal && (
        <Modal title="Password Assistance" onClose={() => setShowHelpModal(false)} small>
          <div style={{ padding: '8px 0' }}>
            <p style={{ lineHeight: 1.6, color: 'var(--text-main)' }}>
              For enterprise security, passwords are encrypted and cannot be retrieved in plain text.
            </p>
            <div style={{ background: 'var(--primary-soft)', border: '1px solid var(--primary-tint)', borderRadius: 10, padding: 14, margin: '14px 0', fontSize: 13.5 }}>
              <b>How to reset your access:</b>
              <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
                <li>Contact the <b>Super Admin</b> directly.</li>
                <li>The Super Admin can issue a new password via <b>Users &gt; Reset Password</b>.</li>
                <li>Default accounts are pre-seeded with documentation credentials.</li>
              </ul>
            </div>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setShowHelpModal(false)}>
                Understood
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
