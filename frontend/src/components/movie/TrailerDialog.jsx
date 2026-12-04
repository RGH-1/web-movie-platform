import { useId, useRef } from 'react';
import { LuX } from 'react-icons/lu';
import { useModalFocus } from '../../hooks/useModalFocus';

export default function TrailerDialog({ title, videoKey, onClose }) {
    const id = useId();
    const dialog = useRef(null);
    const close = useRef(null);
    useModalFocus(dialog, close);

    return (
        <dialog ref={dialog} className="mp-trailer-dialog" aria-labelledby={id}
            onCancel={(event) => { event.preventDefault(); onClose(); }}>
            <header>
                <h2 id={id}>{title} trailer</h2>
                <button ref={close} type="button" className="btn btn-outline-secondary"
                    aria-label="Close trailer" onClick={onClose}><LuX aria-hidden="true" /></button>
            </header>
            <iframe src={'https://www.youtube-nocookie.com/embed/' + videoKey}
                title={title + ' trailer'} allowFullScreen />
            <a href={'https://www.youtube.com/watch?v=' + videoKey} target="_blank" rel="noopener noreferrer">
                Open trailer on YouTube
            </a>
        </dialog>
    );
}
