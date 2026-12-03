# Development setup (Windows PowerShell)

## Prerequisites

Install Git, Node.js/npm, PHP **8.2+**, Composer and MySQL. The commands below use `localhost` consistently for browser URLs; do not mix it with `127.0.0.1` during Sanctum or OAuth flows.

## Install and configure

```powershell
git clone https://github.com/RGH-1/web-movie-platform.git
cd web-movie-platform
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
Set-Location backend; composer install
Set-Location ../frontend; npm install
```

Create a MySQL database (for example `web_movie_platform`) using your normal MySQL client. In `backend/.env`, set the real credentials:

```dotenv
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=web_movie_platform
DB_USERNAME=root
DB_PASSWORD=your-password
SESSION_DRIVER=database
QUEUE_CONNECTION=database
BROADCAST_CONNECTION=reverb
SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173
SESSION_DOMAIN=null
```

Then generate the local key and schema:

```powershell
Set-Location backend
php artisan key:generate
php artisan config:clear
php artisan migrate
php artisan migrate:status
```

`frontend/.env.local` is copied from the checked-in example and must contain the matching API and Reverb browser configuration:

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api
VITE_REVERB_APP_KEY=movie-night-local-key
VITE_REVERB_HOST=localhost
VITE_REVERB_PORT=8080
VITE_REVERB_SCHEME=http
```

## Run locally

Use separate PowerShell windows. Start the API and SPA first, then Reverb and the queue when demonstrating real-time chat or sentiment processing.

```powershell
# backend window
Set-Location backend; php artisan serve --host=localhost --port=8000
# frontend window
Set-Location frontend; npm run dev
# Reverb window
Set-Location backend; php artisan reverb:start
# worker window
Set-Location backend; php artisan queue:work database --queue=sentiment,default
```

Reverb uses `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET`, `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME`, `REVERB_SERVER_HOST` and `REVERB_SERVER_PORT` from `backend/.env`; the committed local values are usable as a matched set. Its allowed origin is derived from `FRONTEND_URL`.

## Providers: required versus optional

MySQL, an application key, the SPA/API URLs, Sanctum/session settings and migrations are required. TMDB is needed for provider-backed discovery/detail calls; all other providers degrade or are optional for a basic local run.

| Provider | Variables | Purpose / setup |
| --- | --- | --- |
| TMDB | `TMDB_BASE_URL`, `TMDB_API_READ_TOKEN` | Create a TMDB API read token; default base URL is `https://api.themoviedb.org/3`. |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Register `http://localhost:8000/auth/google/callback`. |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI` | Register `http://localhost:8000/auth/github/callback`. |
| Facebook | `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_REDIRECT_URI` | Register `http://localhost:8000/auth/facebook/callback`. Facebook may return no email, so finish the profile if prompted. |
| Azure AI Language | `AZURE_LANGUAGE_ENDPOINT`, `AZURE_LANGUAGE_KEY` | Optional review sentiment. Set a valid endpoint/key and run the worker. The example key is not a usable secret. |
| Open-Meteo | `OPEN_METEO_WEATHER_URL`, `OPEN_METEO_GEOCODING_URL` | Credential-free HTTPS endpoints for recommendation weather. |
| Geoapify | `GEOAPIFY_API_KEY` | Optional nearby-cinema lookup. |
| Sanctum | `SANCTUM_STATEFUL_DOMAINS`, `SESSION_DOMAIN`, `FRONTEND_URL` | Stateful cookies; frontend must request `/sanctum/csrf-cookie` before state-changing API requests. |

OAuth redirect routes are web routes: `/auth/{provider}/redirect` and `/auth/{provider}/callback`, not `/api/v1` endpoints. Keep the provider callback exactly equal to the configured value.

## Verify the local configuration

After setting TMDB credentials, clear the configuration cache and use Tinker to check that Laravel can read the token. This is a configuration check, not proof that the provider is available:

```powershell
Set-Location backend
php artisan config:clear
php artisan tinker
```

Then enter:

```php
filled(config('services.tmdb.token'))
```

It should return `true` when `TMDB_API_READ_TOKEN` is present. To check TMDB from this same local configuration, enter:

```php
$response = Illuminate\Support\Facades\Http::withToken(config('services.tmdb.token'))
    ->get(config('services.tmdb.base_url') . '/configuration');
$response->status();
```

A `200` requires a valid token and network access; do not treat it as a guaranteed result before running it.

For a manual Sanctum check, keep one browser cookie jar, use `Origin: http://localhost:5173` and `Accept: application/json`, request `GET /sanctum/csrf-cookie` (expect `204`), then sign in at `POST /api/v1/auth/login`. A valid login returns `200`; logout at `POST /api/v1/auth/logout` returns `204`. See the [authentication contract](api/auth-contract.md) for bodies and examples.

## Demonstration assets and tests

Run existing seeders only after migrations:

```powershell
Set-Location backend
php artisan db:seed
# Optional local-only administrator; first set DEV_ADMIN_PASSWORD to >=12 characters
php artisan db:seed --class=DevelopmentAdminSeeder
# Put a licensed MP4 at storage/app/private/videos/watch-room-demo.mp4 first
php artisan db:seed --class=VideoAssetSeeder
php artisan test
Set-Location ../frontend; npm test
```

See [demo-data.md](demo/demo-data.md) for the limits of those seeders and manual two-user workflow.

## Troubleshooting

- **419/CSRF or missing login:** request `/sanctum/csrf-cookie`, send credentials/cookies, use `localhost` everywhere, and run `php artisan config:clear` after `.env` changes.
- **Database connection/migration failure:** verify MySQL is running, database name/port/password, then run `php artisan migrate:status`; never use `migrate:fresh` against shared data.
- **OAuth state mismatch/callback failure:** align `APP_URL`, `FRONTEND_URL`, provider redirect URI and browser hostname; clear cookies after changing hosts.
- **No real-time chat:** start Reverb, ensure frontend `VITE_REVERB_*` matches backend `REVERB_*`, and authenticate `/api/v1/broadcasting/auth`. Only organizers/participants can authorize the private Movie Night channel.
- **Sentiment remains pending:** configure Azure credentials and run the database queue worker. Invalid/missing Azure configuration cannot be repaired by the worker.
- **Video 404:** the asset record alone is insufficient: its file must exist on the local private disk at the stored path.

## Dependency hygiene

Keep `composer.lock` and `package-lock.json` under version control so installations are reproducible. Do not commit `.env`/`.env.local`, passwords, provider keys, `vendor/`, `node_modules/`, build output or local database dumps. When dependencies change, use Composer or npm and document environment-specific fixes for the team.
