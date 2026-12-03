import { createContext, useContext, useState, useRef, useCallback } from 'react';
import Modal from './Modal';

const ConfirmContext = createContext(null);
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((opts) => new Promise((resolve) => { resolver.current = resolve; setState(opts); }), []);
  const close = (val) => { resolver.current?.(val); setState(null); };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <Modal title={state.title || 'Please confirm'} onClose={() => close(false)} small>
          <p className="muted" style={{ marginTop: 0 }}>{state.message}</p>
          <div className="modal-actions">
            <button className="btn" onClick={() => close(false)}>Cancel</button>
            <button className={`btn ${state.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>{state.confirmText || 'Confirm'}</button>
          </div>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}
