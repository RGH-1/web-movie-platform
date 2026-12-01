import { useEffect, useState } from 'react';
import InlineNotice from './InlineNotice';

const numberFormat = new Intl.NumberFormat();

function RetryButton({ label, onRetry, retryAt }) {
    const [now, setNow] = useState(Date.now);
    const delay = retryAt === null ? 0 : Math.max(0, retryAt - now);
    const seconds = Math.ceil(delay / 1000);

    useEffect(() => {
        if (retryAt === null) return;

        let timer;
        function schedule(time) {
            const remaining = retryAt - time;
            if (remaining <= 0) return;

            timer = window.setTimeout(() => {
                const next = Date.now();
                setNow(next);
                schedule(next);
            }, remaining % 1000 || 1000);
        }

        const current = Date.now();
        if (retryAt <= current) timer = window.setTimeout(() => setNow(Date.now()), 0);
        else schedule(current);
        return () => window.clearTimeout(timer);
    }, [retryAt]);

    return (
        <button type="button" className="btn btn-outline-danger" disabled={seconds > 0} onClick={onRetry}>
            {seconds > 0 ? `Retry in ${numberFormat.format(seconds)} s` : label}
        </button>
    );
}

export default function ErrorState({ message, onRetry, retryAt = null, retryLabel = 'Try again' }) {
    const action = onRetry && <RetryButton key={retryAt} label={retryLabel} onRetry={onRetry} retryAt={retryAt} />;

    return <InlineNotice tone="danger" action={action}>{message}</InlineNotice>;
}
