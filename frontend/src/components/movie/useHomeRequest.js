import { useEffect, useState } from 'react';
import { retryAfterDeadline } from '../ui/retryAfter';

export default function useHomeRequest(load, key) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (key == null) return;
        const controller = new AbortController();

        async function request() {
            try {
                const data = await load({ key, signal: controller.signal });
                if (!controller.signal.aborted) setResult({ key, attempt, data });
            } catch (error) {
                if (!controller.signal.aborted) setResult({ key, attempt, error, retryAt: retryAfterDeadline(error) });
            }
        }

        queueMicrotask(() => { if (!controller.signal.aborted) request(); });
        return () => controller.abort();
    }, [attempt, key, load]);

    const current = key != null && result?.key === key && result.attempt === attempt ? result : null;
    return {
        data: current?.data,
        error: current?.error,
        retryAt: current?.retryAt ?? null,
        loading: key != null && !current,
        retry: () => setAttempt((value) => value + 1),
    };
}
