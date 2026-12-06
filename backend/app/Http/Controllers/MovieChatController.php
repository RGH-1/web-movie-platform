<?php

namespace App\Http\Controllers;

use App\Exceptions\TmdbRequestException;
use App\Services\GeminiService;
use App\Services\TmdbService;
use App\Support\MovieGenres;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;
use UnexpectedValueException;

class MovieChatController
{
    private const TMDB_ROMCOM_KEYWORD = 9799;

    public function __invoke(Request $request, GeminiService $gemini): JsonResponse
    {
        $filters = $this->filterRules();
        $input = $request->validate([
            'message' => ['required', 'string', 'max:600'],
            'context' => ['sometimes', 'array:filters,picks,page,shown'],
            'context.filters' => ['sometimes', 'array:'.implode(',', array_keys($filters))],
            'context.picks' => ['sometimes', 'array', 'list', 'max:3'],
            'context.picks.*' => ['required', 'array:tmdb_id,title,release_date'],
            'context.picks.*.tmdb_id' => ['required', 'integer', 'between:1,2147483647'],
            'context.picks.*.title' => ['required', 'string', 'max:300'],
            'context.picks.*.release_date' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:2200-12-30'],
            'context.page' => ['sometimes', 'integer', 'between:1,500'],
            'context.shown' => ['sometimes', 'array', 'list', 'max:60'],
            'context.shown.*' => ['required', 'integer', 'between:1,2147483647'],
            'context.filters.genre_ids.*' => ['required', 'integer', 'distinct', Rule::in(MovieGenres::ids())],
            ...array_combine(array_map(fn ($field) => "context.filters.{$field}", array_keys($filters)), $filters),
        ]);

        $context = [
            'filters' => array_filter($input['context']['filters'] ?? [], fn ($value) => $value !== null),
            'picks' => $input['context']['picks'] ?? [],
            'page' => (int) ($input['context']['page'] ?? 1),
            'shown' => array_map('intval', $input['context']['shown'] ?? array_column($input['context']['picks'] ?? [], 'tmdb_id')),
        ];

        try {
            $message = trim($input['message']);
            $isGeneralUpcomingRequest = preg_match(
                '/^(?:give me (?:a |the )?|what(?: is|\x27s) (?:the )?)?(?:(?:most anticipated|most popular|popular|trending) )?upcoming (?:movie|film)s?[.!?]*$/iD',
                $message,
            );
            $instruction = $isGeneralUpcomingRequest
                ? ['action' => 'upcoming']
                : $gemini->movieChat($message, ['filters' => $context['filters'], 'picks' => $context['picks']]);
            $action = validator($instruction, [
                'action' => ['required', Rule::in(['find', 'upcoming', 'more', 'clarify', 'describe', 'shortest', 'newest', 'highest_rated'])],
                'filters' => ['sometimes', 'array:'.implode(',', array_keys($filters))],
                'newer_than_picks' => ['sometimes', 'boolean'],
                'pick' => ['sometimes', 'integer', 'between:1,3'],
                'question' => ['sometimes', 'string', 'max:240'],
                'filters.genre_ids.*' => ['required', 'integer', 'distinct', Rule::in(MovieGenres::ids())],
                ...array_combine(array_map(fn ($field) => "filters.{$field}", array_keys($filters)), $filters),
            ]);

            if ($action->fails()) {
                throw new UnexpectedValueException('Invalid movie chat instruction.');
            }

            $instruction = $action->validated();
            $result = match ($instruction['action']) {
                'find', 'upcoming', 'more' => $this->find($instruction, $context, app(TmdbService::class)),
                'clarify' => $this->reply($instruction['question'] ?? 'What sort of movie are you in the mood for?', $context),
                default => $this->answerAboutPicks($instruction, $context),
            };

            return response()->json($result)->header('Cache-Control', 'private, no-store');
        } catch (RequestException $exception) {
            if ($exception->response->status() === 429) {
                return response()->json(['message' => 'Movie chat is busy right now. Try again in a moment.'], 429);
            }
        } catch (TmdbRequestException $exception) {
            if ($exception->getPrevious() instanceof ConnectionException) {
                return response()->json([
                    'code' => 'MOVIE_CHAT_CATALOG_TIMEOUT',
                    'message' => 'The movie catalog took too long to respond.',
                ], 503);
            }
        } catch (ConnectionException|RuntimeException $exception) {
            // Provider and configuration failures share a safe, retryable response.
        }

        return response()->json(['message' => 'Movie chat is temporarily unavailable. Please try again.'], 503);
    }

    private function filterRules(): array
    {
        return [
            'genre_id' => ['nullable', 'integer', Rule::in(MovieGenres::ids())],
            'actor' => ['nullable', 'string', 'max:100'],
            'director' => ['nullable', 'string', 'max:100'],
            'genre_ids' => ['nullable', 'array', 'list', 'between:2,3'],
            'excluded_genre_id' => ['nullable', 'integer', Rule::in(MovieGenres::ids())],
            'max_runtime' => ['nullable', 'integer', 'between:1,600'],
            'min_rating' => ['nullable', 'numeric', 'between:0,10'],
            'year' => ['nullable', 'integer', 'between:1874,2200'],
            'from_year' => ['nullable', 'integer', 'between:1874,2200'],
            'to_year' => ['nullable', 'integer', 'between:1874,2200'],
            'from_date' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:2201-01-01'],
            'upcoming' => ['nullable', 'boolean'],
            'sort_by' => ['nullable', Rule::in(['vote_count_desc', 'popularity_desc', 'release_date_desc', 'rating_desc'])],
        ];
    }

    private function find(array $instruction, array $context, TmdbService $tmdb): array
    {
        $more = $instruction['action'] === 'more';
        $upcoming = $instruction['action'] === 'upcoming';
        if ($more && $context['picks'] === []) {
            return $this->reply('Ask me for some movie picks first, then I can show you more.', $context);
        }
        $changes = $more ? [] : ($instruction['filters'] ?? []);
        $filters = $upcoming
            ? ['upcoming' => true, 'sort_by' => 'popularity_desc'] + $changes
            : array_replace($context['filters'], $changes);
        if (! $upcoming && isset($changes['year']) && $changes['year'] < now()->year) {
            unset($filters['upcoming']);
        }
        if (isset($changes['genre_ids'])) {
            unset($filters['genre_id']);
        } elseif (isset($changes['genre_id'])) {
            unset($filters['genre_ids']);
        }
        if (isset($changes['year']) && ! isset($changes['from_year'], $changes['to_year'])) {
            unset($filters['from_year'], $filters['to_year'], $filters['from_date']);
        } elseif (array_key_exists('from_year', $changes) || array_key_exists('to_year', $changes)) {
            if (array_key_exists('from_year', $changes)) {
                unset($filters['from_date']);
            }
            if (isset($changes['from_year']) || isset($changes['to_year'])) {
                unset($filters['year']);
            }
        } elseif (! $upcoming && ! empty($instruction['newer_than_picks'])) {
            $exactYear = $filters['year'] ?? null;
            unset($filters['year']);
            $dates = array_filter(array_column($context['picks'], 'release_date'), fn ($date) =>
                $date !== null && ($exactYear === null || str_starts_with($date, "{$exactYear}-")));
            $latest = max(['', ...$dates]);
            if ($latest !== '') {
                $filters['from_date'] = max(
                    CarbonImmutable::parse($latest)->addDay()->toDateString(),
                    $filters['from_date'] ?? '',
                );
            } elseif ($exactYear !== null) {
                $filters['from_date'] = sprintf('%04d-01-01', $exactYear + 1);
            } else {
                $filters['sort_by'] = 'release_date_desc';
            }
        }
        $filters = array_filter($filters, fn ($value) => $value !== null);

        $genres = $filters['genre_ids'] ?? (isset($filters['genre_id']) ? [$filters['genre_id']] : []);
        $genres = array_map('intval', $genres);
        if (in_array((int) ($filters['excluded_genre_id'] ?? 0), $genres, true)) {
            return $this->reply('You asked to include and exclude the same genre. Which should I keep?', $context);
        }

        $year = $filters['year'] ?? null;
        $fromYear = $filters['from_year'] ?? null;
        $toYear = $filters['to_year'] ?? null;
        $start = max($filters['from_date'] ?? '', $fromYear === null ? '' : sprintf('%04d-01-01', $fromYear));
        $end = $toYear === null ? null : sprintf('%04d-12-31', $toYear);
        $upcoming = ! empty($filters['upcoming']);
        if ($upcoming) {
            $start = max($start, now()->addDay()->toDateString());
        }
        if ($end !== null && $start > $end) {
            return $this->reply('Those release dates don’t overlap. What year range should I use?', $context);
        }

        $today = now()->toDateString();
        $releasedBy = $upcoming ? $end : ($end === null ? $today : min($end, $today));
        $query = $filters + ['sort_by' => 'vote_count_desc'];
        $directedIds = null;
        foreach (['actor', 'director'] as $role) {
            if (! isset($filters[$role])) {
                continue;
            }
            $name = trim($filters[$role]);
            $personId = $this->fromTmdb(fn () => $tmdb->findPersonId($name));
            if ($personId === null) {
                return $this->reply("I couldn’t find a unique match for {$name}. Can you give me the full name?", $context);
            }
            $query["{$role}_id"] = $personId;
            if ($role === 'director') {
                $directedIds = $this->fromTmdb(fn () => $tmdb->directedMovieIds($personId));
            }
        }
        if ($start !== '') {
            $query['from_date'] = $start;
        }
        if ($releasedBy !== null) {
            $query['released_by'] = $releasedBy;
        }
        if (in_array(MovieGenres::IDS_BY_SLUG['romance'], $genres, true) && in_array(MovieGenres::IDS_BY_SLUG['comedy'], $genres, true)) {
            $query['keyword_id'] = self::TMDB_ROMCOM_KEYWORD;
        }
        $shown = $more ? $context['shown'] : [];
        $page = $more ? $context['page'] : 1;
        $matches = function (array $movie) use ($year, $start, $end, $genres, $shown, $directedIds): bool {
            $date = $movie['release_date'] ?? '';

            return ($year === null || str_starts_with($date, "{$year}-"))
                && ($start === '' || $date >= $start)
                && ($end === null || ($date !== '' && $date <= $end))
                && (count($genres) < 2 || array_diff($genres, $movie['genre_ids']) === [])
                && ! in_array($movie['tmdb_id'], $shown, true)
                && ($directedIds === null || in_array($movie['tmdb_id'], $directedIds, true));
        };
        $results = $this->fromTmdb(fn () => $tmdb->discoverMovies($query + ['page' => $page]));
        $movies = array_slice(array_filter($results['data'], $matches), 0, 3);
        if ($more && $movies === [] && $page < $results['meta']['total_pages']) {
            $page++;
            $results = $this->fromTmdb(fn () => $tmdb->discoverMovies($query + ['page' => $page]));
            $movies = array_slice(array_filter($results['data'], $matches), 0, 3);
        }
        $period = match (true) {
            $year !== null => "from {$year}",
            $fromYear !== null && $toYear !== null => "from {$fromYear} to {$toYear}",
            $toYear !== null => "through {$toYear}",
            default => null,
        };
        if ($movies === []) {
            if ($more) {
                return $this->reply('I couldn’t find more picks in this search. Want to change the filters?', $context);
            }
            $message = $period === null
                ? 'I couldn’t find a match with those filters. Which one would you like to loosen?'
                : "I couldn’t find any matches {$period}. Would you like to change the release dates?";

            return $this->reply($message, [...$context, 'filters' => $filters, 'page' => 1, 'shown' => []]);
        }

        $picks = array_map(fn ($movie) => [
            'tmdb_id' => $movie['tmdb_id'],
            'title' => $movie['title'],
            'release_date' => $movie['release_date'],
        ], $movies);

        $message = $period === null
            ? (count($movies) === 1 ? 'I found one match.' : 'Here are some picks that fit.')
            : (count($movies) === 1 ? "I found one match {$period}." : "Here are some picks {$period}.");
        if ($upcoming) {
            $message = 'Here are upcoming movies ranked by current TMDB popularity.';
        } elseif ($more) {
            $message = 'Here are more picks with the same filters.';
        }

        return $this->reply($message, [
            'filters' => $filters, 'picks' => $picks, 'page' => $page,
            'shown' => array_slice([...$shown, ...array_column($picks, 'tmdb_id')], -60),
        ], $movies);
    }

    private function answerAboutPicks(array $instruction, array $context): array
    {
        if ($context['picks'] === []) {
            return $this->reply('Ask me for some movie picks first, then I can help you compare them.', $context);
        }

        $tmdb = app(TmdbService::class);
        if ($instruction['action'] === 'describe') {
            $pick = isset($instruction['pick']) ? ($context['picks'][$instruction['pick'] - 1] ?? null) : null;
            if ($pick === null) {
                return $this->reply('Which of the movies would you like to know more about?', $context);
            }
            $movie = $this->fromTmdb(fn () => $tmdb->getMovieDetails((int) $pick['tmdb_id']));

            return $this->reply($movie['title'].': '.($movie['overview'] ?? 'There’s no synopsis available for this title.'), $context);
        }

        $field = match ($instruction['action']) {
            'shortest' => 'runtime_minutes',
            'newest' => 'release_date',
            'highest_rated' => 'vote_average',
        };
        $movies = array_map(
            fn ($pick) => $this->fromTmdb(fn () => $tmdb->getMovieDetails((int) $pick['tmdb_id'])),
            $context['picks'],
        );
        $known = array_values(array_filter($movies, fn ($movie) => ($movie[$field] ?? null) !== null));
        if ($known === []) {
            return $this->reply('TMDB doesn’t have the information I need to compare these movies.', $context);
        }
        usort($known, fn ($a, $b) => $field === 'runtime_minutes' ? $a[$field] <=> $b[$field] : $b[$field] <=> $a[$field]);
        $value = $known[0][$field];
        $titles = implode(' and ', array_column(array_filter($known, fn ($movie) => $movie[$field] === $value), 'title'));
        $description = match ($field) {
            'runtime_minutes' => "{$value} minutes",
            'release_date' => "released {$value}",
            'vote_average' => "{$value}/10 on TMDB",
        };
        $qualifier = count($known) < count($movies) ? ' (some picks are missing this information)' : '';

        return $this->reply("Of the picks I could compare: {$titles} — {$description}{$qualifier}.", $context);
    }

    private function reply(string $reply, array $context, array $movies = []): array
    {
        return ['reply' => $reply, 'context' => [...$context, 'filters' => (object) $context['filters']], 'movies' => $movies];
    }

    private function fromTmdb(callable $fetch): mixed
    {
        return retry(2, $fetch, 300, fn ($error) =>
            $error instanceof TmdbRequestException && $error->getPrevious() instanceof ConnectionException);
    }
}
