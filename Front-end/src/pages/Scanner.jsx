import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { 
  Camera, 
  CameraOff, 
  CheckCircle2, 
  Loader2, 
  RefreshCw, 
  Search, 
  Wrench, 
  ScanLine, 
  XCircle, 
  Play, 
  Square, 
  ArrowRight, 
  ShieldCheck, 
  Clock, 
  Users,
  Compass,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { Field, PageHeader, StatusBadge } from '../components/ui';
import { fmtDate, fmtDateTime, fmtTime } from '../utils/format';

function useClock(tz = 'Asia/Kolkata') {
  const [now, setNow] = useState(new Date());
  useEffect(() => { 
    const t = setInterval(() => setNow(new Date()), 1000); 
    return () => clearInterval(t); 
  }, []);
  return { time: fmtTime(now, tz), date: fmtDate(now, tz) };
}

function CorrectionModal({ bus, onClose, onDone }) {
  const [newStatus, setNewStatus] = useState(bus.currentStatus === 'IN' ? 'OUT' : 'IN');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) return toast.error('Enter a valid reason (at least 5 characters)');
    setBusy(true);
    try {
      await api.post('/gate/correct', { busId: bus.id, newStatus, reason: reason.trim() });
      toast.success(`Gate status corrected to ${newStatus}`);
      onDone();
    } catch (err) { 
      toast.error(errMsg(err)); 
    } finally { 
      setBusy(false); 
    }
  };

  return (
    <Modal title={`Manual Status Correction – ${bus.regNo}`} onClose={onClose} small>
      <div style={{ background: 'var(--amber-soft)', border: '1px solid var(--amber-border)', borderRadius: 10, padding: 12, marginBottom: 14 }}>
        <p style={{ margin: 0, fontSize: 13, color: '#92400E' }}>
          Current status is <b>{bus.currentStatus}</b>. A new tamper-proof ledger entry will be created. History is never overwritten.
        </p>
      </div>
      <form onSubmit={submit}>
        <Field label="Set New Status to" required>
          <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
            <option value="IN">INSIDE (Bus is physically inside premises)</option>
            <option value="OUT">OUTSIDE (Bus has departed the gate)</option>
          </select>
        </Field>
        <Field label="Reason for correction (required)" hint="e.g. Scanned at emergency gate, network dropped" required>
          <textarea 
            rows={3} 
            value={reason} 
            onChange={(e) => setReason(e.target.value)} 
            required 
            minLength={5} 
            maxLength={300}
            placeholder="State why this manual correction is being made…"
          />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving Correction…' : 'Confirm Correction'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Scanner() {
  const { user } = useAuth();
  const [options, setOptions] = useState({ 
    routes: [], 
    shifts: [], 
    settings: { maxHeadcount: 200, securityCanCorrect: true, timezone: 'Asia/Kolkata' } 
  });
  const tz = options?.settings?.timezone || 'Asia/Kolkata';
  const clock = useClock(tz);

  // Active Tab: 'camera' | 'search'
  const [activeTab, setActiveTab] = useState('camera');

  // Scanned / Selected Bus state
  const [bus, setBus] = useState(null);
  const [source, setSource] = useState('QR');
  const [routeId, setRouteId] = useState('');
  const [shiftId, setShiftId] = useState(localStorage.getItem('lastShift') || '');
  const [headcount, setHeadcount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [lastTxnResult, setLastTxnResult] = useState(null);
  const [correcting, setCorrecting] = useState(false);

  // Camera & hardware lifecycle states
  // 'idle' | 'starting' | 'running' | 'stopped' | 'denied' | 'error'
  const [camState, setCamState] = useState('idle');
  const [cameras, setCameras] = useState([]);
  const [cameraId, setCameraId] = useState(localStorage.getItem('cameraId') || '');
  const [permissionStatus, setPermissionStatus] = useState('prompt'); // 'granted' | 'denied' | 'prompt'
  const [directStream, setDirectStream] = useState(null);

  // Scanner refs to prevent duplicate instances or race conditions
  const scannerRef = useRef(null);
  const isTransitioningRef = useRef(false);
  const isMountedRef = useRef(true);
  const videoRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });

  // Manual plate search
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [searching, setSearching] = useState(false);

  const loadOptions = useCallback(async () => {
    try {
      const r = await api.get('/gate/options');
      setOptions(r.data || {});
      if (!shiftId && r.data?.shifts?.length > 0) {
        setShiftId(r.data.shifts[0]._id);
      }
    } catch (e) {
      toast.error(errMsg(e));
    }
  }, [shiftId]);

  useEffect(() => { 
    isMountedRef.current = true;
    loadOptions(); 
    return () => { isMountedRef.current = false; };
  }, [loadOptions]);

  // Bus selection handler
  const selectBus = useCallback((b, src = 'QR') => {
    setBus(b);
    setSource(src);
    setRouteId(b.route?.id || b.route?._id || '');
    setHeadcount('');
    setFormError('');
    setLastTxnResult(null);

    // Scroll smoothly to the scanned bus info card on mobile
    setTimeout(() => {
      const infoCard = document.getElementById('scanned-bus-info-card');
      if (infoCard) {
        infoCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }, []);

  // Process decoded QR text
  const onQrDecoded = useCallback(async (text) => {
    if (!text) return;
    const now = Date.now();
    // Prevent duplicate scan of the same QR code within 4 seconds
    if (text === lastScanRef.current.code && now - lastScanRef.current.time < 4000) {
      return;
    }
    lastScanRef.current = { code: text, time: now };

    try {
      if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
      toast.loading('Verifying bus QR code…', { id: 'qr-lookup' });
      const r = await api.get('/gate/lookup', { params: { code: text } });
      toast.dismiss('qr-lookup');
      toast.success(`Identified: ${r.data.bus.regNo}`, { duration: 2500 });
      selectBus(r.data.bus, 'QR');
    } catch (e) {
      toast.dismiss('qr-lookup');
      toast.error(errMsg(e), { duration: 4000 });
    }
  }, [selectBus]);

  // Clean stop scanner helper
  const stopScanner = useCallback(async () => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    try {
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        try {
          await scannerRef.current.clear();
        } catch { /* ignore clear error */ }
      }
    } catch (err) {
      console.warn('Scanner stop warning:', err);
    } finally {
      if (directStream) {
        directStream.getTracks().forEach((track) => track.stop());
        setDirectStream(null);
      }
      if (isMountedRef.current) {
        setCamState('stopped');
      }
      isTransitioningRef.current = false;
    }
  }, [directStream]);

  // Start scanner helper
  const startScanner = useCallback(async (forcedDeviceId) => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    setCamState('starting');

    // Clean up any existing instances first
    try {
      if (scannerRef.current && scannerRef.current.isScanning) {
        await scannerRef.current.stop();
      }
    } catch { /* ignore */ }

    try {
      // Query cameras list if permission allows
      try {
        const devs = await Html5Qrcode.getCameras();
        if (isMountedRef.current && devs && devs.length > 0) {
          setCameras(devs);
          setPermissionStatus('granted');
        }
      } catch { /* quiet fail */ }

      // Make sure container exists in DOM
      const readerElem = document.getElementById('reader');
      if (!readerElem) {
        throw new Error('Reader container element not found in DOM');
      }

      const instance = new Html5Qrcode('reader', { verbose: false });
      scannerRef.current = instance;

      const deviceToUse = forcedDeviceId || cameraId;
      const cameraConfig = deviceToUse ? { deviceId: { exact: deviceToUse } } : { facingMode: 'environment' };

      const qrConfig = {
        fps: 15,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
        disableFlip: false,
      };

      await instance.start(
        cameraConfig,
        qrConfig,
        (decodedText) => onQrDecoded(decodedText),
        () => {} // frame error callback - no-op for performance
      );

      if (isMountedRef.current) {
        setCamState('running');
        setPermissionStatus('granted');
      }
    } catch (e) {
      console.error('Camera start failed, falling back to direct stream:', e);
      const isDenied = /permission|notallowed|denied/i.test(String(e));
      
      if (isDenied) {
        if (isMountedRef.current) {
          setCamState('denied');
          setPermissionStatus('denied');
        }
      } else {
        // Attempt Direct MediaStream Fallback for mobile WebKit / Android devices
        try {
          const constraints = {
            video: cameraId ? { deviceId: { exact: cameraId } } : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          };
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (isMountedRef.current) {
            setDirectStream(stream);
            if (videoRef.current) {
              videoRef.current.srcObject = stream;
              videoRef.current.play().catch(() => {});
            }
            setCamState('running');
            setPermissionStatus('granted');
          }
        } catch (streamErr) {
          console.error('Direct stream fallback also failed:', streamErr);
          if (isMountedRef.current) {
            setCamState(/permission|notallowed|denied/i.test(String(streamErr)) ? 'denied' : 'error');
            setPermissionStatus('denied');
          }
        }
      }
    } finally {
      isTransitioningRef.current = false;
    }
  }, [cameraId, onQrDecoded]);

  // Mount effect to start scanner on load
  useEffect(() => {
    if (activeTab === 'camera') {
      startScanner();
    } else {
      stopScanner();
    }

    return () => {
      stopScanner();
    };
  }, [activeTab]); // eslint-disable-line

  // Handle camera switch
  const handleCameraChange = (e) => {
    const newId = e.target.value;
    setCameraId(newId);
    localStorage.setItem('cameraId', newId);
    stopScanner().then(() => startScanner(newId));
  };

  // Debounced manual search
  useEffect(() => {
    if (q.trim().length < 2) { 
      setFound(null); 
      setSearching(false);
      return undefined; 
    }
    setSearching(true);
    const t = setTimeout(() => {
      api.get('/gate/search', { params: { q: q.trim() } })
        .then((r) => setFound(r.data.items || []))
        .catch(() => setFound([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const refreshBus = async () => {
    if (!bus?.id) return;
    try {
      const r = await api.get(`/gate/bus/${bus.id}`);
      setBus(r.data.bus);
    } catch {
      // quiet
    }
  };


  // Submit gate movement transaction
  const submitGateMovement = async () => {
    setFormError('');
    const hc = Number(headcount);
    const maxHead = options?.settings?.maxHeadcount || 200;

    if (!routeId) return setFormError('Please select an assigned route');
    if (!shiftId) return setFormError('Please select an operational shift');
    if (headcount === '' || !Number.isInteger(hc) || hc < 0) {
      return setFormError('Enter a valid passenger headcount (0 or more)');
    }
    if (hc > maxHead) {
      return setFormError(`Headcount cannot exceed configured system limit of ${maxHead}`);
    }
    
    setSubmitting(true);
    try {
      const r = await api.post('/gate/record', { 
        busId: bus.id, 
        routeId, 
        shiftId, 
        headcount: hc, 
        expectedType: bus.nextType, 
        source 
      });

      localStorage.setItem('lastShift', shiftId);
      const resData = {
        ...r.data.transaction,
        route: options?.routes?.find((x) => x._id === routeId)?.name || 'Assigned Route',
        shift: options?.shifts?.find((x) => x._id === shiftId)?.name || 'Current Shift',
        tz: r.data.timezone || tz,
      };

      setLastTxnResult(resData);
      setBus(null); // Clear active form
      setHeadcount('');
      
      if (navigator.vibrate) navigator.vibrate([150, 60, 150]);
      loadRecent();
      toast.success(`Bus ${resData.type === 'IN' ? 'CHECK-IN' : 'CHECK-OUT'} recorded successfully!`);
    } catch (e) {
      const code = e.response?.data?.code;
      setFormError(errMsg(e));
      if (code === 'STATE_CHANGED' || code === 'CONCURRENT_SCAN') {
        refreshBus().catch(() => {});
      }
    } finally { 
      setSubmitting(false); 
    }
  };

  const clearSelection = () => {
    setBus(null);
    setFormError('');
    setHeadcount('');
    setQ('');
    setFound(null);
  };

  const canCorrect = user?.role === 'SUPER_ADMIN' || options?.settings?.securityCanCorrect;

  return (
    <div className="scanner-page">
      {/* 1. PAGE HEADING */}
      <PageHeader 
        title="Bus QR Scanner" 
        subtitle="Gate check-in and check-out"
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {camState === 'running' && (
            <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="pulse-dot green" /> Camera Active
            </span>
          )}
          {camState === 'starting' && (
            <span className="badge badge-warn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Loader2 className="spin" size={13} /> Starting Camera…
            </span>
          )}
          {camState === 'stopped' && (
            <span className="badge badge-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="dot gray" /> Scanner Stopped
            </span>
          )}
          {camState === 'denied' && (
            <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CameraOff size={13} /> Camera Denied
            </span>
          )}
          {camState === 'error' && (
            <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={13} /> Camera Offline
            </span>
          )}
        </div>
      </PageHeader>

      {/* VIEW SELECTOR TABS */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button 
          className={`tab ${activeTab === 'camera' ? 'active' : ''}`}
          onClick={() => setActiveTab('camera')}
          style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700 }}
        >
          <ScanLine size={18} /> QR Camera Scanner
        </button>
        <button 
          className={`tab ${activeTab === 'search' ? 'active' : ''}`}
          onClick={() => setActiveTab('search')}
          style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700 }}
        >
          <Search size={18} /> Manual Bus Search
        </button>
      </div>

      {/* CAMERA TAB */}
      {activeTab === 'camera' && (
        <div className="card gate-control-card" style={{ padding: 16, marginBottom: 20 }}>
          {/* HARDWARE CONTROLS TOOLBAR */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* 6. START SCANNER BUTTON */}
              <button 
                type="button"
                className="btn btn-sm btn-primary" 
                onClick={() => startScanner()} 
                disabled={camState === 'running' || camState === 'starting'}
                title="Start Camera Preview"
              >
                <Play size={15} /> Start Scanner
              </button>

              {/* 7. STOP SCANNER BUTTON */}
              <button 
                type="button"
                className="btn btn-sm" 
                onClick={stopScanner} 
                disabled={camState === 'stopped' || camState === 'idle'}
                title="Stop Camera to Save Battery"
              >
                <Square size={15} /> Stop Scanner
              </button>
            </div>

            {/* 5. CAMERA SELECTION OPTION WHERE SUPPORTED */}
            {cameras.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 200 }}>
                <Camera size={15} className="muted" />
                <select 
                  value={cameraId} 
                  onChange={handleCameraChange}
                  aria-label="Select Camera Device"
                  style={{ minHeight: 34, padding: '4px 8px', fontSize: 13 }}
                >
                  <option value="">Rear Camera (Default)</option>
                  {cameras.map((c, i) => (
                    <option key={c.id} value={c.id}>{c.label || `Camera ${i + 1}`}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 2. CAMERA PREVIEW VIEWPORT WITH EXPLICIT DIMENSIONS */}
          <div className="reader-box">
            {/* HTML5-QRCode Target Element */}
            <div id="reader" />

            {/* Direct MediaStream Fallback Video */}
            {directStream && (
              <video 
                ref={videoRef} 
                className="scanner-direct-video" 
                playsInline 
                autoPlay 
                muted 
              />
            )}

            {/* 3. CLEARLY VISIBLE QR SCANNING FRAME & 4. ANIMATED SCANNING LINE */}
            {camState === 'running' && (
              <div className="scanner-viewfinder-overlay">
                <div className="scanner-target-reticle">
                  <span className="reticle-corner tl" />
                  <span className="reticle-corner tr" />
                  <span className="reticle-corner bl" />
                  <span className="reticle-corner br" />
                  <div className="scanner-laser-beam" />
                </div>
                <div className="scanner-reticle-hint">
                  <ScanLine size={15} style={{ color: '#38BDF8' }} /> Align Bus QR Code Inside Frame
                </div>
              </div>
            )}

            {/* Starting / Loading State */}
            {camState === 'starting' && (
              <div className="spinner-wrap" style={{ color: '#ffffff', position: 'absolute', inset: 0, justifyContent: 'center', background: 'rgba(11, 8, 30, 0.85)', zIndex: 30 }}>
                <Loader2 className="spin" size={28} style={{ color: 'var(--primary)' }} /> 
                <span style={{ fontWeight: 600 }}>Connecting to gate camera hardware…</span>
              </div>
            )}

            {/* Stopped State */}
            {camState === 'stopped' && (
              <div style={{ color: '#ffffff', padding: 28, textAlign: 'center', zIndex: 30 }}>
                <CameraOff size={42} style={{ color: 'var(--text-muted)' }} />
                <h3 style={{ margin: '14px 0 6px', color: '#ffffff' }}>Camera is Stopped</h3>
                <p style={{ opacity: 0.8, fontSize: 13, marginBottom: 14 }}>
                  Click Start Scanner to resume real-time bus gate scanning.
                </p>
                <button className="btn btn-primary" onClick={() => startScanner()}>
                  <Play size={16} /> Start Scanner
                </button>
              </div>
            )}

            {/* Permission Denied or Error State */}
            {(camState === 'denied' || camState === 'error') && (
              <div style={{ color: '#ffffff', padding: 28, textAlign: 'center', zIndex: 30 }}>
                <CameraOff size={42} style={{ color: '#F87171' }} />
                <h3 style={{ margin: '14px 0 6px', color: '#ffffff' }}>
                  {camState === 'denied' ? 'Camera Permission Denied' : 'Camera Hardware Unavailable'}
                </h3>
                <p style={{ opacity: 0.85, fontSize: 13, lineHeight: 1.5, maxWidth: 360, margin: '0 auto 16px' }}>
                  {camState === 'denied' 
                    ? 'Please allow camera permission in browser settings and click retry.' 
                    : 'Could not access the camera. Make sure the site is served via HTTPS (or localhost) and no other app is locking the camera.'}
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                  <button className="btn btn-primary" onClick={() => startScanner()}>
                    <RefreshCw size={15} /> Retry Camera
                  </button>
                  <button className="btn" onClick={() => setActiveTab('search')}>
                    <Search size={15} /> Use Manual Search
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 9. MANUAL BUS NUMBER SEARCH OPTION */}
      {activeTab === 'search' && (
        <div className="card" style={{ padding: 20, marginBottom: 20 }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}>
            <Search size={20} style={{ color: 'var(--primary)' }} />
            Search Bus by Plate Number
          </h2>
          <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
            Use this if the bus QR code sticker is obscured, damaged, or unreadable by camera.
          </p>
          <div style={{ position: 'relative' }}>
            <input 
              value={q} 
              onChange={(e) => setQ(e.target.value)} 
              placeholder="Type bus number, e.g. TN 45 AB 1234…" 
              autoCapitalize="characters" 
              style={{ minHeight: 52, fontSize: 18, fontWeight: 700, paddingLeft: 14 }} 
              autoFocus
            />
            {searching && (
              <div style={{ position: 'absolute', right: 14, top: 16 }}>
                <Loader2 className="spin" size={20} style={{ color: 'var(--primary)' }} />
              </div>
            )}
          </div>

          {found && (
            <div className="search-results" style={{ marginTop: 12 }}>
              {found.length === 0 ? (
                <div style={{ padding: 18, textAlign: 'center', color: 'var(--text-muted)' }}>
                  No active buses match "{q}"
                </div>
              ) : (
                found.map((b) => (
                  <button 
                    key={b.id || b._id} 
                    onClick={() => selectBus(b, 'MANUAL_SEARCH')}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '12px 14px' }}
                  >
                    <div>
                      <span style={{ fontWeight: 800, fontSize: 16 }}>{b.regNo}</span>
                      {b.name && <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 8 }}>{b.name}</span>}
                      {b.route?.name && <span className="hint" style={{ marginLeft: 8 }}>• {b.route.name}</span>}
                    </div>
                    <StatusBadge status={b.currentStatus} />
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* RECENT TRANSACTION SUCCESS BANNER */}
      {lastTxnResult && (
        <div className={`result ${lastTxnResult.type === 'IN' ? 'result-in' : 'result-out'}`} style={{ marginBottom: 20 }}>
          {lastTxnResult.type === 'IN' ? <CheckCircle2 size={48} /> : <XCircle size={48} />}
          <div className="big">{lastTxnResult.type === 'IN' ? 'RECORDED IN' : 'RECORDED OUT'}</div>
          <div className="reg">{lastTxnResult.busRegNo}</div>
          <dl>
            <dt>Time</dt>
            <dd>{fmtDateTime(lastTxnResult.timestamp, lastTxnResult.tz)}</dd>
            <dt>Route</dt>
            <dd>{lastTxnResult.route || '-'}</dd>
            <dt>Shift</dt>
            <dd>{lastTxnResult.shift || '-'}</dd>
            <dt>Headcount</dt>
            <dd>{lastTxnResult.headcount}</dd>
          </dl>
          <button 
            type="button" 
            className="btn btn-sm" 
            onClick={() => setLastTxnResult(null)}
            style={{ marginTop: 12, background: '#ffffff', color: '#1E1B4B', fontWeight: 700 }}
          >
            Dismiss Confirmation
          </button>
        </div>
      )}

      {/* SCANNED BUS INFORMATION */}
      <div id="scanned-bus-info-card" className="card scan-form" style={{ marginBottom: 20 }}>
        {!bus ? (
          <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <ScanLine size={36} style={{ color: 'var(--primary)', opacity: 0.6, margin: '0 auto 10px', display: 'block' }} />
            <h3 style={{ margin: '0 0 6px', color: 'var(--text-dark)' }}>Awaiting Bus Scan</h3>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              Scan bus QR code or search registration to record gate entry/exit.
            </p>
          </div>
        ) : (
          <div>
            {/* Bus Number & Status */}
            <div className="bus-head">
              <div>
                <div className="bus-plate-badge">
                  {bus.regNo}
                </div>
                {bus.name && <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{bus.name}</div>}
              </div>

              <div style={{ textAlign: 'right' }}>
                <div className="muted" style={{ fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Current Status</div>
                <StatusBadge status={bus.currentStatus} />
              </div>
            </div>

            {/* Movement Direction Banner */}
            <div className={`next-banner ${bus.nextType === 'IN' ? 'next-in' : 'next-out'}`} style={{ margin: '14px 0' }}>
              <ArrowRight size={20} />
              <span>
                Recording Movement: <b>{bus.nextType === 'IN' ? 'IN (Entry)' : 'OUT (Exit)'}</b>
              </span>
            </div>

            {/* Date & Time */}
            <div className="clock" style={{ margin: '12px 0', padding: '10px 14px' }}>
              <div className="t">{clock.time}</div>
              <div className="d">{clock.date}</div>
            </div>

            {/* Route Selector */}
            <Field label="Route" required>
              <select value={routeId} onChange={(e) => setRouteId(e.target.value)}>
                <option value="">— Select Route —</option>
                {options?.routes?.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>

            {/* Shift Selector */}
            <Field label="Shift" required>
              <select value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
                <option value="">— Select Shift —</option>
                {options?.shifts?.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>

            {/* Headcount */}
            <Field label="Headcount" required>
              <input 
                className="big-input" 
                type="text"
                inputMode="numeric" 
                pattern="[0-9]*" 
                placeholder="0" 
                value={headcount} 
                onChange={(e) => setHeadcount(e.target.value.replace(/\D/g, ''))} 
              />
            </Field>

            {formError && (
              <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>
                <div>{formError}</div>
              </div>
            )}

            {/* Large One-Hand Confirmation Button */}
            <button 
              type="button"
              className={`btn btn-lg ${bus.nextType === 'IN' ? 'btn-success' : 'btn-danger'}`} 
              style={{ marginTop: 18, minHeight: 54, fontSize: 17, width: '100%', fontWeight: 700 }}
              disabled={submitting} 
              onClick={submitGateMovement}
            >
              {submitting ? (
                <>
                  <Loader2 className="spin" size={20} />
                  <span>Recording…</span>
                </>
              ) : (
                `Confirm ${bus.nextType === 'IN' ? 'IN' : 'OUT'}`
              )}
            </button>

            {/* Auxiliary actions */}
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button type="button" className="btn" style={{ flex: 1, minHeight: 44 }} onClick={clearSelection}>
                Clear
              </button>
              {canCorrect && (
                <button 
                  type="button" 
                  className="btn" 
                  style={{ flex: 1, minHeight: 44 }} 
                  onClick={() => setCorrecting(true)}
                  title="Correct bus status"
                >
                  <Wrench size={16} /> Correct Status
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Manual Status Correction Modal */}
      {correcting && bus && (
        <CorrectionModal 
          bus={bus} 
          onClose={() => setCorrecting(false)} 
          onDone={() => { 
            setCorrecting(false); 
            refreshBus(); 
          }} 
        />
      )}
    </div>
  );
}
