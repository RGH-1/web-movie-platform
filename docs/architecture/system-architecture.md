# System architecture

This is one modular Laravel application and one React SPA. Controllers and service classes are modules within the same PHP deployment; the repository does not implement independent recommendation or sentiment microservices.

```mermaid
flowchart LR
  Browser[React SPA: Vite, Router, Axios, Echo] -->|cookies + JSON| Laravel[Laravel 12 API]
  Browser -->|private channel auth| Laravel
  Laravel --> C[Controllers + Form Requests]
  C --> P[Policies / Gate / middleware]
  C --> S[Domain services]
  S --> E[Eloquent models]
  E --> DB[(MySQL)]
  S --> TMDB[TMDB]
  S --> Geo[Open-Meteo / Geoapify]
  Laravel --> Q[(database queue)]
  Q --> Azure[Azure AI Language]
  Laravel --> Reverb[Laravel Reverb]
  Laravel --> Files[private local video files]
  Reverb --> Browser
```

## Frontend

The React/Vite application uses React Router for pages, Axios for `/api` requests, Bootstrap for UI, and Laravel Echo with Pusher JS for private Movie Night messages. Browser calls use Sanctum’s CSRF-cookie/session pattern. `VITE_API_BASE_URL` and `VITE_REVERB_*` supply the runtime endpoints.

## Backend modules

Routes in `backend/routes/api.php` select controllers. Form Requests validate registrations, login, profile, reviews, Movie Night writes and admin catalogue actions; focused controllers perform route-specific validation where no Form Request exists. Middleware distinguishes public routes, authenticated enabled accounts, profile-complete features and `access-admin`. `ReviewPolicy` and `MovieNightPolicy` enforce ownership, organizer and membership rules.

Service classes isolate TMDB, recommendations, nearby cinemas/weather, catalogue administration, Movie Night voting/access, and sentiment provider behavior. Eloquent models persist the domain; API Resources shape reviews, profiles, lists, invitations, Movie Nights and messages. MySQL also stores sessions, cache and queued jobs under the default development settings.

## Authentication and authorization

Local authentication is Laravel’s session guard behind Sanctum. The SPA first receives `/sanctum/csrf-cookie`, then sends same-origin credentials. Socialite handles Google, GitHub and Facebook redirect/callback web routes and links identities in `social_accounts`. Disabled accounts are rejected; incomplete profiles can read selected account endpoints but cannot use features in the `profile.complete` route group. Administrators require the `access-admin` Gate.

## Movie Night, streaming and real time

```mermaid
sequenceDiagram
  participant O as Organizer/participant SPA
  participant API as Laravel
  participant DB as MySQL
  participant R as Reverb
  O->>API: create/invite/RSVP/propose/vote/finalize
  API->>DB: validate policy and persist state
  O->>API: POST message
  API->>DB: save message
  API->>R: MovieNightMessageCreated after commit
  R-->>O: private movie-nights.{id} event
  O->>API: GET video / stream (Range)
  API->>DB: verify assigned asset and membership
  API-->>O: private MP4 bytes
```

Invitations create accepted participants; only the organizer can perform organizer-only transitions/actions. Candidate voting occurs only for eligible participants in a scheduled night. A selected `video_asset` points at a private local MP4; the stream endpoint performs policy checks and supports byte ranges. It never synchronizes play/pause/seek across viewers.

## Integrations and asynchronous work

TMDB backs discovery/detail/search-related provider calls. Open-Meteo and Geoapify support recommendation weather/nearby cinema views. Azure AI Language is optional: review text is queued to `AnalyzeReviewSentiment`, and a database queue worker performs classification when configured. Reverb broadcasts Movie Night messages only after persistence; private-channel authorization delegates to the Movie Night view policy.

See the [database ERD](database-erd.md) and [API reference](../api/README.md).
