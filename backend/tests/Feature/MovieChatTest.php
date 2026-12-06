<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MovieChatTest extends TestCase
{
    use RefreshDatabase;

    private const CHAT = '/api/v1/recommendations/chat';

    private const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models/*';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.gemini.key' => 'test-gemini-key',
            'services.gemini.model' => 'gemini-test-model',
            'services.tmdb.base_url' => 'https://api.themoviedb.org/3',
            'services.tmdb.token' => 'test-tmdb-token',
        ]);
        Http::preventStrayRequests();
    }

    public function test_follow_up_keeps_filters_and_answers_from_real_movie_data(): void
    {
        $this->actingAs(User::factory()->create());
        $older = ['id' => 123, 'title' => 'Older Comedy', 'release_date' => '2018-01-01'];
        $latest = ['id' => 456, 'title' => 'New Comedy', 'release_date' => '2018-12-01'];
        $another = ['id' => 789, 'title' => 'Another Comedy', 'release_date' => '2018-02-01'];

        Http::fake([
            self::GEMINI => Http::sequence()
                ->push($this->instruction(['action' => 'find', 'filters' => ['genre_id' => 35, 'max_runtime' => 99]]))
                ->push($this->instruction(['action' => 'find', 'newer_than_picks' => true, 'filters' => ['excluded_genre_id' => 16]]))
                ->push($this->instruction(['action' => 'shortest'])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::sequence()
                ->push(['results' => [$older], 'total_results' => 1, 'total_pages' => 1])
                ->push(['results' => [$latest, $another], 'total_results' => 2, 'total_pages' => 1]),
            'https://api.themoviedb.org/3/movie/456?*' => Http::response($latest + ['runtime' => 91]),
            'https://api.themoviedb.org/3/movie/789?*' => Http::response($another + ['runtime' => 85]),
        ]);

        $first = $this->postJson(self::CHAT, ['message' => 'A comedy under 100 minutes'])
            ->assertOk()->assertJsonPath('movies.0.tmdb_id', 123);

        $second = $this->postJson(self::CHAT, [
            'message' => 'Something newer, no animation',
            'context' => $first->json('context'),
        ])->assertOk()->assertJsonPath('context.filters', [
            'genre_id' => 35, 'max_runtime' => 99, 'excluded_genre_id' => 16, 'from_date' => '2018-01-02',
        ])->assertJsonPath('movies.0.tmdb_id', 456);

        $this->postJson(self::CHAT, [
            'message' => 'Which is shortest?',
            'context' => $second->json('context'),
        ])->assertOk()
            ->assertJsonPath('reply', 'Of the picks I could compare: Another Comedy — 85 minutes.')
            ->assertJsonPath('context', $second->json('context'));

        Http::assertSent(function (Request $request): bool {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            return ($query['primary_release_date_gte'] ?? null) === '2018-01-02'
                && ($query['with_genres'] ?? null) === '35'
                && ($query['without_genres'] ?? null) === '16'
                && ($query['with_runtime_lte'] ?? null) === '99';
        });
        Http::assertSent(fn (Request $request) => $request->hasHeader('x-goog-api-key', 'test-gemini-key')
            && str_contains($request->url(), 'gemini-test-model:generateContent'));
        Http::assertSentCount(7);
    }

    public function test_exact_year_follow_up_preserves_genre_and_excludes_wrong_years(): void
    {
        $this->actingAs(User::factory()->create());
        $recent = ['id' => 123, 'title' => 'Recent Comedy', 'release_date' => '2026-01-01'];
        $exact = ['id' => 456, 'title' => 'Comedy from 2000', 'release_date' => '2000-10-01'];
        $later = ['id' => 789, 'title' => 'Later Comedy', 'release_date' => '2000-11-01'];
        Http::fake([
            self::GEMINI => Http::sequence()
                ->push($this->instruction(['action' => 'find', 'filters' => ['genre_id' => 35]]))
                ->push($this->instruction(['action' => 'find', 'filters' => ['year' => 2000]]))
                ->push($this->instruction(['action' => 'find', 'newer_than_picks' => true])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::sequence()
                ->push(['results' => [$recent], 'total_results' => 1, 'total_pages' => 1])
                ->push(['results' => [$recent, $exact], 'total_results' => 2, 'total_pages' => 1])
                ->push(['results' => [$later], 'total_results' => 1, 'total_pages' => 1]),
        ]);

        $first = $this->postJson(self::CHAT, ['message' => 'Give me a comedy movie'])->assertOk();
        $second = $this->postJson(self::CHAT, [
            'message' => 'In the year 2000',
            'context' => $first->json('context'),
        ])->assertOk()
            ->assertJsonPath('context.filters', ['genre_id' => 35, 'year' => 2000])
            ->assertJsonPath('movies.0.tmdb_id', 456)
            ->assertJsonCount(1, 'movies');

        Http::assertSent(function (Request $request): bool {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            return ($query['primary_release_year'] ?? null) === '2000'
                && ($query['with_genres'] ?? null) === '35'
                && ! array_key_exists('primary_release_date_gte', $query);
        });

        $this->postJson(self::CHAT, [
            'message' => 'Something newer',
            'context' => $second->json('context'),
        ])->assertOk()
            ->assertJsonPath('context.filters', ['genre_id' => 35, 'from_date' => '2000-10-02'])
            ->assertJsonPath('movies.0.tmdb_id', 789);
    }

    public function test_release_year_range_replaces_exact_year_and_keeps_both_boundary_years(): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake([
            self::GEMINI => Http::response($this->instruction([
                'action' => 'find', 'filters' => ['from_year' => 2000, 'to_year' => 2005],
            ])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::response([
                'results' => [
                    ['id' => 1, 'title' => 'Too early', 'release_date' => '1999-12-31'],
                    ['id' => 2, 'title' => 'First day', 'release_date' => '2000-01-01'],
                    ['id' => 3, 'title' => 'Last day', 'release_date' => '2005-12-31'],
                    ['id' => 4, 'title' => 'Too late', 'release_date' => '2006-01-01'],
                    ['id' => 5, 'title' => 'Unknown date'],
                ],
                'total_results' => 5,
                'total_pages' => 1,
            ]),
        ]);

        $this->postJson(self::CHAT, [
            'message' => 'between 2000 and 2005',
            'context' => ['filters' => ['genre_id' => 35, 'max_runtime' => 99, 'year' => 2000]],
        ])->assertOk()
            ->assertJsonPath('reply', 'Here are some picks from 2000 to 2005.')
            ->assertJsonPath('context.filters', ['genre_id' => 35, 'max_runtime' => 99, 'from_year' => 2000, 'to_year' => 2005])
            ->assertJsonPath('movies.0.tmdb_id', 2)
            ->assertJsonPath('movies.1.tmdb_id', 3)
            ->assertJsonCount(2, 'movies');

        Http::assertSent(function (Request $request): bool {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            return ($query['primary_release_date_gte'] ?? null) === '2000-01-01'
                && ($query['primary_release_date_lte'] ?? null) === '2005-12-31'
                && ($query['with_genres'] ?? null) === '35'
                && ($query['with_runtime_lte'] ?? null) === '99'
                && ! array_key_exists('primary_release_year', $query);
        });
    }

    public function test_romcoms_default_to_audience_vote_count_and_allow_an_explicit_trending_sort(): void
    {
        $this->actingAs(User::factory()->create());
        $movies = [
            ['id' => 1, 'title' => 'Only Comedy', 'genre_ids' => [35]],
            ['id' => 2, 'title' => 'A Romantic Comedy', 'genre_ids' => [35, 10749]],
        ];
        Http::fake([
            self::GEMINI => Http::sequence()
                ->push($this->instruction(['action' => 'find', 'filters' => ['genre_ids' => [35, 10749]]]))
                ->push($this->instruction(['action' => 'find', 'filters' => ['sort_by' => 'popularity_desc']])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::response([
                'results' => $movies, 'total_results' => 2, 'total_pages' => 1,
            ]),
        ]);

        $first = $this->postJson(self::CHAT, [
            'message' => 'Give me a good romantic comedy',
            'context' => ['filters' => ['genre_id' => 35]],
        ])->assertOk()
            ->assertJsonPath('context.filters', ['genre_ids' => [35, 10749]])
            ->assertJsonPath('movies.0.tmdb_id', 2)
            ->assertJsonCount(1, 'movies');

        $this->postJson(self::CHAT, ['message' => 'What is trending right now?', 'context' => $first->json('context')])
            ->assertOk()->assertJsonPath('context.filters.sort_by', 'popularity_desc');

        foreach (['vote_count.desc', 'popularity.desc'] as $sort) {
            Http::assertSent(function (Request $request) use ($sort): bool {
                parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

                return ($query['with_genres'] ?? null) === '35,10749'
                    && ($query['with_keywords'] ?? null) === '9799'
                    && ($query['sort_by'] ?? null) === $sort;
            });
        }
    }

    public function test_upcoming_request_starts_fresh_instead_of_reusing_a_past_year(): void
    {
        $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-06'));
        $this->actingAs(User::factory()->create());
        Http::fake([
            'https://api.themoviedb.org/3/discover/movie?*' => Http::response([
                'results' => [
                    ['id' => 1, 'title' => 'Old pick', 'release_date' => '2004-05-01'],
                    ['id' => 2, 'title' => 'Future pick', 'release_date' => '2026-12-12'],
                ],
                'total_results' => 2, 'total_pages' => 1,
            ]),
        ]);

        $this->postJson(self::CHAT, [
            'message' => 'popular upcoming movie',
            'context' => ['filters' => ['year' => 2004, 'genre_id' => 35]],
        ])->assertOk()
            ->assertJsonPath('context.filters', ['upcoming' => true, 'sort_by' => 'popularity_desc'])
            ->assertJsonPath('movies.0.tmdb_id', 2)
            ->assertJsonCount(1, 'movies');

        Http::assertSent(function (Request $request): bool {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            return ($query['primary_release_date_gte'] ?? null) === '2026-12-07'
                && ($query['sort_by'] ?? null) === 'popularity.desc'
                && ! array_key_exists('primary_release_year', $query)
                && ! array_key_exists('primary_release_date_lte', $query);
        });
    }

    public function test_more_keeps_the_search_and_skips_picks_already_shown(): void
    {
        $this->actingAs(User::factory()->create());
        $movies = array_map(fn ($id) => ['id' => $id, 'title' => "Comedy {$id}", 'release_date' => '2004-05-01'], range(1, 6));
        Http::fake([
            self::GEMINI => Http::sequence()
                ->push($this->instruction(['action' => 'find', 'filters' => ['year' => 2004, 'genre_id' => 35]]))
                ->push($this->instruction(['action' => 'more']))
                ->push($this->instruction(['action' => 'more'])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::sequence()
                ->push(['results' => $movies, 'total_results' => 7, 'total_pages' => 2])
                ->push(['results' => $movies, 'total_results' => 7, 'total_pages' => 2])
                ->push(['results' => $movies, 'total_results' => 7, 'total_pages' => 2])
                ->push(['results' => [['id' => 7, 'title' => 'Comedy 7', 'release_date' => '2004-05-01']], 'total_results' => 7, 'total_pages' => 2]),
        ]);

        $first = $this->postJson(self::CHAT, ['message' => '2004 comedies'])->assertOk();
        $more = $this->postJson(self::CHAT, ['message' => 'show me more', 'context' => $first->json('context')])
            ->assertOk()->assertJsonPath('context.filters', ['year' => 2004, 'genre_id' => 35])
            ->assertJsonPath('context.shown', [1, 2, 3, 4, 5, 6])
            ->assertJsonPath('movies.0.tmdb_id', 4);
        $this->postJson(self::CHAT, ['message' => 'what else?', 'context' => $more->json('context')])
            ->assertOk()->assertJsonPath('context.page', 2)
            ->assertJsonPath('movies.0.tmdb_id', 7);
    }

    public function test_people_filters_require_cast_and_actual_directing_credits(): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake([
            self::GEMINI => Http::response($this->instruction([
                'action' => 'find', 'filters' => ['actor' => 'Actor Name', 'director' => 'Director Name'],
            ])),
            'https://api.themoviedb.org/3/search/person?*' => Http::sequence()
                ->push(['results' => [
                    ['id' => 11, 'name' => 'Actor Name', 'popularity' => 1],
                    ['id' => 10, 'name' => 'Actor Name', 'popularity' => 20],
                ]])
                ->push(['results' => [['id' => 20, 'name' => 'Director Name']]]),
            'https://api.themoviedb.org/3/person/20/movie_credits' => Http::response([
                'crew' => [['id' => 1, 'job' => 'Producer'], ['id' => 2, 'job' => 'Director']],
            ]),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::response([
                'results' => [['id' => 1, 'title' => 'Produced'], ['id' => 2, 'title' => 'Directed']],
                'total_results' => 2, 'total_pages' => 1,
            ]),
        ]);

        $this->postJson(self::CHAT, ['message' => 'Movies starring Actor Name and directed by Director Name'])
            ->assertOk()->assertJsonCount(1, 'movies')->assertJsonPath('movies.0.tmdb_id', 2);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'with_cast=10')
            && str_contains($request->url(), 'with_crew=20'));
    }

    public function test_guests_and_invalid_context_do_not_call_gemini(): void
    {
        Http::fake();
        $this->postJson(self::CHAT, ['message' => 'A comedy'])->assertUnauthorized();
        $this->actingAs(User::factory()->create());
        $this->postJson(self::CHAT, ['message' => 'Something newer', 'context' => ['filters' => ['genre_id' => 999]]])
            ->assertUnprocessable()->assertJsonValidationErrors('context.filters.genre_id');
        Http::assertNothingSent();
    }

    public function test_provider_quota_and_invalid_model_filters_are_handled_safely(): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake([self::GEMINI => Http::sequence()
            ->push(['error' => 'Provider limit'], 429)
            ->push($this->instruction(['action' => 'find', 'filters' => ['unexpected_filter' => 1]]))]);

        $this->postJson(self::CHAT, ['message' => 'A comedy'])->assertTooManyRequests();
        $this->postJson(self::CHAT, ['message' => 'A comedy'])->assertServiceUnavailable();
        Http::assertSentCount(2);
    }

    public function test_catalog_connection_retry_reuses_the_gemini_instruction(): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake([
            self::GEMINI => Http::response($this->instruction(['action' => 'find'])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::sequence()
                ->pushFailedConnection()
                ->push(['results' => [['id' => 123, 'title' => 'Comedy']], 'total_results' => 1, 'total_pages' => 1]),
        ]);

        $this->postJson(self::CHAT, ['message' => 'Find a comedy'])
            ->assertOk()->assertJsonPath('movies.0.title', 'Comedy');
        $this->assertCount(1, Http::recorded(fn (Request $request) => str_contains($request->url(), 'generativelanguage.googleapis.com')));
    }

    public function test_two_catalog_connection_failures_return_a_specific_retryable_error(): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake([
            self::GEMINI => Http::response($this->instruction(['action' => 'find'])),
            'https://api.themoviedb.org/3/discover/movie?*' => Http::sequence()
                ->pushFailedConnection()
                ->pushFailedConnection(),
        ]);

        $this->postJson(self::CHAT, ['message' => 'Find a comedy'])
            ->assertServiceUnavailable()->assertJsonPath('code', 'MOVIE_CHAT_CATALOG_TIMEOUT');
    }

    private function instruction(array $instruction): array
    {
        return ['candidates' => [['content' => ['parts' => [['text' => json_encode($instruction)]]]]]];
    }
}
