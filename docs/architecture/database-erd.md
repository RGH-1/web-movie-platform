# Database ERD

Derived from Laravel migrations and Eloquent relations. IDs are Laravel `id()`/`foreignId()` bigint keys unless noted. `movies.id` is represented as a string by some API model casts but is a database key.

```mermaid
erDiagram
  USERS ||--o{ SOCIAL_ACCOUNTS : owns
  USERS ||--o{ REVIEWS : writes
  USERS o|--o{ REVIEWS : moderates
  USERS ||--o{ USER_MOVIE_STATUSES : records
  MOVIES ||--o{ REVIEWS : receives
  MOVIES ||--o{ USER_MOVIE_STATUSES : has
  USERS ||--o{ MOVIE_LISTS : owns
  MOVIE_LISTS ||--o{ MOVIE_LIST_ITEMS : contains
  MOVIES ||--o{ MOVIE_LIST_ITEMS : appears_in
  USERS ||--o{ FOLLOWS : follower
  USERS ||--o{ FOLLOWS : followed
  USERS ||--o{ MOVIE_NIGHTS : organizes
  MOVIES o|--o{ MOVIE_NIGHTS : wins
  VIDEO_ASSETS o|--o{ MOVIE_NIGHTS : assigned
  MOVIE_NIGHTS ||--o{ MOVIE_NIGHT_PARTICIPANTS : has
  USERS ||--o{ MOVIE_NIGHT_PARTICIPANTS : joins
  MOVIE_NIGHTS ||--o{ MOVIE_NIGHT_INVITATIONS : has
  USERS ||--o{ MOVIE_NIGHT_INVITATIONS : invitee
  USERS ||--o{ MOVIE_NIGHT_INVITATIONS : inviter
  MOVIE_NIGHTS ||--o{ MOVIE_NIGHT_CANDIDATES : has
  MOVIES ||--o{ MOVIE_NIGHT_CANDIDATES : proposed
  USERS o|--o{ MOVIE_NIGHT_CANDIDATES : proposes
  MOVIE_NIGHTS ||--o{ MOVIE_NIGHT_VOTES : receives
  MOVIE_NIGHT_CANDIDATES ||--o{ MOVIE_NIGHT_VOTES : selected
  USERS ||--o{ MOVIE_NIGHT_VOTES : casts
  MOVIE_NIGHTS ||--o{ MOVIE_NIGHT_MESSAGES : contains
  USERS ||--o{ MOVIE_NIGHT_MESSAGES : sends
```

## Key fields and constraints

| Table | Primary key / important foreign keys | Important uniqueness / constraints |
| --- | --- | --- |
| `users` | `id` | `email` unique when present; profile, privacy, admin and `disabled_at` fields added by later migrations. |
| `social_accounts` | `id`; `user_id → users` | unique (`provider`, `provider_user_id`) and (`user_id`, `provider`). |
| `movies` | `id` | `tmdb_id` unique/nullable; source is `tmdb` or `local`; MySQL checks source identity, rating range and positive runtime. |
| `reviews` | `id`; `user_id → users` cascade, `movie_id → movies` restrict, `moderated_by → users` null | unique (`user_id`, `movie_id`); rating 1–5. |
| `user_movie_statuses` | `id`; user cascade, movie restrict | unique (`user_id`, `movie_id`); `in_watchlist`, nullable `watched_at`. |
| `follows` | composite (`follower_id`, `followed_id`), both → users cascade | composite primary key; migration renamed the table from `user_follows`. |
| `movie_lists` | `id`; `user_id → users` cascade | public flag and nullable `published_at`. |
| `movie_list_items` | composite (`movie_list_id`, `movie_id`) | list cascade; movie restrict. |
| `movie_nights` | `id`; organizer restrict; optional winning movie restrict; optional video asset set-null | status: draft/scheduled/finalized/cancelled. |
| `movie_night_participants` | composite (`movie_night_id`, `user_id`) | both cascade. |
| `movie_night_invitations` | `id`; night, invitee, inviter | unique (`movie_night_id`, `invitee_id`); pending/accepted/declined. |
| `movie_night_candidates` | `id`; night cascade, movie restrict, nullable proposer set-null | unique (`movie_night_id`, `movie_id`) and (`movie_night_id`, `id`). |
| `movie_night_votes` | composite (`movie_night_id`, `user_id`) | composite FK (`movie_night_id`, `candidate_id`) ensures candidate belongs to that night. |
| `video_assets` | `id` | `file_path` unique; duration, title and optional thumbnail path. |
| `movie_night_messages` | `id`; night/user cascade | text, optional video timestamp and spoiler flag. |

Framework tables also include `password_reset_tokens` (email primary key), `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs` and `personal_access_tokens`. They are operational rather than core domain entities.
