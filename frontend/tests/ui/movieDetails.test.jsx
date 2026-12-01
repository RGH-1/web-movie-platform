import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MovieDetailsPage from '../../src/pages/MovieDetailsPage';
import { movieDetailsResponse } from '../fixtures/movieDetails';

describe('movie details layout (AB#54)', () => {
    it('renders the movie facts, details, cast and trailer action', () => {
        render(<MovieDetailsPage movie={movieDetailsResponse.data} />);
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Interstellar');
        expect(document.title).toBe('Interstellar (2014) · Movie Platform');
        const details = within(screen.getByRole('region', { name: 'Details' }));
        const release = details.getByText(new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
            .format(new Date('2014-11-05')));
        expect(release).toHaveAttribute('datetime', '2014-11-05');
        for (const text of ['169 min', '8.4 / 10', 'Christopher Nolan', 'Science Fiction,', 'Adventure']) {
            expect(details.getByText(text)).toBeInTheDocument();
        }
        const cast = within(screen.getByRole('region', { name: 'Principal cast' }));
        for (const text of ['Matthew McConaughey', 'Cooper', 'Anne Hathaway', 'Brand']) {
            expect(cast.getByText(text)).toBeInTheDocument();
        }
        expect(screen.getByText(movieDetailsResponse.data.overview)).toBeInTheDocument();
        expect(within(screen.getByRole('group', { name: 'Your actions' })).getByRole('button', { name: 'Watch trailer' })).toBeVisible();
        expect(screen.getByRole('img', { name: 'Interstellar poster' })).toHaveAttribute('src', movieDetailsResponse.data.poster_url);
        expect(screen.getByRole('img', { name: 'Interstellar backdrop' })).toHaveAttribute('fetchpriority', 'high');
    });

    it('renders missing optional metadata without crashing or showing broken images', () => {
        render(<MovieDetailsPage movie={{ tmdb_id: 1, title: 'Minimal movie', trailer: null }} />);
        for (const text of ['No poster available', 'No backdrop available', 'No synopsis available.',
            'No genres available.', 'No cast information available.', 'No trailer available.']) {
            expect(screen.getByText(text)).toBeInTheDocument();
        }
        expect(screen.getAllByText('Not available')).toHaveLength(4);
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('replaces failed poster, backdrop and cast photos with placeholders', () => {
        const movie = { ...movieDetailsResponse.data, cast: [{
            ...movieDetailsResponse.data.cast[0], profile_url: 'https://example.com/missing.jpg',
        }] };
        render(<MovieDetailsPage movie={movie} />);
        fireEvent.error(screen.getByRole('img', { name: 'Interstellar poster' }));
        fireEvent.error(screen.getByRole('img', { name: 'Interstellar backdrop' }));
        fireEvent.error(screen.getByRole('img', { name: 'Matthew McConaughey' }));
        expect(screen.getByText('No poster available')).toBeInTheDocument();
        expect(screen.getByText('No backdrop available')).toBeInTheDocument();
        expect(screen.getByText('No cast photo available')).toBeInTheDocument();
    });

    it('renders a zero rating, optional cast role and synopsis as plain text', () => {
        const { container } = render(
            <MovieDetailsPage movie={{
                ...movieDetailsResponse.data, vote_average: 0, overview: '<script>not HTML</script>',
                cast: [{ ...movieDetailsResponse.data.cast[0], character: null }],
            }} />,
        );
        expect(screen.getByText('0.0 / 10')).toBeInTheDocument();
        expect(screen.getByText('Role not available')).toBeInTheDocument();
        expect(screen.getByText('<script>not HTML</script>')).toBeInTheDocument();
        expect(container.querySelector('script')).toBeNull();
    });

    it('can display a new image after an earlier movie image failed', () => {
        const { rerender } = render(<MovieDetailsPage movie={movieDetailsResponse.data} />);
        fireEvent.error(screen.getByRole('img', { name: 'Interstellar poster' }));
        rerender(<MovieDetailsPage movie={{
            ...movieDetailsResponse.data, title: 'Another movie', poster_url: 'https://example.com/another.jpg',
        }} />);
        expect(screen.getByRole('img', { name: 'Another movie poster' })).toHaveAttribute('src', 'https://example.com/another.jpg');
    });

    it('opens the trailer dialog with a privacy-enhanced embed and YouTube fallback', () => {
        render(<MovieDetailsPage movie={movieDetailsResponse.data} />);
        const trigger = screen.getByRole('button', { name: 'Watch trailer' });
        fireEvent.click(trigger);
        const dialog = screen.getByRole('dialog', { name: 'Interstellar trailer' });
        expect(within(dialog).getByTitle('Interstellar trailer')).toHaveAttribute(
            'src', 'https://www.youtube-nocookie.com/embed/zSWdZVtXT7E',
        );
        const fallback = within(dialog).getByRole('link', { name: 'Open trailer on YouTube' });
        expect(fallback).toHaveAttribute('href', 'https://www.youtube.com/watch?v=zSWdZVtXT7E');
        expect(fallback).toHaveAttribute('target', '_blank');
        expect(fallback).toHaveAttribute('rel', 'noopener noreferrer');
        fireEvent(dialog, new Event('cancel', { cancelable: true }));
        expect(dialog).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it('rejects invalid and unsupported trailer information', () => {
        const { rerender } = render(<MovieDetailsPage movie={{
            ...movieDetailsResponse.data, trailer: { site: 'YouTube', key: 'invalid/key' },
        }} />);
        expect(screen.getByText('No trailer available.')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Watch trailer' })).not.toBeInTheDocument();
        rerender(<MovieDetailsPage movie={{
            ...movieDetailsResponse.data, trailer: { site: 'Other', key: 'zSWdZVtXT7E' },
        }} />);
        expect(screen.getByText('No trailer available.')).toBeInTheDocument();
    });
});
