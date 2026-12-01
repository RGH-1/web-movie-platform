import { useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LuX } from 'react-icons/lu';
import SocialLoginButtons from '../SocialLoginButtons';
import { useModalFocus } from '../../hooks/useModalFocus';

export default function SignInGate({ destination, reason, trigger, onClose }) {
    const id = useId();
    const dialog = useRef(null);
    const signIn = useRef(null);
    useModalFocus(dialog, signIn, trigger);

    const state = { from: destination };

    return (
        <dialog
            ref={dialog}
            className="mp-sign-in-gate"
            aria-labelledby={id}
            aria-describedby={id + '-reason'}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
        >
            <div className="mp-sign-in-gate__header">
                <h2 id={id}>Sign in to continue</h2>
                <button className="mp-sign-in-gate__close" type="button" aria-label="Close sign-in dialog"
                    title="Close sign-in dialog" onClick={onClose}>
                    <LuX aria-hidden="true" />
                </button>
            </div>
            <p id={id + '-reason'}>{reason}</p>
            <div className="mp-sign-in-gate__actions">
                <Link ref={signIn} className="btn btn-primary" to="/login" state={state} onClick={onClose}>Sign in</Link>
                <Link className="btn btn-outline-secondary" to="/register" state={state} onClick={onClose}>Create account</Link>
            </div>
            <SocialLoginButtons browseFrom={destination} />
        </dialog>
    );
}
