import { useCallback, useEffect, useRef, useState } from 'react';
import { LuCircleAlert, LuCircleCheck, LuX } from 'react-icons/lu';
import { ToastContext } from '../../context/ToastContext';

const duration = 4000;

function Toast({ toast, dismiss }) {
    const { id, message, tone, undo } = toast;
    const remaining = useRef(duration);
    const [pointerInside, setPointerInside] = useState(false);
    const [focusInside, setFocusInside] = useState(false);
    const [undoing, setUndoing] = useState(false);
    const [undoFailed, setUndoFailed] = useState(false);
    const paused = pointerInside || focusInside || undoing || undoFailed;

    useEffect(() => {
        if (paused) return;

        const started = Date.now();
        const timer = window.setTimeout(() => dismiss(id), remaining.current);
        return () => {
            window.clearTimeout(timer);
            remaining.current = Math.max(0, remaining.current - (Date.now() - started));
        };
    }, [dismiss, id, paused]);

    async function handleUndo() {
        if (undoing) return;

        setUndoing(true);
        setUndoFailed(false);
        try {
            await undo();
            dismiss(id);
        } catch {
            setUndoFailed(true);
        } finally {
            setUndoing(false);
        }
    }

    const Icon = tone === 'error' ? LuCircleAlert : LuCircleCheck;

    return (
        <div
            className="mp-toast"
            data-tone={tone}
            onPointerEnter={() => setPointerInside(true)}
            onPointerLeave={() => setPointerInside(false)}
            onFocus={() => setFocusInside(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setFocusInside(false);
            }}
        >
            <Icon className="mp-toast__icon" aria-hidden="true" />
            <div className="mp-toast__body">
                <p>{message}</p>
                {undoFailed && <p className="mp-toast__error" role="alert">Couldn’t undo the change. Try again.</p>}
            </div>
            {undo && (
                <button className="mp-toast__action" type="button" onClick={handleUndo} disabled={undoing}>
                    {undoing ? 'Undoing…' : 'Undo'}
                </button>
            )}
            <button
                className="mp-toast__dismiss"
                type="button"
                aria-label="Dismiss notification"
                title="Dismiss notification"
                onClick={() => dismiss(id)}
            >
                <LuX aria-hidden="true" />
            </button>
        </div>
    );
}

export default function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const nextId = useRef(0);

    const showToast = useCallback(({ message, tone = 'success', undo }) => {
        const id = nextId.current++;
        setToasts((current) => [...current, { id, message, tone, undo }]);
    }, []);

    const dismiss = useCallback((id) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={showToast}>
            {children}
            <div className="mp-toast-stack" aria-live="polite" aria-relevant="additions">
                {toasts.map((toast) => <Toast key={toast.id} toast={toast} dismiss={dismiss} />)}
            </div>
        </ToastContext.Provider>
    );
}
