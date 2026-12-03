# API reference

Base URL: `/api/v1`. JSON errors normally use Laravel’s `{ message, errors }` validation shape; successful resource endpoints commonly return `{ data: ... }`. Send `Accept: application/json`. `Auth` below means Sanctum session authentication plus an enabled account; `Complete` additionally means a complete profile; `Admin` means `access-admin`.

Before state-changing SPA calls, obtain `GET /sanctum/csrf-cookie` (web/Sanctum route, not `/api/v1`) and send the resulting cookie/XSRF header. Typical statuses are `200`, `201` (created), `204` (logout), `401` (unauthenticated), `403` (policy/Gate), `404` (missing/not visible), `409` (session conflict where applicable), `422` (validation) and `429` (throttled).

## Endpoint inventory

| Method / path | Access | Parameters/body | Result |
| --- | --- | --- | --- |
| GET `/api/health` | public | — | `{status:"ok"}` |
| GET `/api/integration/tmdb/search` | public | integration query | temporary TMDB test endpoint |
| POST `/auth/register` | public guest | `name,email,password,password_confirmation` | account; no `is_admin` |
| POST `/auth/login` | public guest | `email,password` | session user |
| POST `/auth/logout` | Auth | — | `204` |
| GET `/me` | Auth | — | current user |
| POST `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password` | public/public/Auth | contract-specific password fields | password flow |
| GET/PATCH `/me/profile` | Auth | profile fields / current password for email change | current profile |
| GET `/users/{userId}/profile` | public | — | public profile |
| GET `/users/{userId}/followers`, `/following` | public | pagination where supported | public connections |
| POST/DELETE `/users/{userId}/follow` | Auth | — | follow/unfollow |
| GET `/feed` | Auth | pagination | permitted followed activity |
| GET `/movies/discover`, `/popular`, `/upcoming`, `/genres` | public | `page`; discovery also `genre_id,year,min_rating,sort_by` | TMDB feed/genres |
| GET `/movies/search` | Complete | `query,page` | search results |
| GET `/movies/{tmdbId}`; POST `/movies/tmdb/{tmdbId}/resolve` | Complete | ID | TMDB detail / persisted local identity |
| GET `/catalog/movies`; GET `/catalog/movies/{movieId}` | Complete | listing query / ID | local catalogue |
| GET/POST `/catalog/movies/{movieId}/reviews` | public / Complete | `page`; body `rating,review_text` | review collection/resource |
| PATCH/DELETE `/reviews/{review}` | Complete + owner policy | `rating,review_text` | changed/deleted review |
| GET/PATCH `/me/movies/{movieId}/status`; GET `/me/movies` | Complete | `in_watchlist`, `watched_at` | personal status/list |
| GET/POST `/lists`; GET `/me/lists`; GET `/lists/public`; GET/PATCH/DELETE `/lists/{listId}` | Auth or Complete for mutations | name/description/public and list queries | list resources |
| POST/DELETE `/lists/{listId}/movies[/{movieId}]` | Complete | movie ID | changed list |
| GET `/recommendations`, `/recommendations/city` | Complete | `limit`, optional paired `latitude,longitude` | recommendations/provider context |
| GET `/cinemas/nearby` | Auth | coordinates/query required by controller | nearby cinema provider result |
| GET `/admin/dashboard`, `/admin/users`, `/admin/reviews`, `/admin/movies` | Admin | pagination/filter queries | administrative collections/statistics |
| POST `/admin/movies`; GET/PATCH/DELETE `/admin/movies/{movieId}` | Admin | local catalogue fields | local movie resource |
| PATCH `/admin/users/{userId}/status`; PATCH `/admin/reviews/{review}/moderation` | Admin | status / `status,reason` | updated user/review |

## Movie Night API

All below require `Auth + Complete`; authorization then limits visibility to organizer/participant and organizer-only operations.

| Method / path | Body/query | Authorization and response |
| --- | --- | --- |
| GET/POST `/movie-nights` | list: `page,per_page,status`; create: title, starts_at with offset, optional description/timezone/location/meeting_url/status | visible nights / created night |
| GET/PATCH `/movie-nights/{movieNight}`; POST `.../cancel` | patch editable fields; cancel has no body | view / organizer update-or-cancel policy |
| GET/POST `.../invitations`; PATCH `.../rsvp`; GET `/me/movie-night-invitations` | invite `invitee_id`; RSVP `status: accepted|declined`; inbox pagination | organizer invites; invitee responds |
| GET/POST `.../candidates`; PUT `.../vote`; POST `.../finalize` | proposal `movie_id`; vote `candidate_id`; optional finalization `candidate_id` | eligible participant proposes/votes; organizer finalizes |
| GET `.../video-assets`; PUT/GET `.../video`; GET `.../video/stream` | assign `video_asset_id` | organizer assigns; authorized viewer receives selected metadata/private MP4; stream supports Range and can return `206`/`416` |
| GET/POST `.../messages` | cursor pagination; body `text`, optional `video_timestamp_seconds,is_spoiler` | eligible viewer/message sender; message is `201` and broadcasts |
| GET/POST `/broadcasting/auth` | Echo channel authorization | Auth + Complete; private channel `movie-nights.{id}` |

`starts_at` must include an explicit UTC offset. Movie Night actions return `403` when policy eligibility fails and use `404` to avoid exposing unavailable protected data. Video streaming returns `404` when no assigned asset/file exists.

## Detailed contracts

Existing source-aligned examples and response schemas are linked here: [authentication](auth-contract.md), [profiles](profile-contract.md), [movie discovery](movie-discovery-contract.md), [search](movie-search-contract.md), [details](movie-details-contract.md), [catalogue](movie-catalog-contract.md), [reviews/sentiment](movie-reviews-contract.md), [lists](movie-lists-contract.md), [feeds](movie-feeds-contract.md), [recommendations](recommendations-contract.md), [nearby cinemas](nearby-cinemas.md), [admin dashboard](admin-dashboard-contract.md), [admin catalogue](admin-movie-catalog-contract.md), [moderation](admin-review-moderation-contract.md), and [Movie Nights](movie-nights-contract.md).

OAuth is handled outside the API by `GET /auth/{provider}/redirect` and `GET /auth/{provider}/callback`; see [OAuth setup](../oauth.md).
