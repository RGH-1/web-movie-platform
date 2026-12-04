import { useLayoutEffect } from 'react';

export function useModalFocus(dialogRef, initialFocusRef, trigger) {
    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        const previous = trigger ?? dialog.ownerDocument.activeElement;
        dialog.showModal();
        initialFocusRef.current?.focus();

        return () => {
            dialog.close();
            if (previous?.isConnected) previous.focus();
        };
    }, [dialogRef, initialFocusRef, trigger]);
}
