import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import PosterGrid from '../../src/components/ui/PosterGrid';
import PosterRow from '../../src/components/ui/PosterRow';

it('keeps existing grid items visible and disables Load more while loading', () => {
    const load = vi.fn();
    const { rerender } = render(
        <PosterGrid label="Movies" onLoadMore={load}><span>Arrival</span></PosterGrid>,
    );

    expect(screen.getByRole('list', { name: 'Movies' })).toHaveTextContent('Arrival');
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(load).toHaveBeenCalledTimes(1);

    rerender(<PosterGrid label="Movies" loading onLoadMore={load}><span>Arrival</span></PosterGrid>);
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
    expect(screen.getByRole('list', { name: 'Movies' })).toHaveTextContent('Arrival');
});

it('offers row navigation only when the track overflows and updates its edge controls', () => {
    render(
        <MemoryRouter>
            <PosterRow title="Popular this week" seeAllTo="/movies">
                <span>Arrival</span>
                <span>Moonlight</span>
            </PosterRow>
        </MemoryRouter>,
    );

    const track = screen.getByRole('list', { name: 'Popular this week' });
    const scroll = vi.fn();
    Object.defineProperties(track, {
        clientWidth: { value: 200 },
        scrollWidth: { value: 400 },
        scrollBy: { value: scroll },
    });
    fireEvent.scroll(track);

    expect(track).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('link', { name: 'See all popular this week' })).toHaveAttribute('href', '/movies');
    expect(screen.getByRole('button', { name: 'Previous posters' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next posters' }));
    expect(scroll).toHaveBeenCalledWith({ left: 200 });

    track.scrollLeft = 200;
    fireEvent.scroll(track);
    expect(screen.getByRole('button', { name: 'Next posters' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous posters' })).toBeEnabled();
});
