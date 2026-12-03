# Demo-data preparation

Prepare this only in a disposable local MySQL database. It is a manual, reproducible workflow around existing features—not a claim that a complete fixture exists. Do not use real credentials, copyrighted video you cannot demonstrate, or a shared database.

## What existing seeders do (and do not) provide

| Seeder / command | What it does | What it does **not** do |
| --- | --- | --- |
| `php artisan db:seed` | Runs `DatabaseSeeder`, which creates one factory user with `test@example.com`. | It does not establish a known password or create movies, reviews, follows, lists, Movie Nights, invitations or votes. |
| `php artisan db:seed --class=DevelopmentAdminSeeder` | In the `local` environment only, creates the configured administrator if that email is unused. | It does not promote an existing non-admin user and does not reset an existing administrator. |
| `php artisan db:seed --class=VideoAssetSeeder` | Registers/updates the fixed `videos/watch-room-demo.mp4` asset when the file exists on Laravel’s local private disk. | It does not download/copy an MP4, create Movie Nights, or assign the asset to a night. |

## 1. Prepare three sessions and accounts

1. Start the API and SPA as described in [development setup](../development-setup.md).
2. In a normal browser profile, visit `/register`; create the **Organizer** with a local disposable email and a password of at least 12 characters. Complete the Profile page after first sign-in.
3. In an InPrivate/Incognito window or a different browser profile, repeat `/register` for the **Participant**, then complete its profile. Do not use two tabs in the same profile: Sanctum uses one cookie session.
4. In `backend/.env`, set a local `DEV_ADMIN_PASSWORD` of at least 12 characters. Optionally set `DEV_ADMIN_NAME` and `DEV_ADMIN_EMAIL`; do not add a real secret to documentation or source control. Run:

   ```powershell
   Set-Location backend
   php artisan db:seed --class=DevelopmentAdminSeeder
   ```

5. Open a third private profile, visit `/login`, and sign in as that configured **Administrator**. This account is necessary only for the administrator demonstration and a local-catalogue fallback.

Record the three locally chosen email addresses privately for the live demo. No default organizer, participant, or administrator credentials are supplied by the repository.

## 2. Prepare at least one usable movie

Preferred path (TMDB available):

1. Put a valid `TMDB_API_READ_TOKEN` in `backend/.env`, run `php artisan config:clear`, then sign in as Organizer.
2. Open `/movies`, search/open a title, and use the app’s normal detail flow. When a Movie Night candidate must be chosen, resolve that TMDB movie so it exists in the local catalogue.

Fallback path (no TMDB): sign in as Administrator, open `/admin/movies`, create a local movie with the form, and retain its title for the following steps. This is the supported local-catalogue route; do not insert rows directly into MySQL.

## 3. Prepare personal and social activity

With Organizer signed in:

1. Open the selected movie detail page and add it to the watchlist. Open `/my-movies` to confirm it appears on the **Watchlist** tab.
2. Mark it watched and confirm the **Watched** tab contains it.
3. Submit a rating and a non-empty review. If Azure and the worker are configured, wait only for the displayed sentiment state; do not promise a successful label before it appears.
4. Open `/profile` and enable the activity/privacy switches needed for the intended feed demonstration (ratings, reviews and/or public lists).
5. Open `/my-lists`, create a list, set it public, and add the selected movie. Confirm it from `/lists/public`.

With Participant signed in, open Organizer’s public profile (the profile link from the list or feed is suitable), select **Follow**, then open `/feed`. The feed only shows Organizer items whose corresponding privacy controls are enabled.

## 4. Prepare the Movie Night workflow

With Organizer signed in:

1. Go to `/movie-nights` and select **Plan a movie night**.
2. Use a future date/time with an explicit timezone in the form. Give it an identifiable title and save it as scheduled (a draft is visible only to Organizer).
3. Open the resulting `/movie-nights/{nightId}` page. In **Movie night tools**, invite Participant using Participant’s numeric user ID as required by the implemented invitation control/API. If the ID is not known from the UI, obtain it from an Organizer-visible public-profile/API response; do not guess one.

With Participant signed in:

4. Go to `/movie-nights`, select the **Invitations** tab, and choose **Accept** for the event. The accepted invitation creates the participant membership required for protected views, candidates, votes and chat.

With either accepted account:

5. On the night detail page, use the vote board search to find the prepared local/catalogue movie and choose **Propose**. Each person may vote using the displayed candidate control.

With Organizer signed in:

6. Select the finalization control for the chosen candidate. Expected state: the night becomes `finalized` with a winning movie. Do this only after the voting demonstration because scheduled is the state that accepts votes.

## 5. Prepare the Watch Room asset

1. Obtain a short licensed/owned MP4. Copy it to exactly `backend/storage/app/private/videos/watch-room-demo.mp4`.
2. Run the existing asset seeder:

   ```powershell
   Set-Location backend
   php artisan db:seed --class=VideoAssetSeeder
   ```

3. As Organizer, open `/movie-nights/{nightId}/watch-room`, open **Choose clip**, select **Watch Room Demo**, then choose **Assign clip**.
4. Open the same Watch Room URL in Participant’s separate session. Both sessions should now be authorized to load the protected stream. Seek to different positions to demonstrate that the application has protected playback, not synchronized playback.

## 6. Prepare real-time chat

Start `php artisan reverb:start` before opening the Watch Room. With the assigned video loaded, send one normal chat message and one message marked as a spoiler; optionally use the current playback timestamp. The sender and receiver should display **Live** only when private-channel authorization and Reverb are operating. If Reverb is unavailable, messages can still be demonstrated through a page reload, but that is not a real-time demonstration.

## Outstanding repeatability limits

There is no dedicated all-in-one demo fixture seeder and no seeder for organizer/participant accounts, movies, reviews, invitation, vote or finalized night. A clean, repeatable acceptance dataset therefore requires the manual workflow above and any required optional providers. Adding such a fixture seeder is an application-code change and intentionally outside AB#159’s documentation-only scope.
