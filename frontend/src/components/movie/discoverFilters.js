export const DEFAULT_FILTERS = { genre_id: '', year: '', min_rating: '', sort_by: 'popularity_desc' };
export const DISCOVER_SORTS = [
    ['popularity_desc', 'Most popular'],
    ['popularity_asc', 'Least popular'],
    ['rating_desc', 'Highest rated'],
    ['rating_asc', 'Lowest rated'],
    ['release_date_desc', 'Newest releases'],
    ['release_date_asc', 'Oldest releases'],
];

export function readDiscoverFilters(params, maxYear) {
    const filters = Object.fromEntries(Object.entries(DEFAULT_FILTERS)
        .map(([key, fallback]) => [key, params.get(key) || fallback]));
    const { genre_id: genre, year, min_rating: rating, sort_by: sort } = filters;
    const errors = {};

    if (genre && (!/^\d+$/.test(genre) || Number(genre) < 1 || Number(genre) > 2147483647)) {
        errors.genre_id = ['Choose an available genre.'];
    }
    if (year && (!/^\d{4}$/.test(year) || Number(year) < 1874 || Number(year) > maxYear)) {
        errors.year = [`Choose a release year from 1874 to ${maxYear}.`];
    }
    if (rating && (!Number.isFinite(Number(rating)) || Number(rating) < 0 || Number(rating) > 10)) {
        errors.min_rating = ['Choose a TMDB score from 0 to 10.'];
    }
    if (!DISCOVER_SORTS.some(([value]) => value === sort)) {
        errors.sort_by = ['Choose an available sort order.'];
    }

    return { filters, errors };
}
