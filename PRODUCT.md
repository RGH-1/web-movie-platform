# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, almost equally important:

- **Movie fans** who discover films, track what they watched or want to watch, keep lists, write reviews, follow other people, and plan movie nights with friends.
- **Course graders** (Web Programming 2 instructor) evaluating the platform in a live demo for features, flows and quality.

The product must look and behave like a real product, not a class exercise. Serving real movie fans well is how it serves the graders.

## Product Purpose

A movie discovery and social platform: find movies, see details, rate and review them, organize watchlists and custom lists, follow people and see their activity, and plan movie nights together. Success is a complete, coherent product that a real user could use end to end and a grader can demo without hitting rough edges.

## Positioning

A broad all-in-one platform; no single feature leads. Its breadth is the point: discovery, personal tracking, social activity, group planning (movie nights) and smart features (recommendations, review sentiment) live in one place.

## Operating Context

- Single-page React app talking to a Laravel REST API backed by MySQL.
- Movie data comes from TMDB; other integrations include weather, nearby cinemas (Leaflet map) and real-time chat (Laravel Reverb + Echo).
- Roles: guest, signed-in user (profile completion required for some features), and admin (dashboard, movies, reviews, users).
- Not deployed; shown in a live demo.

## Capabilities and Constraints

- Features in the code: discovery and filters, movie details, statuses (watched/watchlist), reviews with sentiment, lists (private and public), public profiles, following and activity feed, recommendations, nearby cinemas, movie nights (invitations, shortlist voting, messages, watch room), release-calendar export, admin area.
- **Styling stays on Bootstrap 5**; do not mix in another styling framework.
- **Light and dark color schemes are both supported**; the CSS follows the OS preference via `prefers-color-scheme`.
- Icons come from `react-icons`.
- Project plan and team workflow live in `Design.md` (a planning document, not a visual design system).

## Evidence on Hand

- Real movie data, posters and metadata through TMDB.
- No real users, testimonials, usage numbers or press. Future work must not invent any.

## Product Principles

1. Look like a real product: every screen should hold up for real use, not only for the demo path.
2. Breadth with coherence: many features, one consistent experience between them.
3. Working beats impressive: a finished, reliable flow beats an ambitious half-built one.
4. Show real data: use real TMDB content and real user content, never placeholder claims.
