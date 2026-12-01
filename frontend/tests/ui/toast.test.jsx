import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ToastProvider from '../../src/components/ui/ToastProvider';
import { useToast } from '../../src/context/ToastContext';

function Demo({ undo }) {
    const showToast = useToast();
    return (
        <button type="button" onClick={() => showToast({ message: 'Movie removed from list.', undo })}>
            Show notification
        </button>
    );
}

function showNotification(undo) {
    render(<ToastProvider><Demo undo={undo} /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Show notification' }));
}

afterEach(() => vi.useRealTimers());

it('announces a notification and dismisses it after four seconds', () => {
    vi.useFakeTimers();
    showNotification();

    const message = screen.getByText('Movie removed from list.');
    expect(message.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
    act(() => vi.advanceTimersByTime(3999));
    expect(message).toBeVisible();
    act(() => vi.advanceTimersByTime(1));
    expect(message).not.toBeInTheDocument();
});

it('pauses the countdown while its controls have focus', () => {
    vi.useFakeTimers();
    showNotification();

    const dismiss = screen.getByRole('button', { name: 'Dismiss notification' });
    act(() => vi.advanceTimersByTime(3000));
    act(() => dismiss.focus());
    act(() => vi.advanceTimersByTime(5000));
    expect(dismiss).toHaveFocus();

    act(() => screen.getByRole('button', { name: 'Show notification' }).focus());
    act(() => vi.advanceTimersByTime(999));
    expect(dismiss).toBeVisible();
    act(() => vi.advanceTimersByTime(1));
    expect(dismiss).not.toBeInTheDocument();
});

it('lets the user retry an unsuccessful undo and dismisses after success', async () => {
    const undo = vi.fn()
        .mockRejectedValueOnce(new Error('Offline'))
        .mockResolvedValueOnce();
    showNotification(undo);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t undo the change.');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
    expect(undo).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Movie removed from list.')).not.toBeInTheDocument();
});
