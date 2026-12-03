import { useId, useRef } from 'react';
import { useModalFocus } from '../../hooks/useModalFocus';

export default function Sheet({ title, onClose, busy, children }) {
    const id = useId();
    const dialog = useRef(null);
    const focus = useRef(null);
    useModalFocus(dialog, focus);

    return (
        <dialog ref={dialog} className="mp-sheet" aria-labelledby={id} onCancel={(event) => {
            event.preventDefault();
            if (!busy) onClose();
        }}>
            <h2 id={id} ref={focus} tabIndex={-1}>{title}</h2>
            {children}
        </dialog>
    );
}
