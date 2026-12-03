# Movie Discovery & Social Platform

A university Web Programming 2 project for discovering movies, maintaining a personal movie library, sharing reviews and activity, and running collaborative Movie Nights.

## Implemented architecture

The application is a React 19 single-page application built with Vite. It calls one Laravel 12 JSON API and uses cookie-based Laravel Sanctum authentication. Laravel owns controllers, Form Requests, policies, Eloquent models, services, a database-backed queue and Reverb broadcasting; MySQL stores application data. `services/` contains documentation/placeholders, not deployed microservices.

- **Frontend:** React, React Router, Axios, Bootstrap, Laravel Echo/Pusher client and Leaflet.
- **Backend:** PHP 8.2+, Laravel 12, Sanctum, Socialite and Reverb.
- **Persistence/runtime:** MySQL, database sessions, cache and queue; private local video storage.
- **Optional providers:** TMDB, Google/GitHub/Facebook OAuth, Azure AI Language, Geoapify and Open-Meteo.

## Features

Movie discovery, search and TMDB detail resolution; local/admin movie catalogue; ratings and reviews with optional asynchronous sentiment analysis; watchlist/watched status; profiles, follows, activity feed and privacy controls; public/private movie lists; recommendations, weather and nearby cinemas; administrator dashboard, users, catalogue and review moderation; and Movie Nights with invitations, RSVP, candidates, voting, finalization, protected MP4 streaming, spoiler-tagged chat and Reverb updates. Watch Room playback is deliberately **not synchronized** between browsers.

## Repository layout

```text
frontend/  React application and its tests
backend/   Laravel API, migrations, seeders and PHPUnit tests
docs/      setup, architecture, ERD, API contracts, demo and verification guides
services/  provider/service notes; not independent running services
```

## Requirements

Git, Node.js/npm, PHP 8.2+, Composer and MySQL. Reverb and queue processing run through Laravel and need no separately installed server for the local defaults.

## Quick start (Windows PowerShell)

```powershell
git clone https://github.com/RGH-1/web-movie-platform.git
cd web-movie-platform
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
Set-Location backend; composer install
php artisan key:generate
# Set MySQL credentials in .env, then:
php artisan migrate
Set-Location ../frontend; npm install
```

Use four PowerShell windows after configuration:

```powershell
# backend
php artisan serve --host=localhost --port=8000
# frontend
npm run dev
# backend
php artisan reverb:start
# backend
php artisan queue:work database --queue=sentiment,default
```

The full, source-verified procedure—including environment variables, provider setup, demo data and troubleshooting—is in [the development setup guide](docs/development-setup.md).

## Tests

```powershell
Set-Location backend; php artisan test
Set-Location ../frontend; npm test
```

Run linting with `Set-Location frontend; npm run lint`. Tests require their configured test environment/database; do not point a test command at valuable development data.

## Documentation

- [System architecture](docs/architecture/system-architecture.md)
- [Database ERD](docs/architecture/database-erd.md)
- [API reference](docs/api/README.md)
- [Development setup](docs/development-setup.md)
- [Demo-data preparation](docs/demo/demo-data.md) and [live demo guide](docs/demo/live-demo.md)
- [AB#159 finalization checklist](docs/finalization-checklist.md)

Never commit `.env`, credentials, private MP4s, `vendor/` or `node_modules/`.

## Team workflow and Azure Boards

Use `dev` as the integration branch; do not push directly to `main` or `dev`. Create focused branches such as `feature/<work-item-id>-description`, `fix/<work-item-id>-description`, `docs/<work-item-id>-description`, or `test/<work-item-id>-description`.

```powershell
git switch dev
git pull origin dev
git switch -c docs/159-documentation
```

Use small imperative commits, open a pull request to `dev`, include `AB#<ID>` in the commit/PR (for example `AB#159 Complete project documentation`), and link the Azure Boards work item. Before merging, keep secrets and generated folders out of Git, run relevant checks, resolve conflicts, and obtain any required review. A work item is done only when its acceptance criteria are met and the work is integrated—not merely because a branch exists.
