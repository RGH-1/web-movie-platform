<?php

namespace App\Services;

use App\Exceptions\TmdbRequestException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;
use UnexpectedValueException;

class TmdbService
{
    public const DISCOVERY_SORTS = [
        'popularity_desc' => 'popularity.desc',
        'popularity_asc' => 'popularity.asc',
        'rating_desc' => 'vote_average.desc',
        'rating_asc' => 'vote_average.asc',
        'release_date_desc' => 'primary_release_date.desc',
        'release_date_asc' => 'primary_release_date.asc',
    ];

    // Only validated, parsed results are cached; failures throw and are never stored.
    private const FEED_TTL_SECONDS = 1800;

    private const DISCOVER_TTL_SECONDS = 600;

    private const STATIC_TTL_SECONDS = 86400;

    private string $baseUrl;

    private string $token;

    public function __construct()
    {
        $baseUrl = config('services.tmdb.base_url');
        $token = config('services.tmdb.token');

        if (
            ! is_string($baseUrl) || trim($baseUrl) === '' ||
            ! is_string($token) || trim($token) === ''
        ) {
            throw new RuntimeException(
                'TMDB API configuration is missing.'
            );
        }

        $this->baseUrl = $baseUrl;
        $this->token = $token;
    }

    public function get(string $endpoint, array $query = []): Response
    {
        try {
            $response = Http::withToken($this->token)
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(10)
                ->get(
                    rtrim($this->baseUrl, '/').'/'.ltrim($endpoint, '/'),
                    $query
                );
        } catch (ConnectionException $exception) {
            throw new TmdbRequestException(
                'Unable to connect to the movie information service.',
                previous: $exception,
            );
        }

        if ($response->failed()) {
            throw new TmdbRequestException(
                'The movie information service returned an error.',
                upstreamStatus: $response->status(),
                retryAfter: $response->header('Retry-After') ?: null,
            );
        }

        return $response;
    }

    public function getPopularMovies(int $page): array
    {
        return $this->getMovieFeed('/movie/popular', $page);
    }

    public function getUpcomingMovies(int $page): array
    {
        return $this->getMovieFeed('/movie/upcoming', $page);
    }

    public function discoverMovies(array $filters = []): array
    {
        $sort = $filters['sort_by'] ?? 'popularity_desc';
        $providerSort = $sort === 'vote_count_desc' ? 'vote_count.desc' : (self::DISCOVERY_SORTS[$sort] ?? null);
        if ($providerSort === null) {
            throw new InvalidArgumentException('Unsupported movie sort option.');
        }

        $query = ['sort_by' => $providerSort];
        foreach ([
            'genre_id' => 'with_genres',
            'actor_id' => 'with_cast',
            'director_id' => 'with_crew',
            'year' => 'primary_release_year',
            'min_rating' => 'vote_average.gte',
            'excluded_genre_id' => 'without_genres',
            'max_runtime' => 'with_runtime.lte',
            'released_by' => 'primary_release_date.lte',
            'keyword_id' => 'with_keywords',
        ] as $input => $parameter) {
            if (array_key_exists($input, $filters)) {
                $query[$parameter] = $filters[$input];
            }
        }
        if (isset($filters['genre_ids'])) {
            $query['with_genres'] = implode(',', $filters['genre_ids']);
        }
        $fromDate = $filters['from_date'] ?? '';
        if (isset($filters['from_year'])) {
            $fromDate = max($fromDate, sprintf('%04d-01-01', $filters['from_year']));
        }
        if ($fromDate !== '') {
            $query['primary_release_date.gte'] = $fromDate;
        }

        return $this->getMovieFeed('/discover/movie', (int) ($filters['page'] ?? 1), $query, self::DISCOVER_TTL_SECONDS);
    }

    public function findPersonId(string $name): ?int
    {
        $people = $this->get('/search/person', ['query' => $name, 'include_adult' => false])->json('results', []);
        $matches = array_filter($people, fn ($person) => is_int($person['id'] ?? null)
            && $person['id'] > 0 && is_string($person['name'] ?? null)
            && mb_strtolower($person['name']) === mb_strtolower($name));

        usort($matches, fn ($a, $b) => ($b['popularity'] ?? 0) <=> ($a['popularity'] ?? 0));
        if (isset($matches[1]) && ($matches[0]['popularity'] ?? 0) <= 2 * ($matches[1]['popularity'] ?? 0)) {
            return null;
        }

        return $matches[0]['id'] ?? null;
    }

    public function directedMovieIds(int $personId): array
    {
        $credits = $this->get("/person/{$personId}/movie_credits")->json('crew', []);
        return array_column(array_filter($credits, fn ($credit) => ($credit['job'] ?? null) === 'Director'), 'id');
    }

    /**
     * Bounded recommendation-only feed.  Existing catalogue endpoints retain
     * their ten-second transport behaviour; recommendations have a strict
     * two-second provider budget.
     */
    public function recommendationDiscover(array $filters = [], float $timeoutSeconds = 2.0): array
    {
        $query = ['sort_by' => 'popularity.desc'];
        if (isset($filters['genre_id'])) {
            $query['with_genres'] = (int) $filters['genre_id'];
        }

        return $this->getRecommendationFeed('/discover/movie', $query, $timeoutSeconds);
    }

    /** @return array{data:list<array<string,mixed>>,meta:array<string,int>} */
    public function recommendationSimilarMovies(int $movieId, float $timeoutSeconds = 2.0): array
    {
        if ($movieId < 1 || $movieId > 2147483647) {
            throw new InvalidArgumentException('The TMDB movie ID must be between 1 and 2147483647.');
        }

        return $this->getRecommendationFeed("/movie/{$movieId}/similar", [], $timeoutSeconds);
    }

    public function getMovieGenres(): array
    {
        return Cache::remember('tmdb:v1:genres', self::STATIC_TTL_SECONDS, fn (): array => $this->fetchMovieGenres());
    }

    private function fetchMovieGenres(): array
    {
        $response = $this->get('/genre/movie/list', ['language' => 'en-US']);
        $genres = $response->json('genres');
        if (! $response->ok() || ! is_array($genres) || ! array_is_list($genres) || $genres === []) {
            throw new UnexpectedValueException('Invalid TMDB movie genres response.');
        }

        $result = [];
        foreach ($genres as $genre) {
            if (! is_array($genre) || ! is_int($genre['id'] ?? null) || $genre['id'] < 1 || $this->nullableText($genre['name'] ?? null) === null) {
                throw new UnexpectedValueException('Invalid TMDB movie genre.');
            }
            $result[] = ['id' => $genre['id'], 'name' => trim($genre['name'])];
        }

        return $result;
    }

    private function getMovieFeed(string $endpoint, int $page, array $query = [], int $ttl = self::FEED_TTL_SECONDS): array
    {
        $key = 'tmdb:v1:feed:'.$endpoint.':'.$page.':'.http_build_query($query);

        return Cache::remember($key, $ttl, fn (): array => $this->fetchMovieFeed($endpoint, $page, $query));
    }

    private function fetchMovieFeed(string $endpoint, int $page, array $query): array
    {
        $response = $this->get($endpoint, [
            'language' => 'en-US',
            'page' => $page,
        ] + $query);

        $payload = $response->json();
        $results = $payload['results'] ?? null;
        $totalPages = $payload['total_pages'] ?? null;
        $totalResults = $payload['total_results'] ?? null;

        if (
            ! $response->ok()
            || ! is_array($results)
            || ! array_is_list($results)
            || ! is_int($totalPages)
            || $totalPages < 0
            || ! is_int($totalResults)
            || $totalResults < 0
        ) {
            throw new UnexpectedValueException('Invalid TMDB movie feed response.');
        }

        $movies = [];
        foreach ($results as $movie) {
            if (! is_array($movie)) {
                throw new UnexpectedValueException('Invalid movie in TMDB feed.');
            }

            $id = $movie['id'] ?? null;
            $title = $this->nullableText($movie['title'] ?? null);

            if (! is_int($id) || $id < 1 || $id > 2147483647 || $title === null) {
                throw new UnexpectedValueException('Invalid movie in TMDB feed.');
            }

            $card = [
                'tmdb_id' => $id,
                'title' => $title,
                'overview' => $this->nullableText($movie['overview'] ?? null),
                'release_date' => $this->releaseDate($movie['release_date'] ?? null),
                'poster_url' => $this->imageUrl($movie['poster_path'] ?? null, 'w342'),
                'vote_average' => $this->movieRating($movie),
            ];
            if ($endpoint === '/discover/movie') {
                $card['genre_ids'] = array_values(array_filter(
                    is_array($movie['genre_ids'] ?? null) ? $movie['genre_ids'] : [],
                    fn ($id): bool => is_int($id) && $id > 0,
                ));
            }
            $movies[] = $card;
        }

        return [
            'data' => $movies,
            'meta' => [
                'page' => $page,
                'total_pages' => min(500, $totalPages),
                'total_results' => $totalResults,
            ],
        ];
    }

    /** @return array{data:list<array<string,mixed>>,meta:array<string,int>} */
    private function getRecommendationFeed(string $endpoint, array $query = [], float $timeoutSeconds = 2.0): array
    {
        $timeoutSeconds = max(0.001, min(2.0, $timeoutSeconds));
        try {
            $response = Http::withToken($this->token)
                ->acceptJson()
                ->connectTimeout($timeoutSeconds)
                ->timeout($timeoutSeconds)
                ->get(rtrim($this->baseUrl, '/').'/'.ltrim($endpoint, '/'), ['language' => 'en-US', 'page' => 1] + $query);
        } catch (ConnectionException $exception) {
            throw new TmdbRequestException('Unable to connect to the movie information service.', previous: $exception);
        }
        if ($response->failed()) {
            throw new TmdbRequestException('The movie information service returned an error.', upstreamStatus: $response->status(), retryAfter: $response->header('Retry-After') ?: null);
        }

        $payload = $response->json();
        $results = $payload['results'] ?? null;
        if (! is_array($results) || ! array_is_list($results)) {
            throw new UnexpectedValueException('Invalid TMDB movie feed response.');
        }

        $cards = [];
        foreach (array_slice($results, 0, 20) as $movie) {
            if (! is_array($movie) || ! is_int($movie['id'] ?? null) || $movie['id'] < 1 || $this->nullableText($movie['title'] ?? null) === null) {
                continue;
            }
            $cards[] = [
                'tmdb_id' => $movie['id'],
                'title' => $this->nullableText($movie['title']),
                'overview' => $this->nullableText($movie['overview'] ?? null),
                'release_date' => $this->releaseDate($movie['release_date'] ?? null),
                'poster_url' => $this->imageUrl($movie['poster_path'] ?? null, 'w342'),
                'vote_average' => $this->movieRating($movie),
                'genre_ids' => array_values(array_filter(is_array($movie['genre_ids'] ?? null) ? $movie['genre_ids'] : [], fn ($id): bool => is_int($id) && $id > 0)),
            ];
        }

        return ['data' => $cards, 'meta' => ['page' => 1, 'total_pages' => 1, 'total_results' => count($cards)]];
    }

    public function getMovieDetails(int $movieId): array
    {
        if ($movieId < 1 || $movieId > 2147483647) {
            throw new InvalidArgumentException(
                'The TMDB movie ID must be between 1 and 2147483647.'
            );
        }

        return Cache::remember('tmdb:v1:details:'.$movieId, self::STATIC_TTL_SECONDS, fn (): array => $this->fetchMovieDetails($movieId));
    }

    private function fetchMovieDetails(int $movieId): array
    {
        $response = $this->get("/movie/{$movieId}", [
            'language' => 'en-US',
            'append_to_response' => 'credits,videos',
        ]);

        $movie = $response->json();

        if (
            ! $response->ok()
            || ! is_array($movie)
            || ($movie['id'] ?? null) !== $movieId
            || $this->nullableText($movie['title'] ?? null) === null
        ) {
            throw new UnexpectedValueException(
                'The movie information service returned an invalid movie response.'
            );
        }

        $credits = is_array($movie['credits'] ?? null)
            ? $movie['credits']
            : [];

        $videos = is_array($movie['videos'] ?? null)
            ? $movie['videos']
            : [];

        $runtime = $movie['runtime'] ?? null;

        return [
            'tmdb_id' => $movieId,
            'title' => $this->nullableText($movie['title']),
            'overview' => $this->nullableText($movie['overview'] ?? null),
            'release_date' => $this->releaseDate($movie['release_date'] ?? null),
            'runtime_minutes' => is_int($runtime) && $runtime > 0
                ? $runtime
                : null,
            'genres' => $this->movieGenres($movie['genres'] ?? null),
            'poster_url' => $this->imageUrl($movie['poster_path'] ?? null, 'w342'),
            'backdrop_url' => $this->imageUrl($movie['backdrop_path'] ?? null, 'w780'),
            'vote_average' => $this->movieRating($movie),
            'cast' => $this->principalCast($credits['cast'] ?? null),
            'director' => $this->movieDirector($credits['crew'] ?? null),
            'trailer' => $this->movieTrailer($videos['results'] ?? null),
        ];
    }

    /**
     * Normalized detail card for recommendation enrichment only.  It mirrors
     * the existing parser but preserves the recommendation two-second timeout.
     */
    public function recommendationMovieDetails(int $movieId, float $timeoutSeconds = 2.0): array
    {
        if ($movieId < 1 || $movieId > 2147483647) {
            throw new InvalidArgumentException('The TMDB movie ID must be between 1 and 2147483647.');
        }
        $timeoutSeconds = max(0.001, min(2.0, $timeoutSeconds));
        try {
            $response = Http::withToken($this->token)
                ->acceptJson()->connectTimeout($timeoutSeconds)->timeout($timeoutSeconds)
                ->get(rtrim($this->baseUrl, '/')."/movie/{$movieId}", ['language' => 'en-US', 'append_to_response' => 'credits']);
        } catch (ConnectionException $exception) {
            throw new TmdbRequestException('Unable to connect to the movie information service.', previous: $exception);
        }
        $movie = $response->json();
        if (! $response->ok() || ! is_array($movie) || ($movie['id'] ?? null) !== $movieId || $this->nullableText($movie['title'] ?? null) === null) {
            throw new UnexpectedValueException('The movie information service returned an invalid movie response.');
        }
        $credits = is_array($movie['credits'] ?? null) ? $movie['credits'] : [];

        return [
            'tmdb_id' => $movieId,
            'title' => $this->nullableText($movie['title']),
            'overview' => $this->nullableText($movie['overview'] ?? null),
            'release_date' => $this->releaseDate($movie['release_date'] ?? null),
            'runtime_minutes' => is_int($movie['runtime'] ?? null) && $movie['runtime'] > 0 ? $movie['runtime'] : null,
            'genres' => $this->movieGenres($movie['genres'] ?? null),
            'poster_url' => $this->imageUrl($movie['poster_path'] ?? null, 'w342'),
            'vote_average' => $this->movieRating($movie),
            'cast' => $this->principalCast($credits['cast'] ?? null),
            'director' => $this->movieDirector($credits['crew'] ?? null),
        ];
    }

    private function nullableText(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $value = trim($value);

        return $value === '' ? null : $value;
    }

    private function arrayEntries(mixed $value): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            return [];
        }

        return array_values(array_filter($value, 'is_array'));
    }

    private function imageUrl(mixed $path, string $size): ?string
    {
        $path = $this->nullableText($path);

        if ($path === null || ! preg_match('~^/[A-Za-z0-9._-]+$~D', $path)) {
            return null;
        }

        return "https://image.tmdb.org/t/p/{$size}{$path}";
    }

    private function releaseDate(mixed $value): ?string
    {
        $date = $this->nullableText($value);

        if ($date === null || ! preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date)) {
            return null;
        }

        [$year, $month, $day] = array_map('intval', explode('-', $date));

        return checkdate($month, $day, $year) ? $date : null;
    }

    private function movieGenres(mixed $genres): array
    {
        $result = [];

        foreach ($this->arrayEntries($genres) as $genre) {
            $id = $genre['id'] ?? null;
            $name = $this->nullableText($genre['name'] ?? null);

            if (is_int($id) && $id > 0 && $name !== null) {
                $result[] = [
                    'tmdb_id' => $id,
                    'name' => $name,
                ];
            }
        }

        return $result;
    }

    private function movieRating(array $movie): ?float
    {
        $voteCount = $movie['vote_count'] ?? null;
        $rating = $movie['vote_average'] ?? null;

        if (
            ! is_int($voteCount)
            || $voteCount <= 0
            || (! is_int($rating) && ! is_float($rating))
            || $rating < 0
            || $rating > 10
        ) {
            return null;
        }

        return (float) $rating;
    }

    private function principalCast(mixed $cast): array
    {
        return collect($this->arrayEntries($cast))
            ->filter(fn (array $person): bool => is_int($person['id'] ?? null)
                && $person['id'] > 0
                && $this->nullableText($person['name'] ?? null) !== null
            )
            ->sortBy(fn (array $person): int => is_int($person['order'] ?? null)
                    ? $person['order']
                    : PHP_INT_MAX
            )
            ->take(8)
            ->map(fn (array $person): array => [
                'tmdb_person_id' => $person['id'],
                'name' => $this->nullableText($person['name']),
                'character' => $this->nullableText($person['character'] ?? null),
                'profile_url' => $this->imageUrl($person['profile_path'] ?? null, 'w185'),
            ])
            ->values()
            ->all();
    }

    private function movieDirector(mixed $crew): ?string
    {
        foreach ($this->arrayEntries($crew) as $person) {
            $name = $this->nullableText($person['name'] ?? null);

            if (($person['job'] ?? null) === 'Director' && $name !== null) {
                return $name;
            }
        }

        return null;
    }

    private function movieTrailer(mixed $videos): ?array
    {
        $fallback = null;

        foreach ($this->arrayEntries($videos) as $video) {
            $key = $this->nullableText($video['key'] ?? null);

            if (
                ($video['site'] ?? null) !== 'YouTube'
                || ($video['type'] ?? null) !== 'Trailer'
                || $key === null
                || ! preg_match('/^[A-Za-z0-9_-]{11}$/D', $key)
            ) {
                continue;
            }

            $trailer = [
                'site' => 'YouTube',
                'key' => $key,
            ];

            if (($video['official'] ?? false) === true) {
                return $trailer;
            }

            $fallback ??= $trailer;
        }

        return $fallback;
    }
}
