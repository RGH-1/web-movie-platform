import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';

export default function WelcomeToast() {
    const { key, state } = useLocation();
    const showToast = useToast();
    const shown = useRef(new Set());
    const message = state?.registrationSuccess || state?.loginSuccess;

    useEffect(() => {
        if (!message || shown.current.has(key)) return;

        shown.current.add(key);
        showToast({ message });
    }, [key, message, showToast]);

    return null;
}
