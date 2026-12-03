# Live demonstration guide

Complete [demo-data preparation](demo-data.md) first. Run Laravel, Vite, Reverb and the queue worker as documented in [development setup](../development-setup.md). Present from three independent browser sessions: **Organizer** (normal profile), **Participant** (private/second profile) and **Administrator** (third profile). This guide documents what should be demonstrated; it does not certify that credentials or external providers are working on a particular machine.

## 1. Authentication and profiles

- **Account/page:** Organizer at `/login`, then `/profile`.
- **Action:** Sign in, open Profile, edit a permitted profile field and save. Show the activity-sharing settings.
- **Expected:** The session remains authenticated and the profile returns the updated values. A disabled account would be rejected; complete profiles unlock the feature routes.
- **Implementation:** Sanctum cookie session, `ProfileController`, `UpdateProfileRequest`, enabled-account/profile-complete middleware.
- **Fallback:** Demonstrate local email/password registration at `/register` when OAuth provider settings are absent. Do not claim OAuth login succeeded without its configured provider.

## 2. Movie discovery and details

- **Account/page:** Organizer at `/movies`, then `/movies/{tmdbId}` or a local movie detail page.
- **Action:** Search/browse, open a movie, and show its detail metadata.
- **Expected:** With TMDB configured, provider-backed discovery/details appear. A chosen/resolved movie can be used in personal status and Movie Night features.
- **Implementation:** `MovieFeedController`, `MovieSearchController`, `MovieDetailsController`, TMDB service and local catalogue resolution.
- **Fallback:** Administrator opens `/admin/movies`, creates a local catalogue movie, then Organizer opens that local title instead.

## 3. Watchlist and watched movies

- **Account/page:** Organizer opens the prepared movie, then `/my-movies`.
- **Action:** Select **Add to watchlist**, then mark the movie watched. On `/my-movies`, switch between **Watchlist** and **Watched**.
- **Expected:** The movie appears in each applicable tab; removing both states removes the otherwise-empty status record.
- **Implementation:** `UserMovieStatusController` and `user_movie_statuses` with one row per user/movie.

## 4. Reviews and sentiment analysis

- **Account/page:** Organizer on the movie detail/review area.
- **Action:** Submit a 1–5 rating and non-empty review text; show the resulting review and sentiment status.
- **Expected:** The review is stored and, when Azure is configured, its sentiment job is queued. Status may remain pending/failed if the optional provider/worker is not ready.
- **Implementation:** `ReviewController`, `WriteReviewRequest`, `AnalyzeReviewSentiment`, database queue and Azure AI Language.
- **Fallback:** Demonstrate the persisted review and explicitly state that sentiment needs valid Azure configuration plus `queue:work`.

## 5. Follows and social activity

- **Account/page:** Participant opens Organizer’s public profile, follows it, then visits `/feed`.
- **Action:** Use the profile’s follow control and refresh/open the feed.
- **Expected:** Organizer activity is eligible to appear only when Organizer enabled the relevant activity/privacy options. This makes the privacy behavior visible rather than assuming all activity is public.
- **Implementation:** `FollowController`, `FollowingFeedController`, follows pivot and activity-sharing scopes.

## 6. Movie lists

- **Account/page:** Organizer at `/my-lists`, Participant at `/lists/public`.
- **Action:** Organizer creates a list, marks it public, adds the prepared movie, then Participant opens the public list.
- **Expected:** Organizer can edit/delete it; Participant can view it but not mutate it. Its feed visibility still depends on Organizer’s public-list sharing preference.
- **Implementation:** `MovieListController`, `movie_lists`, `movie_list_items`, ownership checks.

## 7. Personalized recommendations and location features

- **Account/page:** Organizer at `/recommendations`; optionally `/cinemas/nearby`.
- **Action:** Open recommendations and, if the browser/flow permits, provide location data. Show the result or provider-state feedback.
- **Expected:** Authenticated, complete profiles can request recommendations; optional weather/cinema context appears only when provider configuration and request data allow it.
- **Implementation:** `RecommendationController`, recommendation services, Open-Meteo and Geoapify.
- **Fallback:** State that the unavailable/error presentation is the correct result without TMDB/Geoapify/provider access—do not fabricate recommendations or cinemas.

## 8. Administrator features

- **Account/page:** Administrator at `/admin/dashboard`, `/admin/movies`, `/admin/users` and `/admin/reviews`.
- **Action:** Show dashboard metrics; show/create a local catalogue movie; show a user-status action and review moderation control without unnecessarily disabling a demo account.
- **Expected:** The pages load only for the local administrator and are blocked for ordinary accounts.
- **Implementation:** `access-admin` Gate; admin controllers/services; movie, user and review moderation routes.

## 9. Movie Night invitation

- **Account/page:** Organizer at `/movie-nights`; Participant at `/movie-nights` → **Invitations** tab.
- **Action:** Organizer selects **Plan a movie night**, creates a future scheduled night, opens its details and invites Participant. Participant selects **Accept** in Invitations, then **View Movie Night**.
- **Expected:** The event appears to Participant after acceptance; draft nights remain organizer-only.
- **Implementation:** `MovieNightController`, `MovieNightInvitationController`, `MovieNightAccessService`, invitation and participant tables.

## 10. Proposals, voting and finalization

- **Account/page:** Both accounts on `/movie-nights/{nightId}`.
- **Action:** In the vote board, search the prepared local/catalogue movie and choose **Propose**. Each accepted account uses the candidate’s vote control. Organizer uses the finalization control for a candidate.
- **Expected:** Proposals/votes are accepted only while the night is scheduled and the user is eligible; finalization selects one winning movie and moves the night to finalized.
- **Implementation:** `MovieNightVotingController`, `MovieNightVotingService`, candidate/vote tables and Movie Night policy.

## 11. Watch Room playback

- **Account/page:** Organizer then Participant at `/movie-nights/{nightId}/watch-room`.
- **Action:** Organizer opens **Choose clip**, selects the seeded licensed clip and clicks **Assign clip**. In both sessions, play and seek to different timestamps.
- **Expected:** Both authorized participants receive the private MP4; a range request supports playback/seeking. Their times stay different because synchronized playback is not implemented.
- **Implementation:** `MovieNightVideoController`, `VideoAsset`, private `local` disk and policy-protected range streaming.
- **Fallback:** If no MP4 was prepared, show the honest “No video clip has been selected”/unavailable state and point to the demo-data guide.

## 12. Real-time chat and spoilers

- **Account/page:** Both accounts remain in Watch Room with Reverb running.
- **Action:** Organizer sends a normal message; Participant sends a spoiler-marked message. Optionally attach the current playback timestamp, then click a timestamp marker to seek.
- **Expected:** Messages persist, the other session receives them over the private channel, spoiler status is rendered by the client, and a timestamp marker seeks the local player.
- **Implementation:** `MovieNightMessageController`, `MovieNightMessageCreated` broadcast event, `movie-nights.{id}` private channel and Reverb.
- **Fallback:** If the connection indicator is **Offline**, demonstrate persisted message history after refresh and state that this is not a successful real-time broadcast demonstration.

End by stating which optional providers were actually configured and which steps were shown using their documented fallbacks.
