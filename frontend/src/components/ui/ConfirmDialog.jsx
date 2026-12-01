import { useId, useLayoutEffect, useRef } from 'react';

export default function ConfirmDialog({
    title,
    description,
    confirmLabel,
    cancelLabel = 'Cancel',
    busy = false,
    busyLabel = 'Saving…',
    confirmDisabled = false,
    onConfirm,
    onCancel,
    children,
}) {
    const id = useId();
    const dialogRef = useRef(null);
    const cancelRef = useRef(null);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        const previousFocus = dialog.ownerDocument.activeElement;
        dialog.showModal();
        cancelRef.current.focus();

        return () => {
            dialog.close();
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className="mp-confirm"
            aria-labelledby={id}
            aria-describedby={description ? id + '-description' : undefined}
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onCancel();
            }}
        >
            <h2 id={id}>{title}</h2>
            {description && <p id={id + '-description'}>{description}</p>}
            {children}
            {busy && <span className="visually-hidden" role="status">{busyLabel}</span>}
            <div className="mp-confirm__actions">
                <button ref={cancelRef} type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={busy}>
                    {cancelLabel}
                </button>
                <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy || confirmDisabled}>
                    {busy ? busyLabel : confirmLabel}
                </button>
            </div>
        </dialog>
    );
}
