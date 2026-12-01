import { useState } from 'react';
import { LuPlay } from 'react-icons/lu';
import TrailerDialog from './TrailerDialog';

export default function TrailerAction({ trailer, title, className = 'btn btn-outline-secondary', disabled, fallback = null }) {
    const [open, setOpen] = useState(false);
    const key = trailer?.site === 'YouTube' && typeof trailer.key === 'string' &&
        /^[A-Za-z0-9_-]{11}$/.test(trailer.key) ? trailer.key : null;
    if (!key) return fallback;

    return (
        <>
            <button type="button" className={className} disabled={disabled} onClick={(event) => {
                event.currentTarget.focus();
                setOpen(true);
            }}><LuPlay aria-hidden="true" /> Watch trailer</button>
            {open && <TrailerDialog title={title} videoKey={key} onClose={() => setOpen(false)} />}
        </>
    );
}
