# BingeIt.: UI Redesign Design Document

| | |
|---|---|
| Status | Draft 1, for team review |
| Scope | `web-movie-platform/frontend` only (React 19 + Vite + Bootstrap 5.3) |
| Backend | Unchanged. Every screen in this document is built on the existing `/api/v1` contracts. |
| Companion files | `PRODUCT.md` (product truth), `Design.md` (project plan; not a visual spec) |
| Authority | This file is the visual and interaction source of truth for the redesign. If code and this file disagree, raise it in review; do not quietly diverge. |

> **Why this is not called `DESIGN.md`:** Windows file names are case-insensitive, so `DESIGN.md` would overwrite the existing `Design.md` planning document. After the build, the Impeccable documenter writes a token-bearing `DESIGN.md` into the repo; that file *describes the shipped system*. This file *specifies what to build*.

---

## 0. How to use this document

- **Want to see it first?** Open `design-samples/index.html` (section 14): static sample pages built from the tokens in section 5.
- **Building a page?** Read section 4 (visual direction), section 5 (design system) and that page's spec in section 8. Each page spec ends with acceptance criteria. A page is done when every one of them is true.
- **Building a shared component?** Section 6 lists every component, its variants and the states it must ship with.
- **Reviewing a PR?** Use the review checklist in section 12.
- **Unsure?** The order of authority is: the user's task works → accessibility → this document → personal taste.

---

## 1. Goals and non-goals

### Goals
1. Make the platform look and behave like a real movie product, sitting alongside **Letterboxd** (logging, rating, lists, following), **streaming apps** (browse, poster rows, title pages) and **IMDb/TMDB** (reference-quality title pages, cast, search).
2. One coherent experience across about 25 screens. Every screen uses the same shell, components, spacing and voice.
3. Familiar workflows. A user who has used any of the reference products should find search, the watchlist, rating, lists and profiles without thinking.
4. Zero visible Bootstrap defaults. Bootstrap stays as the engine (grid, utilities, JS behaviour) but none of its stock look ships.
5. Light and dark themes are both first-class and follow the OS setting.

### Non-goals
- No backend, API, database or route-contract changes. Where the API limits a design, the design adapts (section 3).
- No new styling framework (no Tailwind, no CSS-in-JS library). PRODUCT.md pins Bootstrap 5.
- No invented content: no fake reviews, user counts, testimonials or "trusted by" claims. Demo data comes from TMDB and real seeded accounts.
- No new features. The redesign re-presents what exists; it does not add followers-only chat, notifications, etc.

### What users must never see (from the team brief)
- Glowing neon edges, coloured halos, glassmorphism, gradient text.
- A "very basic" page: plain white or flat grey background, stacked Bootstrap cards, default blue buttons.
- Typical AI-generated tells: tracked uppercase eyebrow labels above every heading, purple/violet gradients, emoji or Unicode glyphs as icons, identical rounded cards with soft grey shadows, `01 / 02 / 03` section numbers, "→" appended to every link.
- Bootstrap showing through: `btn-primary` blue, default `alert` boxes, default focus glow, default `form-select` chevron, default pagination.

---

## 2. Audiences and use scenes

| Audience | Scene | What they need from the UI |
|---|---|---|
| Film fans (primary) | Evenings, laptop or phone, on a sofa or a desk, often in low light | Fast browse, posters first, one-tap watchlist and rating, social proof from people they follow, planning a night with friends |
| Course graders | A live demo on a projector or a laptop in a lit room, guided by a teammate | Every feature findable in under 10 seconds from the shell, polished states (loading, empty, error), no dead ends |
| Admins (team members) | Desktop, daytime | Dense tables, clear status, safe destructive actions |

Theme consequence: dark mode suits the primary scene; the projector demo favours light. **Both themes must pass the same review.** Run the final demo in whichever theme the room's lighting favours, and test both on the projector beforehand.

---

## 3. Constraints from the backend (design must fit these)

These come from `backend/routes/api.php` and `docs/api/*`. They are the reason several pages look the way they do.

### 3.1 What a signed-out visitor can load

| Data | Endpoint | Guest? |
|---|---|---|
| Popular, upcoming, filtered discovery, genres | `GET /movies/popular or upcoming or discover or genres` | **Yes** |
| Public profiles, followers, following | `GET /users/{id}/profile or followers or following` | **Yes** |
| Reviews for a catalog movie | `GET /catalog/movies/{id}/reviews` | **Yes** |
| Title search | `GET /movies/search` | No (signed in **and** profile complete) |
| Title page (TMDB or catalog) | `GET /movies/{tmdbId}`, `/catalog/movies/{id}` | No (signed in **and** profile complete) |
| Public lists index, list pages | `GET /lists/public`, `/lists/{id}` | No (signed in) |
| Everything personal: watchlist, lists, nights, feed, recommendations, cinemas | various | No |

**Decision (team answer): browse freely, gate on click.** Guests get a real Home and Discover built from public feeds. Clicking a title, searching, or any personal action (watchlist, rate, add to list, follow) opens the **sign-in gate** (section 7.1), which returns them to exactly where they were.

Frontend change this implies: `/movies` (Discover) moves out of `ProtectedRoute` so guests can use the Popular, Upcoming and Filters tabs. The search field stays visible to guests but opens the gate when submitted. Title routes stay protected.

### 3.2 Profile completion
Some endpoints return `403` with `code: PROFILE_INCOMPLETE` (usually social-login accounts missing an email). The UI never pre-blocks. When it happens, show the **completion banner** (component 6.14) with a "Complete profile" action to `/profile?edit=1`.

### 3.3 Data the API does *not* provide (design around it)

| Missing | Consequence for the design |
|---|---|
| User avatars | People are shown as **monogram avatars**: initials on a colour derived from the user id (stable per user). Never a grey silhouette. |
| Poster thumbnails in list summaries (`/me/lists`, `/lists/public`) | List covers are **typographic** (name, count, author, privacy) with no poster collage on index pages. Collages appear only on the list page itself, which does return movies. Do not fetch every list's movies to build covers (N+1 requests). |
| Backdrops in feed items | Feeds return only a `w342` poster. The Home billboard gets its backdrop from **one** details call for the featured film (members only); guests get a blurred-poster billboard (8.1). |
| Movie title on public-profile reviews (only `movie_id`) | Profile reviews show the review and a "View movie" link; no title or poster. |
| Runtime and genres in feed items | Cards show year and TMDB score only; genre and runtime appear on title pages. Discovery items do carry `genre_ids`, which can be mapped through `/movies/genres` for genre chips. |
| Push or notification APIs | There is no notification bell. Pending invitations appear as a count badge on the Movie Nights nav item, from `/me/movie-night-invitations`. |

### 3.4 Rating scales
- TMDB score: 0–10, one decimal. Label it **"TMDB"**.
- Platform rating: 1–5 whole stars. Shown as stars, average to one decimal.
- Never mix the two scales on one control. Filters use TMDB; reviews use stars. Copy says which is which.

### 3.5 Frontend tests
`frontend/tests/ui/*.test.jsx` (37 files) query by role, label and visible text. Every copy or structure change must update the matching test in the same PR. Routes and URL paths stay exactly as they are.

---

## 4. Visual direction: **Admit One**

Chosen by the team on 26 Nov 2026 from the Impeccable direction round (second hand, `seed:c1579a6601938bf1`). Lineage: cinema roll tickets and box-office stubs.

### 4.1 Direction contract
These six blocks are the contract the finish review audits. Do not reinterpret them per page.

- **THESIS.** The ticket is the unit of the platform. Whatever a person *does* with a film (watchlists it, watches it, rates it, is invited to it, votes for it) is recorded on a **stub**: a perforated ticket in roll-ticket colours, separated from the film by a perforation line. The design refuses the category default of a full-bleed billboard plus endless identical rows on charcoal.
- **OWN-WORLD.** Box-office ink grounds and a box-office ink top bar; posters carry the colour. Four roll-ticket colours do real jobs: **Butter** (primary action, watchlist), **Sea** (watched, accepted, going, success), **Rose** (movie nights, invitations, votes, live), **Sky** (links, info). Stubs are card stock (off-white in dark, roll-colour tints in light) with a dashed perforation, two half-circle notches and serial numerals. Type is one superfamily: **Archivo** for UI and **Archivo Narrow** for numerals and display titles. Recognisable with all content removed: ink, a strip of coloured stubs with perforations, condensed serial numbers.
- **STORY.** A visitor sees what's popular and what's coming, sees their own tickets (the next movie night, pending invitations, what they last watched), and acts in one click: Add to watchlist, Rate, Accept, Vote. Guests see the same browse surface and an empty ticket rail that invites them to sign in.
- **FIRST VIEWPORT (Home, member, 1440×900).** Ink top bar (wordmark, six nav items, search, avatar). Under it, the dominant region: a **full-width billboard** (about 600px tall) for **one** featured film, the #1 popular title, set over its backdrop with an ink scrim from the left and a fade into the ground at the bottom. Title in Archivo Narrow at 5.5rem, a facts line (Butter "Most popular this week" pill, year, runtime, genres, TMDB), a 2–3 line synopsis, and the screen's primary action: Butter **Add to watchlist**, plus See details and Watch trailer. Below the fold line, a 8/12 + 4/12 split: poster rows on the left ("Popular this week", "Picked for you" with reason lines) and the **"Your tickets"** rail of stubs on the right (pending invitations, the next movie night, the last watched film).
- **FORM.** Admit One, my top-ranked grounded direction (pick card, position 1 of my list); `seed:c1579a6601938bf1`.
- **FINISH.** Unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

> When the repo becomes writable, record this contract as the surface brief with `impeccable surface-brief write web-movie-platform/frontend/src/App.jsx <file>`. It must not be copied into any source file, comment or bundle.

### 4.2 The signature move: the Stub
The Stub is **the only place the ticket world appears in components.** Everything else (poster cards, lists, forms, tables, admin) is a clean, standard product UI in the same palette and type.

Anatomy (horizontal stub, the default):
```
 ╭───────────────────────────────────────┬────────────╮
 │ Horror night                          ┊   NOV      │
 │ Fri 28 Nov, 20:00 · Rana's place      ┊   28       │   ← date or state block, condensed numerals
 │ [Voting open]  [Vote] [Open]          ┊ No. 000128 │   ← serial = real entity id, zero-padded
 ╰───────────────────────────────────────┴────────────╯
   main part (what)            perforation ┊  stub (when / state)
   half-circle notches sit at the top and bottom ends of the perforation
```

| Where | Stub colour | Stub block shows | Actions on the stub |
|---|---|---|---|
| Home "Your tickets" rail | per type (below) | date / watched date | the one decision it needs |
| Title page "Your ticket" panel (8.3) | Butter if on watchlist, Sea if watched, stock otherwise | watched date or "Not watched" | Watchlist, Watched, your stars, lists it's on |
| Movie night (EventCard 6.26) | Rose | day number + month | Accept / Decline / Vote / Open |
| Invitation preview (8.16) | Rose | date | Accept / Decline |
| Your vote on the VoteBoard (6.27) | Rose tint | "Your vote" + candidate | Change vote |
| Watched history entries (8.4) | Sea | watched date | Remove, rate |
| Cancelled night | stock, struck through | "Cancelled" | none (read-only) |

Rules:
- **Serials are real.** The serial is the entity's real id, zero-padded to 6 (`No. 000128` for movie night 128). Never random numbers.
- **One tear moment.** When a stub changes state (mark watched, accept an invitation, cast a vote), the stub block separates 3px along the perforation and settles back in 200ms. This is the platform's one authored motion; under `prefers-reduced-motion` the state just changes.
- **No ornament drift.** Perforations, notches and serials appear **only** on stubs. Never on poster cards, list covers, dialogs, tables, buttons or section dividers. A reviewer rejects a perforation anywhere else.
- **Accessible as a normal card.** A stub is an `<article>` with a heading; the stub block is presentational text plus a visually hidden full date; serials are `aria-hidden` (they are decoration of real data, not information).
- Vertical stubs (stub block on top) are used under md and in narrow rails.

### 4.3 What the world does *not* get to do
- It does not change the layout or navigation. The shell, grids, tabs, forms and tables are standard (operate mode).
- No paper textures, grain, torn-paper edges, ticket-shaped buttons, "ADMIT ONE" banners, or cinema clip-art.
- No neon, glow, coloured halos, gradient text or glass.
- Roll colours never colour large page grounds. They fill buttons, stubs, pills, selection and focus, and that's all.

---

## 5. Design system

### 5.1 Colour tokens
All colours are CSS variables in `tokens.css`. **No raw hex values in components.**

| Token | Dark | Light | Job |
|---|---|---|---|
| `--mp-ground` | `#15161C` | `#F4F5F7` | Page background |
| `--mp-surface` | `#1D1F26` | `#FFFFFF` | Panels, popovers, inputs |
| `--mp-raised` | `#262932` | `#ECEEF2` | Hover rows, selected tab background, skeleton base |
| `--mp-rule` | `#353946` | `#D9DCE3` | Borders, dividers (1px) |
| `--mp-shell` | `#101116` | `#15161C` | Top bar and mobile tab bar (ink in both themes) |
| `--mp-on-shell` | `#F1F0EC` | `#F1F0EC` | Text on the shell |
| `--mp-text` | `#F1F0EC` | `#15161C` | Primary text |
| `--mp-text-2` | `#B4B6BF` | `#4A4D57` | Secondary text |
| `--mp-text-3` | `#8A8D98` | `#6A6D78` | Tertiary: meta, timestamps (≥4.5:1 on ground) |
| `--mp-butter` | `#F2C14E` | `#F2C14E` | Primary action fill, watchlist state, focus ring |
| `--mp-on-butter` | `#15161C` | `#15161C` | Text on Butter |
| `--mp-sea` | `#5BB8A6` | `#1F7A6B` | Watched, accepted, going, success (text and icon use) |
| `--mp-rose` | `#E8738A` | `#B83A57` | Movie nights, invitations, votes, live indicators |
| `--mp-sky` | `#7DB4EC` | `#2463A6` | Links, info |
| `--mp-danger` | `#F06A6F` | `#C62F36` | Destructive actions, errors |
| `--mp-warning` | `#F39A52` | `#A9550F` | Warnings, rate-limit countdowns |
| `--mp-stock` | `#F2EDE4` | `#FFFFFF` | Stub card stock (neutral stub) |
| `--mp-stock-butter` | `#F7DE9C` | `#FCEFC7` | Butter stub |
| `--mp-stock-sea` | `#BFE5DC` | `#DDF1EC` | Sea stub |
| `--mp-stock-rose` | `#F5C3CD` | `#FADDE3` | Rose stub |
| `--mp-on-stock` | `#15161C` | `#15161C` | All text on stubs (both themes) |
| `--mp-scrim` | `rgba(16,17,22,.78)` | `rgba(16,17,22,.72)` | Over backdrops (text on images is always light) |

Rules:
- **Butter is the only primary-action colour.** One Butter button per view region. In light mode a Butter button gets a 1px `rgba(21,22,28,.18)` border so its edge holds on the pale ground.
- **Avatars** (monograms) cycle Butter, Sea, Rose, Sky and Warning fills by `userId % 5`, with `--mp-on-stock` initials.
- **Bootstrap mapping:** `--bs-primary` → Butter, `--bs-success` → Sea, `--bs-danger` → Danger, `--bs-warning` → Warning, `--bs-info` → Sky, `--bs-body-bg` → Ground, `--bs-body-color` → Text, `--bs-border-color` → Rule, `--bs-secondary-color` → Text-2, `--bs-link-color` → Sky.
- **No violet or purple** anywhere in the UI palette (a generated-UI tell, and the taste skill's ban).

### 5.2 Typography
**One superfamily: Archivo** (variable, weight 400–800) for all UI, plus its condensed cut **Archivo Narrow** (variable, 500–700) for display titles, stub numerals and serials. Both are self-hosted (`impeccable font-fetch "Archivo"` and `"Archivo Narrow"`; two small WOFF2 files each). Tabular figures are on by default for all numbers (`font-variant-numeric: tabular-nums` on `body`).

| Role | Size / line-height | Weight | Face | Use |
|---|---|---|---|---|
| `display` | 3.5rem / 1.0 | 700 | Archivo Narrow | Title page film title only |
| `h1` | 2.125rem / 1.1 | 800 | Archivo | Page titles |
| `h2` | 1.5rem / 1.2 | 700 | Archivo | Section headings ("Popular this week") |
| `h3` | 1.125rem / 1.3 | 700 | Archivo | Card and stub headings |
| `body-lg` | 1.125rem / 1.55 | 400 | Archivo | Synopsis, review text |
| `body` | 1rem / 1.5 | 400 | Archivo | Default |
| `small` | 0.875rem / 1.45 | 400–500 | Archivo | Meta lines, help text |
| `micro` | 0.75rem / 1.35 | 600 | Archivo | Pills, counters, timestamps |
| `numeral` | 2rem / 1.0 | 700 | Archivo Narrow | Stub date blocks, KPI figures |
| `serial` | 0.75rem / 1.0 | 600, letter-spacing .04em | Archivo Narrow | Stub serials only |

- Fixed rem scale (ratio about 1.2), no fluid `clamp()` type in the app.
- Sentence case everywhere. **No all-caps labels or tracked uppercase eyebrows.** The only uppercase is the stub month abbreviation ("NOV"), which is how tickets print dates.
- Prose measure max 70ch (synopsis, reviews, bios).
- Headings use `text-wrap: balance`; long titles break with `overflow-wrap: anywhere` on cards.

### 5.3 Spacing, layout, radius, elevation
- **Spacing scale (4px base):** `--mp-1: 4px`, `-2: 8px`, `-3: 12px`, `-4: 16px`, `-5: 24px`, `-6: 32px`, `-7: 48px`, `-8: 64px`. Space above a section heading is at least double the space below it (48 above, 16 below).
- **Container:** max-width 1360px; side gutters 16px (xs), 24px (md), 40px (xl).
- **Grids:** poster grids use CSS grid `repeat(auto-fill, minmax(var(--poster-w), 1fr))` with a 16px gap (24px vertical); `--poster-w` is 148px on desktop and 112px on mobile.
- **Radius:** `--mp-r-sm: 4px` (posters, thumbnails), `--mp-r-md: 8px` (buttons, inputs, stubs), `--mp-r-lg: 12px` (panels, dialogs, sheets), `--mp-r-pill: 999px` (pills, avatars, chips).
- **Elevation:** surfaces are flat, separated by `--mp-rule` borders or the ground/surface step. Shadows only on floating layers: `--mp-shadow-pop: 0 12px 32px rgba(0,0,0,.35), 0 2px 6px rgba(0,0,0,.2)` (dark) and `0 12px 32px rgba(21,22,28,.14), 0 2px 6px rgba(21,22,28,.08)` (light). No zero-offset glows and no hard offset shadows.
- **Nesting:** two boxes deep at most. Never a card inside a card.

### 5.4 Motion
- Durations: `--mp-fast: 120ms` (hover, press), `--mp-base: 200ms` (open, close, tab change), `--mp-slow: 320ms` (sheet or dialog entrance). Easing: `cubic-bezier(.2,.8,.2,1)` (ease-out).
- Hover: poster lifts 2px and its image scales 1.03 inside the frame; buttons darken one step and press to `scale(.98)`. No tilt, no parallax, no scroll-triggered fades, no staggered entrances.
- The single authored moment is the **stub tear** (4.2).
- Auth-page poster wall drifts at 20px/s and stops under reduced motion.
- `prefers-reduced-motion: reduce` → durations 0, no transforms, no wall drift.

### 5.5 Browser surfaces (themed, never default)
- `::selection` Butter at 35% with Text colour; caret Butter.
- Focus ring: `outline: 2px solid var(--mp-butter); outline-offset: 2px` on `:focus-visible`, and the same on Bootstrap controls (override `--bs-focus-ring-*` and `.form-control:focus` box-shadow to `none` plus the outline).
- Scrollbars: thin, thumb `--mp-rule`, track transparent (`scrollbar-color`).
- Links: Sky, underline offset 3px, underline on hover only inside running text; nav links never underline.
- Native `<select>` and date inputs get explicit background and text colours for Windows dark mode.

### 5.6 Imagery
- Posters: 2:3 frame, `--mp-r-sm`, `object-fit: cover`, 1px inset rule so dark posters hold their edge on the ink ground.
- **Missing poster:** a typographic stand-in: title set in `h3` condensed on `--mp-raised`, with the year below. Never the words "No poster available" in a grey box.
- Backdrops (title page and the Home billboard only): `w780` from the API, 21:9 band, `--mp-scrim` gradient from the bottom so the title block is always legible. **In dark mode** the band fades into `--mp-ground`; **in light mode** it ends on a clean edge (`--mp-band-fade: transparent`), because a dark image fading into a pale ground reads as a grey smear. On the light title page the title block sits below the band in dark text, with the poster overlapping the band edge.
- People without photos (cast): monogram on `--mp-raised`.

### 5.7 Bootstrap integration strategy

Bootstrap 5.3 exposes its design decisions as CSS custom properties (`--bs-*`) and supports colour modes through `data-bs-theme`. We theme Bootstrap through those variables and a thin layer of our own classes. **No Sass build is added.**

1. **Delete the Vite starter styles.** `src/index.css` and `src/App.css` are the Vite template (`#root { width: 1126px; text-align: center }`, 56px `h1`, purple `--accent`). They cause much of the current look and must be removed entirely.
2. **New style files** in `src/styles/` (imported once from `main.jsx`, after `bootstrap.min.css`). The sample pages' `design-samples/assets/mp.css` is a working reference for all of these:
   - `tokens.css`: our tokens as CSS variables for light (`:root, [data-bs-theme=light]`) and dark (`[data-bs-theme=dark]`).
   - `bootstrap-bridge.css`: maps our tokens onto Bootstrap's variables (`--bs-body-bg`, `--bs-body-color`, `--bs-primary-rgb`, `--bs-border-radius*`, `--bs-focus-ring-*`, `--bs-link-*`) and overrides component variables (`.btn { --bs-btn-* }`, `.form-control`, `.form-select`, `.card`, `.nav-tabs`, `.pagination`, `.dropdown-menu`, `.modal`, `.offcanvas`, `.toast`, `.badge`, `.table`).
   - `base.css`: element defaults, browser surfaces (selection, caret, scrollbars, focus ring, underline offset, tabular numerals), font-face declarations.
   - `components/*.css`: one file per shared component in section 6, using BEM-ish class names prefixed `mp-` (for example `mp-poster`, `mp-shell`).
3. **Theme switching.** A five-line inline script in `index.html` sets `data-bs-theme` on `<html>` from `matchMedia('(prefers-color-scheme: dark)')` before first paint and listens for changes, so there is no light flash. Set `color-scheme` to match, and keep `<meta name="theme-color">` equal to the page background for each scheme.
4. **Allowed Bootstrap usage:** grid (`row`/`col-*`), spacing and flex utilities, `visually-hidden`, and the JS behaviours (dropdown, modal, offcanvas, toast, collapse) restyled through variables. **Banned:** colour utilities that bypass tokens (`text-bg-secondary`, `btn-success`, `alert-info`, `text-danger` and similar) once the matching `mp-` component exists.
5. **Fonts are self-hosted** under `public/fonts/` (fetch with `impeccable font-fetch <Family>`) with `font-display: swap` and a `<link rel="preload">` for the UI face. Nothing is fetched from Google at runtime.
6. **Icons:** one set only, **Lucide via `react-icons/lu`**, 1.5px stroke look at 20px (16px in dense rows). No emoji, no Unicode stars or arrows as icons. Stars for ratings are an authored SVG component.

---

## 6. Component inventory (structure; visual treatment comes from section 5)

Every interactive component ships with **default, hover, focus-visible, active, disabled, loading and error** states, plus an empty state where it shows data. Components live in `src/components/ui/` (primitives) and `src/components/movie/`, `social/` and `nights/` (domain).

| # | Component | Replaces / used by | Notes |
|---|---|---|---|
| 6.1 | **AppShell**: top bar, nav, search, account menu, mobile tab bar, footer | new; wraps every route via a layout route | Section 7 |
| 6.2 | **PosterCard** (`sm` 112px, `md` 160px, `lg` 220px wide) | `MovieCard` | Poster first, title and year below; hover reveals quick actions (Watchlist, Rate). No overview text on cards. No "View Details" button: the whole card is the link. |
| 6.3 | **PosterRow**: horizontal scroll row with heading, "See all" link, prev/next buttons | Home, title page | Scroll-snap, keyboard reachable, arrow buttons hidden on touch. |
| 6.4 | **PosterGrid**: responsive grid, 2/3/4/6/7 columns at xs/sm/md/lg/xl | Discover, My Movies, lists | Infinite "Load more" button, not a page-number bar, for browse; page numbers only for admin tables. |
| 6.5 | **TitleHero**: backdrop band, poster, title block, meta line, primary actions | `MovieDetailsPage` | Backdrop dims behind a scrim; poster overlaps the band's bottom edge on lg+. |
| 6.6 | **ActionBar** (title actions): Watchlist toggle, Watched toggle, Rate (stars), Add to list, Trailer | `MovieStatusActions`, `AddToList`, review entry | One compact bar, not separate cards. Optimistic toggles with rollback and toast on failure. |
| 6.7 | **StarRating** (input and display; sizes sm/md/lg) | `MovieReviewForm` stars, review lists | Radio-group semantics (already correct in code); authored SVG stars; half-step display for averages. |
| 6.8 | **ReviewItem** | `ReviewCard`, profile reviews | Monogram, name link, stars, date, text with "Read more" clamp at 6 lines, sentiment chip, spoiler-safe. |
| 6.9 | **SentimentChip** | `ReviewSentiment` | Positive / Neutral / Negative / Pending / Unavailable, with an info tooltip explaining it is automated text analysis, separate from stars. |
| 6.10 | **ListCover** (spine row / cover card / page header: same visual language at three densities) | My Lists, Public Lists, profile, list page | Typographic cover with name, count, author and privacy; poster collage only on the list page. |
| 6.11 | **PersonChip / Avatar** (monogram) | feed, followers, reviews, nights | Initials, colour hashed from user id; sizes 24/32/48/96. |
| 6.12 | **FollowButton** | public profile, relationship lists | Follow / Following (hover: Unfollow); optimistic. |
| 6.13 | **SegmentedTabs** | Watchlist/Watched, Events/Invitations, Discover tabs | Real `role="tablist"`; state mirrored in the URL query (`?tab=`). |
| 6.14 | **InlineNotice** (info / success / warning / danger / completion) | replaces every `alert alert-*` | Icon, one-line message, optional action. Uses `role="status"` or `role="alert"` correctly. |
| 6.15 | **Toast** | save/remove confirmations | Bottom-centre on mobile, bottom-right on desktop; `aria-live="polite"`; 4s; includes Undo where the action is reversible (remove from list, unfollow, mark unwatched). |
| 6.16 | **ConfirmDialog** (native `<dialog>`) | `window.confirm` (review delete, finalize vote), inline delete confirmations | Only for destructive or irreversible actions: delete list, delete review, disable user, cancel night, finalize winner. |
| 6.17 | **Sheet / Popover** | Add to list picker, filters on mobile, account menu | Popover on desktop, bottom sheet under md. |
| 6.18 | **EmptyState** | every collection | Illustration-free: a heading that says what goes here, one sentence on how to fill it, one action. |
| 6.19 | **Skeletons** (poster, row, title hero, review, table row) | every "Loading…" paragraph | Shapes match the final layout to avoid layout shift. Spinners only inside buttons. |
| 6.20 | **ErrorState** | load failures | Says what failed and offers Retry; handles `Retry-After` (503) with a countdown on the button. |
| 6.21 | **SearchField** (global, with suggestions) | Discover search form | Lives in the top bar; Enter goes to `/movies?q=`; guests get the sign-in gate. |
| 6.22 | **FilterBar** | `MovieFilters` | Genre, Year, Min TMDB score, Sort; applied filters as removable chips; collapses into a sheet under md. |
| 6.23 | **DataTable** | admin pages | Sticky header, sortable columns where the API sorts, row actions in an overflow menu, numeric columns right-aligned with tabular numerals. |
| 6.24 | **Form primitives**: TextField, TextArea with live counter, Select, Checkbox, Switch, DateTimeField, FieldError | all forms | Label above, help below, error replaces help; the counter turns to warning at 90% of the limit. |
| 6.25 | **SignInGate** (dialog) | guest clicks | Section 7.1 |
| 6.26 | **Stub** (horizontal / vertical; neutral, Butter, Sea, Rose; struck for cancelled) and **EventCard** (a Rose stub for a movie night) | Home ticket rail, title page "Your ticket", My Movies (Watched), My Movie Nights, invitations | The signature component; anatomy and rules in 4.2. EventCard shows the date block, title, organizer, status pill and RSVP actions. |
| 6.27 | **VoteBoard** | `MovieNightShortlist` | Candidates as poster rows with vote bars; leader marked; the viewer's own vote shown as a Rose-tint stub; propose search inline. |
| 6.28 | **ChatPanel** | `MovieNightMessages` | Message list, composer, spoiler toggle, connection status pill. |
| 6.29 | **Player** frame | `WatchRoomPage` | Native `<video controls>` in a frame, with a timestamp-marks strip under it. |
| 6.31 | **HomeBillboard** | Home only | One featured film over its backdrop (members) or a blurred-poster band (guests); spec in 8.1. Never reused as a generic page header. |
| 6.30 | **MapPanel** | `CinemaMap` | Leaflet map themed for light and dark (tile filter in dark), list and map linked by hover and selection. |

---

## 7. App shell, navigation and global workflows

### 7.1 Sign-in gate (guest workflow)
- Trigger: a guest clicks a poster, submits search, or presses any personal action.
- Shows a centred `<dialog>` (a bottom sheet on mobile) with a one-line reason specific to the action ("Sign in to see the full page for *Sinners*", "Sign in to add films to your watchlist"), **Sign in**, **Create account**, and the social buttons.
- After sign-in or registration, return to the page and, where safe, finish the intended action. Navigation targets reopen; a watchlist intent is applied once and confirmed with a toast. Use the existing `location.state.from` mechanism in `Login.jsx`.
- Escape closes the gate and focus returns to the trigger.

### 7.2 Shell layout

```
Desktop (lg+)
┌───────────────────────────────────────────────────────────────────────────┐
│ [Wordmark]  Home  Discover  My Movies  Lists  Movie Nights•2  Following   │
│                                   [ Search titles…            ] [RG ▾]    │
├───────────────────────────────────────────────────────────────────────────┤
│                              page content                                 │
├───────────────────────────────────────────────────────────────────────────┤
│ footer: TMDB attribution · Open-Meteo credit · About the project          │
└───────────────────────────────────────────────────────────────────────────┘

Mobile (< md)
┌────────────────────────────┐
│ [Wordmark]        [⌕] [RG] │   ← search icon expands a full-width field
├────────────────────────────┤
│        content             │
├────────────────────────────┤
│ Home Discover Mine Nights You│ ← bottom tab bar, 5 items, 56px + safe area
└────────────────────────────┘
```

- Top bar: sticky, 64px, solid surface (no blur). The current route is marked in the nav.
- **Guest top bar:** Home, Discover, then **Sign in** (secondary) and **Create account** (primary) instead of the avatar.
- **Account menu** (avatar dropdown): My profile, Recommendations, Nearby cinemas, Password & security, Admin (only if `user.can_access_admin`), Sign out.
- Nav labels are fixed. The same label is used for the page title, the nav item and any link to it: "My Movies", "Lists", "Movie Nights", "Following" (feed), "Discover".
- **Admin area** uses the same shell with an admin sub-nav (Dashboard, Users, Movies, Reviews) as tabs under the page title. No separate admin theme.
- Skip link ("Skip to content") is the first focusable element. Visible focus is never hidden under the sticky bar (`scroll-padding-top: 80px`).
- Footer: TMDB attribution is required by TMDB's terms ("This product uses the TMDB API but is not endorsed or certified by TMDB") with their logo per their guidelines, plus the Open-Meteo credit for weather.

### 7.3 Route map (paths unchanged)

| Path | Page | Access | Spec |
|---|---|---|---|
| `/` | Home (guest / member variants) | public | 8.1 |
| `/movies` | Discover (Search, Popular, Upcoming, Browse by filters) | **public** (moves out of `ProtectedRoute`); search gated | 8.2 |
| `/movies/:tmdbId`, `/movies/local/:movieId` | Title page | member | 8.3 |
| `/my-movies` | My Movies (Watchlist, Watched) | member | 8.4 |
| `/my-lists` | Lists: yours | member | 8.5 |
| `/lists/public` | Lists: community | member | 8.5 |
| `/lists/:listId` | List page | member | 8.6 |
| `/feed` | Following (activity) | member | 8.7 |
| `/recommendations` | For You | member | 8.8 |
| `/cinemas/nearby` | Nearby cinemas | member | 8.9 |
| `/users/:userId` | Public profile | public | 8.10 |
| `/users/:userId/followers` / `following` | People list | public | 8.11 |
| `/profile` | Your profile and settings | member | 8.12 |
| `/account/password` | Password & security | member | 8.13 |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Auth | public | 8.14 |
| `/movie-nights` | Movie Nights (Upcoming, Invitations, Past) | member | 8.15 |
| `/movie-nights/:nightId` | Night page | member/invitee | 8.16 |
| `/movie-nights/:nightId/watch-room` | Watch room | participant | 8.17 |
| `/admin/*` | Admin | admin | 8.18 |
| `*` | Not found | public | 8.19 |

### 7.4 Global behaviours
- **URL holds state:** search query, Discover tab, filters, My Movies tab and page/"load more" depth go in query params, so Back, refresh and sharing work. This replaces the `sessionStorage` state in `MovieDiscovery.jsx`.
- **Scroll restoration:** returning from a title page to a grid restores the scroll position.
- **Optimistic actions:** watchlist, watched, follow, vote and RSVP update instantly and roll back with an error toast if the request fails.
- **Rate limits:** a `429`/`503` with `Retry-After` shows a countdown on the retry button. Never a dead "try later".
- **Document titles:** `"<Page> · BingeIt."`; title pages use `"<Title> (<Year>) · BingeIt."`.

---

## 8. Page specifications

> Each spec: purpose → layout → content and data → states → interactions → acceptance criteria. The visual treatment of every element comes from sections 4–6. ASCII sketches show structure, not proportions.

### 8.1 Home `/`

**Purpose:** the front door. Members: "what's new, what's for me, what are my people doing". Guests: "this is a real movie app; sign in to use it".

```
Member, desktop (see design-samples/home.html)
┌────────────────────────────────────────────────────────────────────┐
│ SHELL (ink bar)                                                    │
├────────────────────────────────────────────────────────────────────┤
│░░░░░░░░░░░░░░░░░░░░░ BILLBOARD: backdrop of the #1 popular film ░░░│
│ Sinners                                                    ░░░░░░░░│ ← dominant region,
│ [Most popular this week] 2025 · 137 min · Horror · TMDB 7.5 ░░░░░░│   one film only
│ Two-to-three-line synopsis…                                 ░░░░░░│
│ [+ Add to watchlist]  [See details]  ▶ Watch trailer        ░░░░░░│
├──────────────────────────────────────────────┬─────────────────────┤
│ [completion banner, only if backend says so] │ Your tickets        │
│ Popular this week (#2–#6)          See all   │ ╭ invitation ┊ 5 ╮  │ ← the signature
│ ┌──┐┌──┐┌──┐┌──┐┌──┐                         │ ╭ Horror nite┊27 ╮  │
│ Picked for you (reason line under each)      │ ╭ last watched┊22╮  │
│ ┌──┐┌──┐┌──┐┌──┐┌──┐┌──┐                     │ From people you     │
│ Top rated on the platform                    │ follow (4 items)    │
└──────────────────────────────────────────────┴─────────────────────┘
```

**The billboard (component 6.31)**
- **One film, no carousel.** No auto-rotation, no dots, no autoplaying trailer: they hurt focus, performance and reduced-motion users (taste-skill and web-guideline rules). The featured film changes when the popular feed changes.
- **Which film:** the first item of `/movies/popular` that is not already on the user's watchlist and, for members, whose details call returns a `backdrop_url`. The popular row below starts from the next title, so the billboard film never appears twice.
- **Members:** one extra request, `GET /movies/{tmdbId}` for that title, gives `backdrop_url` (w780), runtime and genres. It runs in parallel with the other Home requests; until it returns, the billboard shows a skeleton of the same height (no layout shift).
- **Guests, or if the details call fails (401/403/404/429/502/503):** a poster-led billboard. The `w342` poster sits at the right edge at its native size, and the band behind it is that poster scaled to cover, blurred 28px and dimmed under the scrim. This is the one sanctioned blur in the system, because a `w342` image stretched to 1440px would otherwise look pixelated. Copy comes from the feed item (title, year, overview, TMDB score).
- **Legibility:** the text block sits on the left over the darkest part of the scrim (`rgba(16,17,22,.94)` → transparent at 68% width) and is always light text in both themes; the bottom fades into `--mp-ground`. Check 4.5:1 for the synopsis over the lightest real backdrop the demo shows.
- **Actions:** Butter **Add to watchlist** (toggles to "On watchlist" with a check, optimistic), **See details** (guests get the sign-in gate), **Watch trailer** (members only: it needs the details call; opens the trailer dialog from 8.3; hidden when `trailer` is null).
- **Sizes:** about 600px tall (capped at 68vh) on desktop, 480px on mobile with the scrim running bottom-to-top and the synopsis clamped to 3 lines. `fetchpriority="high"` on the backdrop; it is the page's LCP image.
- **Your tickets rail** (right 4/12, sticky on lg, starting just under the billboard): at most 4 stubs in this order: pending invitations, the next upcoming night, the latest watched film. With no tickets: one neutral stub, "No tickets yet. Plan a movie night or mark a film as watched." Under lg the rail moves above the rows as a horizontal scroll strip of vertical stubs.

- **Data:** `/movies/popular` (billboard + row), `/movies/{tmdbId}` for the billboard film (members), `/movies/upcoming`, `/recommendations` (members, profile-complete), `/feed?page=1` (first 6), `/movie-nights?page=1` plus the invitations inbox (next upcoming event or pending invite). Fire all requests in parallel; each section has its own skeleton and error state, so one failing source never blanks the page.
- **Guest variant:** the poster-led billboard, then the same rows from public feeds; "Picked for you" and the feed are dropped, and the ticket rail holds one neutral stub, "Your tickets live here: movie nights, invitations and everything you watch", with Sign in / Create account on it. No marketing hero, no feature grid.
- **Removed:** the developer link hub, `ApiHealthCheck`, `TmdbIntegrationTest` and the login/logout block. Move the diagnostics to a dev-only route (`/dev/diagnostics`, rendered only when `import.meta.env.DEV`).
- **States:** a skeleton per section; a section with no data hides itself, except "For you", which shows its empty state ("Rate a few films and pick favourite genres to get picks", linking to the profile).
- **Acceptance:** first viewport at 1440×900 shows the whole billboard with its three actions and the top of the poster rows and ticket rail; at 390×844 the billboard title and Add to watchlist sit above the fold; the billboard film is not repeated in the row below; no carousel or autoplay; no request waterfall (check the network panel); guests can reach Discover and a sign-in gate from any poster.

### 8.2 Discover `/movies`

**Purpose:** search by title and browse the catalog.

```
┌────────────────────────────────────────────────────────────────────┐
│ Discover                                                           │
│ [ Search titles…                          ] (also in top bar)      │
│ Tabs: Popular | Upcoming | Browse by filters | (Search results)    │
│ FilterBar (Browse tab only): Genre ▾  Year ▾  TMDB score ≥ ▾  Sort ▾│
│ Applied: [Horror ×] [2020+ ×] [Clear all]          1,204 titles    │
│ ┌──┐┌──┐┌──┐┌──┐┌──┐┌──┐┌──┐                                         │
│ │  ││  ││  ││  ││  ││  ││  │   PosterGrid                            │
│ └──┘└──┘└──┘└──┘└──┘└──┘└──┘                                         │
│                     [ Load more ]                                  │
└────────────────────────────────────────────────────────────────────┘
```

- One page, one grid. Replace today's two nested toggle groups ("Title search / Popular / Upcoming" and then "Search by title / Browse by filters") with **one tab row**. Submitting a query switches to a **Search results** tab that appears only while a query exists (`?q=`).
- Filters apply on change (debounced 300ms), not through an "Apply" button; "Clear all" resets. Year and score use selects with sensible options (decades plus "Any year"; 5+, 6+, 7+, 8+), and keep validation for the API's 1874–current+5 year range.
- Search results show the result count and the query. Empty result: "No titles match "xyz". Check the spelling or try the original title."
- **Guests:** Popular, Upcoming and Browse work. Submitting search opens the sign-in gate with the query preserved.
- **Acceptance:** tab, filters, query and loaded depth survive refresh and Back; keyboard users can operate every filter; no layout shift when results replace skeletons.

### 8.3 Title page `/movies/:tmdbId` and `/movies/local/:movieId`

**Purpose:** everything about one film, and the place where a user logs it.

```
┌────────────────────────────────────────────────────────────────────┐
│ ░░░░░░░░░░░░░░░░ BACKDROP (21:9 band, scrim) ░░░░░░░░░░░░░░░░░░░░░░ │
│ ┌────────┐                                                         │
│ │ POSTER │ Title (Year)                                            │
│ │        │ Director · 169 min · Sci-Fi, Adventure                  │
│ └────────┘ TMDB 8.4   ★★★★½ 4.3 platform (31)                      │
│            [+ Watchlist] [✓ Watched] [Rate ☆☆☆☆☆] [Add to list ▾] [▶ Trailer] │
├────────────────────────────────────────────────────────────────────┤
│ Main column (8/12)                  │ Side column (4/12)            │
│ Synopsis                            │ YOUR TICKET (stub): status,   │
│ Cast (PosterRow of people, 8)       │ your stars, the lists it's on │
│ Reviews: platform average, sort,    │ Release: date + Add to        │
│   your review (write/edit) first,   │   calendar (upcoming only)    │
│   then ReviewItems, Load more       │ Details: original data table  │
└────────────────────────────────────────────────────────────────────┘
```

- Merge today's separate cards ("Your movie status", "Add to list", "Your rating and review", "Trailer" section) into the **ActionBar** under the title plus the **Your ticket** stub in the side column (Butter when on the watchlist, Sea once watched with the watched date in the stub block, neutral otherwise; it tears once when marked watched). See `design-samples/title.html`.
- **Trailer** opens in a `<dialog>` with a privacy-enhanced YouTube embed (`youtube-nocookie.com`), not a new tab; the link-out stays as a fallback.
- **Review entry:** the "Rate" stars in the ActionBar set the rating instantly (a rating alone is a valid review). The "Write a review" link expands the full form inline at the top of the Reviews section. Edit and Delete live on the user's own review (Delete uses ConfirmDialog).
- Keep the existing protections: optimistic UI, the `Retry-After` handling, `catalog_deactivated` ("This title is no longer in the catalog": actions disabled, reviews read-only), the resolve-on-first-review flow.
- **"Back to Movie Discovery" button removed:** browser Back plus the shell nav do the job.
- **Errors:** 404 is a full-page "We can't find that film" with search; 403 incomplete shows the completion banner; 502/503 show ErrorState with retry.
- **Acceptance:** on 1440×900 the title, meta and all five actions are visible without scrolling; on mobile the ActionBar becomes a horizontal scroll row under the title; rating and watchlist round-trip with toast confirmation.

### 8.4 My Movies `/my-movies`
- **Tabs:** Watchlist (count) | Watched (count), as `?tab=`.
- **Watchlist tab:** PosterGrid with per-card quick actions on hover/focus (remove from watchlist, mark watched).
- **Watched tab:** a two-column list of **Sea stubs** (poster thumbnail and title in the main part, watched date in the stub block, your stars, Rate/Remove), newest first. This is the "diary" view the Letterboxd reference sets. See `design-samples/my-movies.html`.
- Sort control (client-side, current page): date added, title, year.
- Removing shows a toast with **Undo**; the grid closes the gap with a short layout transition.
- Empty states: Watchlist: "Your watchlist is empty. Save films from Discover or any title page." [Discover]. Watched: "Nothing logged yet. Mark a film as watched to start your history."
- **Acceptance:** counts match `meta.total`; Undo restores the entry; the last item removed on a page steps back a page (existing behaviour kept).

### 8.5 Lists `/my-lists` and `/lists/public`
- One **Lists** page with tabs **Yours** (`/my-lists`) and **Community** (`/lists/public`); the two routes stay and the tabs are links.
- Yours: a "New list" primary button opens a **Sheet** form (name, description with counter, Public switch with an explanation of who can see it). Edit opens the same sheet. Delete uses ConfirmDialog ("Delete *Weekend*? The 12 films stay in the catalog.").
- ListCover cards: name, description (2-line clamp), count, privacy pill, updated date, owner (Community).
- Remove the "Refresh lists" button; data refreshes after each mutation.
- **Acceptance:** create → appears first with a toast; private/public toggle reflected immediately.

### 8.6 List page `/lists/:listId`
- Header: list name (display size), description, author (PersonChip linking to profile), count, privacy, updated date; the owner sees Edit and Share (copy link).
- Collage of the first 4 posters in the header (data is on the page).
- PosterGrid; the owner gets a remove action per card (with toast and Undo). Inactive titles show "No longer available" over a muted poster.
- Not found or private: "This list is private or no longer exists." with a link to Lists.

### 8.7 Following `/feed`
- A single-column activity stream (max 680px wide) with a right rail on lg showing "People you follow" (from `/users/{me}/following`).
- Each item: Avatar, **"Maya rated *Past Lives* ★★★★★"**, "reviewed", "published the list *Slow-burn horror*", relative time with absolute time on hover (`Intl.RelativeTimeFormat`).
- Replace the coloured-border cards by type with a small type icon (rating star, review, list) at the start of the row. No border colour coding.
- Empty: "Follow people to see what they watch." [Find people] links to Community lists, which list authors.
- "Load more" at the bottom.

### 8.8 For You `/recommendations`
- Header with the personalization state: "Picked for you" (personalized) or "Popular picks" (general) with one sentence on why ("Based on your ratings, watched history and favourite genres").
- **Context strip:** weather chip ("Rainy, 14°C in Beirut", with the Open-Meteo credit) and a location control (Use my location / City… / No location) as a compact popover, not a fieldset form.
- Grid of PosterCards, each with its **reasons** (the API's `recommendation.reasons[].message`) shown as one line under the card, with "+1 more" expanding the rest.
- Warnings (`sources_unavailable`, `WEATHER_UNAVAILABLE`) as InlineNotice.
- Empty: "Rate a few films or pick favourite genres so we can suggest more." [Edit profile].

### 8.9 Nearby cinemas `/cinemas/nearby`
- Split view on lg: list (5/12) and map (7/12); stacked on mobile with a List/Map segmented toggle.
- Location control as in 8.8. Radius stated ("within 10 km").
- Selecting a list item highlights its map marker and the reverse. "Directions" opens Google Maps in a new tab (already implemented).
- States: permission denied → InlineNotice with a city field; no results; 429 countdown.

### 8.10 Public profile `/users/:userId`
```
┌────────────────────────────────────────────────────────────────────┐
│ (96px monogram)  Name                          [Follow] / [Edit profile] (own) │
│                  Bio (if any)                                       │
│                  128 followers · 64 following · 31 reviews · 4 lists│
├────────────────────────────────────────────────────────────────────┤
│ Tabs: Reviews | Lists                                               │
└────────────────────────────────────────────────────────────────────┘
```
- Stats are links (followers/following pages) or tab switches (reviews/lists).
- Reviews tab: ReviewItems with a "View movie" link (the API gives no title; see 3.3).
- Lists tab: ListCovers; guests see "Sign in to open lists" on hover and the gate on click.
- Own profile shows **Edit profile** instead of Follow.

### 8.11 Followers / Following
- A people list: Avatar, name, short bio if returned, FollowButton. Paginated with "Load more". The title says whose list it is ("People following Maya").

### 8.12 Your profile and settings `/profile`
- Two-column settings layout on lg: a left sub-nav (**Profile**, **Privacy**, **Password & security** → `/account/password`) and the form on the right. A single column on mobile.
- **Profile:** name, email (the current-password field appears only when the email changes, as today), bio with counter (500), favourite genres as **toggle chips** (max 5, the counter "3 of 5" disables further chips at 5).
- **Privacy:** the master "Share my activity" switch, then category switches (disabled with explanation when the master is off), with the existing explanatory copy, tightened.
- Always-editable form (no read-only "Account details" card plus an Edit button). A sticky **Save changes** bar appears only when the form is dirty; warn on navigation with unsaved changes.
- `?edit=1` deep links still work (scroll and focus the first field).

### 8.13 Password & security `/account/password`
- Same settings layout. Change password (current, new, confirm, with a live rule checklist from `validateNewPassword`). Social-only accounts see the "set an app password" path (existing `PasswordPage` modes).

### 8.14 Auth pages
- **Layout:** split screen on lg. Left: the form (max 400px). Right: a wall of real popular posters from `/movies/popular` (public), slowly scrolling, paused under reduced motion. Single column on mobile, with no poster wall.
- **Login:** email, password (show/hide toggle), "Forgot password?" next to the password label, primary "Sign in", divider, Google and Facebook buttons with their official marks, "New here? Create an account".
- **Register:** name, email, password with the rule checklist, confirm; the same social options.
- **Forgot / Reset:** single field or two-field forms with a success state that says what happens next ("If an account exists for that email, a reset link is on its way.").
- Keep every existing error message mapping (401, 409, 419, 422, 429), restyled as InlineNotice.

### 8.15 Movie Nights `/movie-nights`
- Header: "Movie Nights" with the primary **Plan a movie night** button (opens a Sheet with the form; after create, navigate to the night as today).
- **Tabs:** Upcoming (default) | Invitations (pending count badge) | Past & cancelled. Today's "My Events / My Invitations" plus three sub-filter buttons become one tab row; invitation status filters become chips inside the Invitations tab.
- EventCard (a Rose stub, 6.26): the stub block holds the date (day number in `numeral`, month and weekday small, serial), and the main part holds the title, organizer (or "You're hosting"), time with zone, location or "Online", status pill (Draft, Scheduled, Finalized, Cancelled), the winner poster thumbnail when finalized, and RSVP buttons on invitations. Cancelled nights are neutral stubs, struck through and read-only.
- Draft events show "Only you can see this".

### 8.16 Night page `/movie-nights/:nightId`
```
┌────────────────────────────────────────────────────────────────────┐
│ ┌────┐ Title                                [Edit] [⋯ Cancel night]│
│ │ 28 │ Fri 28 Nov, 20:00 (Asia/Beirut) · Location / Meeting link   │
│ │NOV │ Hosted by Rana · 4 going · Status                          │
│ └────┘ [Add to calendar] [Open watch room]                         │
├────────────────────────────────────────────────────────────────────┤
│ Main (8/12): VOTE BOARD                │ Side (4/12): GUESTS        │
│ Propose a film [search catalog…]       │ Invite a follower ▾ [Invite]│
│ ┌──┐ Sinners      ███████░░ 5 votes [Voted]│ Going (4) avatars          │
│ ┌──┐ Weapons      ████░░░░░ 3 votes [Vote] │ Pending (2) · Declined (1) │
│ Host: [Finalize winner] (leader)       │ Copy invite link           │
│ After finalize: winner banner with poster and link to the title    │
└────────────────────────────────────────────────────────────────────┘
```
- The night's header is itself a large Rose stub (date block and serial on the right). See `design-samples/movie-night.html`.
- Promote voting and guests from hidden toggles ("Invitations" / "Shortlist and voting" buttons) to always-visible panels.
- Invitee who has not accepted (the 404 → invitation preview path): a centred **invitation card** with event details and Accept / Decline; after Accept the full page loads (existing flow).
- Remove the "Or invite exact user ID" numeric input from the main UI. If the team needs it for the demo, keep it behind a "More options" disclosure.
- Cancel uses ConfirmDialog; cancelled nights show a banner and become read-only.
- Calendar export keeps its snapshot explanation as help text under the button.

### 8.17 Watch room `/movie-nights/:nightId/watch-room`
- **Immersive layout:** the shell collapses to a slim top bar (back to the night, title, connection pill). The page uses the dark theme regardless of OS setting (a cinema convention), while keeping contrast rules.
- Player (8/12) + ChatPanel (4/12) side by side on lg; on mobile the player sits on top and chat fills the rest.
- Under the player: a **timestamp strip** the same width as the scrubber, with a mark for every message that has `video_timestamp_seconds`, at its exact position. Hover shows the sender; click seeks the video.
- Chat: messages grouped by sender, time shown, spoiler and "ahead of your playback" messages blurred with a "Reveal" button (existing logic). Composer: textarea (Enter sends, Shift+Enter newline), spoiler toggle, counter at 1000.
- Organizer-only "Choose clip" control sits in a popover in the top bar, not a card above the player.
- Connection status: Live (subtle dot), Connecting…, Offline with a "Reload messages" action.

### 8.18 Admin `/admin/dashboard|users|movies|reviews`
- Shared: page title, admin sub-nav tabs, then content. Dense, table-first; it uses the same tokens and does not get its own theme.
- **Dashboard:** 2 KPI figures (users, reviews) as plain large numerals with labels, with no icon tiles. Then two tables (most watched, highest rated) and two lists (popular genres with inline bars, recent activity). If a chart is used, follow the dataviz skill; bars are enough.
- **Users:** search, a DataTable (Account with name, email and joined date, Role, Status pill, Actions), Disable/Enable through ConfirmDialog with the consequence spelled out. Admins show "Protected".
- **Movies:** filters (search, source, status), DataTable with a poster thumbnail, Create/Edit in a Sheet (existing `AdminMovieForm` fields), Deactivate/Delete via ConfirmDialog.
- **Reviews:** status filter, review rows with text clamp, Hide/Restore with a required moderation reason (existing), the sentiment chip.

### 8.19 Not found and error pages
- 404: "This page isn't playing." (or plainer copy agreed in review), a search field and links to Home and Discover.
- A global error boundary page for crashes, with Reload.

---

## 9. Content and copy standards
- **Voice:** plain, friendly, specific; second person; no hype, no exclamation marks except the welcome toast.
- **Sentence case** for headings, buttons, tabs and labels ("Add to list", not "Add To List").
- **Buttons are verb + object:** "Add to watchlist", "Save changes", "Plan a movie night", "Finalize winner". Never "Submit", "OK" or "Click here".
- **The same action keeps its name end to end:** button "Add to watchlist" → toast "Added to watchlist" → Undo.
- **Errors say what happened and what to do:** "Couldn't save your review. Check your connection and try again." Map every status code the code already handles; keep the specific messages and drop the generic duplicates.
- **Empty states invite action** (section 6.18). Never "No data".
- **Typography details:** use the ellipsis character (…) for loading states ("Loading…"), curly quotes, non-breaking spaces in "10&nbsp;km" and "169&nbsp;min", `Intl` for every date, time, number and relative time.
- **Numbers:** numerals for counts ("4 going"); singular and plural handled ("1 film", "2 films").
- **Terminology:** "film" or "movie": pick **movie** (it matches the routes and existing copy). "Watchlist", "Watched", "Lists", "Movie night", "Watch room", "Following" (the feed), "For you" (recommendations).

---

## 10. Accessibility, responsiveness and performance

### 10.1 Accessibility (WCAG 2.2 AA)
- Contrast: body text 4.5:1, large text and UI boundaries 3:1, in **both** themes, including text over backdrops (the scrim guarantees it).
- Every control has a visible label or `aria-label`; icon-only buttons always have `aria-label` and a tooltip.
- Focus: a themed 2px ring with 2px offset on `:focus-visible` everywhere; never removed.
- Keyboard: poster rows scroll with arrow buttons and Tab; dialogs trap focus and restore it; Escape closes; tabs use arrow keys.
- Live regions: toasts and async form results use `aria-live="polite"`; errors use `role="alert"`.
- Motion: honour `prefers-reduced-motion` (no auto-scrolling poster wall, no hover zoom, instant transitions).
- Headings one level at a time; one `h1` per page; landmarks (`header`, `nav`, `main`, `footer`).
- Images: posters get `alt="<Title> poster"`; decorative backdrops get `alt=""`.
- Tap targets of at least 44×44px on touch.

### 10.2 Responsive
- Bootstrap breakpoints: xs < 576, sm 576, md 768, lg 992, xl 1200, xxl 1400. Test at **390, 768, 1024, 1440**, plus the projector's resolution.
- The shell switches to the bottom tab bar below md. Side columns stack under main content below lg. Tables scroll horizontally inside their own container, with the first column sticky.
- Long content: titles clamp to 2 lines on cards; user text breaks long words; flex children get `min-width: 0`.

### 10.3 Performance (Vite SPA; from `vercel-react-best-practices`, the rules that apply without Next.js)
- **Route-level code splitting:** `React.lazy` + `Suspense` for admin, the watch room (with Echo/Pusher) and nearby cinemas (Leaflet). Leaflet and `laravel-echo` must not load on Home.
- **No waterfalls:** independent requests run in parallel (`Promise.all`) per page (Home, Night page, Watch room already partly do).
- **Images:** posters have explicit `width`/`height` (or `aspect-ratio` on the frame), `loading="lazy"` below the fold, `fetchpriority="high"` for the Home lead poster and the title backdrop. Use TMDB sizes the API returns; do not upscale `w342` posters beyond about 230px CSS width at 1x.
- **Re-renders:** no components defined inside components; derive state during render instead of syncing it in effects; `startTransition` for filter changes.
- **Long lists:** `content-visibility: auto` on grid sections beyond the first screen.
- **Icons:** import individual icons (`import { LuStar } from 'react-icons/lu'`), never the whole set.
- **Fonts:** at most 2 families, variable files where possible, preload the UI face.

---

## 11. Frontend architecture changes (no backend change)

| Change | Why |
|---|---|
| Add `src/layouts/AppShell.jsx` and nest all routes in a layout route | One shell; today each page renders its own "Back to home" link |
| Move `/movies` out of `ProtectedRoute` | Guest browse (3.1) |
| Create `src/components/ui/` primitives and `src/styles/` (section 5.7) | One component vocabulary |
| Replace `window.confirm` with ConfirmDialog; replace every `alert alert-*` with InlineNotice or Toast | Consistency, no Bootstrap look |
| Add a `ToastProvider` context next to `AuthProvider` | Global confirmations and undo |
| Sync tab, filter and query state with `useSearchParams` | URL holds state (7.4) |
| Lazy-load heavy routes | Performance (10.3) |
| Move `ApiHealthCheck` / `TmdbIntegrationTest` to `/dev/diagnostics` (dev builds only) | Clean Home |
| Keep all `services/*` and `utils/*` untouched except where a page needs a new read (none required) | Backend contract stability |

---

## 12. Delivery plan, ownership and review

### 12.1 Phases (each phase merges to `dev` working; never leave the app half-themed)

| Phase | Work | Exit criteria |
|---|---|---|
| **P0: Foundations** | Delete Vite styles; tokens, bridge and base CSS; fonts; theme script; icon set; AppShell with nav, search and account menu; Toast and ConfirmDialog; Skeleton, EmptyState, ErrorState, InlineNotice | Every existing page renders inside the shell in both themes with no Vite or Bootstrap default visible |
| **P1: Browse core** | PosterCard/Row/Grid, Home, Discover, Title page with ActionBar, StarRating, ReviewItem, SignInGate | The guest → sign-in → rate → watchlist path works end to end |
| **P2: Personal & social** | My Movies, Lists (both tabs), List page, Following feed, Public profile, People lists, Settings/Profile, Password | All collection pages use the same grid and cover components |
| **P3: Together** | Movie Nights index, Night page (VoteBoard, guests), Watch room (player, timestamp strip, ChatPanel) | A full night (create → invite → accept → propose → vote → finalize → watch → chat) runs in two browsers |
| **P4: Utility & admin** | For You, Nearby cinemas, Admin dashboard/users/movies/reviews, Auth pages, 404 | Every route in 7.3 matches its spec |
| **P5: Finish** | `impeccable audit` and `polish`, `web-design-guidelines` review of every changed file, test updates, demo rehearsal in both themes on the projector | Section 12.3 checklist green |

**Suggested split (4 developers, after P0 is done together or by one person):** Dev A: P1 browse core. Dev B: P2 personal and social. Dev C: P3 movie nights and watch room. Dev D: P4 utility, admin and auth. Then everyone does P5. Shared components in section 6 are owned by whoever builds them first, and the others reuse them; never fork a second version.

### 12.2 Definition of done (per page)
- Matches its spec in section 8 and every acceptance criterion.
- Uses only `mp-` components and tokens: no raw hex values, no Bootstrap colour utilities, no inline `style` for visual properties.
- All states present: loading skeleton, empty, error with retry, gated or incomplete, success feedback.
- Works at 390, 768, 1024 and 1440 in light **and** dark.
- Keyboard-only pass done; focus visible throughout.
- `npm run lint`, `npm run test`, `npm run build` pass; affected UI tests updated in the same PR.
- `impeccable detect` run on the changed files with zero unresolved findings.

### 12.3 Review checklist (paste into the PR template)
- [ ] No Bootstrap stock look (blue `btn-primary`, `alert-*`, default `form-select` chevron, default pagination, focus glow).
- [ ] No banned patterns: eyebrow labels, gradient text, glow or halo shadows, glass blur, one-sided border accents, emoji or Unicode icons, violet/purple accents, identical icon cards.
- [ ] Copy follows section 9 (sentence case, verb + object, ellipsis, specific errors).
- [ ] Numbers use tabular numerals; dates and numbers use `Intl`.
- [ ] Images sized, lazy below the fold, alt text correct.
- [ ] Optimistic actions roll back on failure with a toast.
- [ ] URL reflects tab, filter and query state.
- [ ] Contrast checked in both themes, text over backdrops included.
- [ ] Reduced motion respected.

---

## 13. Risks and open decisions

| # | Item | Owner | Notes |
|---|---|---|---|
| R1 | **Deadline.** `Design.md` lists the final deadline as 27 November 2026, which is tomorrow. If that still holds, do P0 + P1 + the shell parts of P3 only and present the rest as the roadmap. | Team | Confirm the real date |
| R2 | **Product name.** The app has no name (`<title>frontend</title>`). The wordmark, page titles and auth screens need one. | Team | **Resolved:** the product is **BingeIt.** (wordmark "Binge" + Butter "It."), applied in PR #132 |
| R3 | Copy changes break UI tests | Each page owner | Update tests in the same PR (3.5) |
| R4 | Guest browse needs `/movies` outside `ProtectedRoute`; any component on that page that assumes a user must handle `user === null` | Dev A | `MovieStatusActions` and `AddToList` already do |
| R5 | TMDB attribution and logo usage must follow TMDB's terms | Dev D | Footer |
| R6 | Leaflet dark tiles: CSS filter inversion is approximate | Dev D | Acceptable for the demo |
| R9 | The billboard is the streaming-standard pattern (requested by the team). What keeps it from reading as a generic dark streaming clone: one film, no carousel, Archivo Narrow title, Butter action, no red accents, and the ticket rail directly beneath it | Dev A | Review against 4.3 |
| R7 | The stub becoming ornament (the direction's named risk) | Reviewers | Enforce 4.2's "no ornament drift" rule in every PR |
| R8 | After the build, run the Impeccable finish review and the documenter so `DESIGN.md` (tokens) and `.impeccable/design.json` describe the shipped system | Team | Part of P5 |

---

## 14. Sample pages

Static, self-contained HTML in `design-samples/` (outside the repo). They show the direction at production fidelity with sample data. **Posters are typographic stand-ins** (the missing-poster treatment from 5.6); the real build uses TMDB images. Names, ratings, nights and dates are illustrative, not real users.

| File | Shows | Spec |
|---|---|---|
| `design-samples/index.html` | Links to every sample, plus a light/dark toggle | — |
| `design-samples/home.html` | Member Home: the billboard, poster rows and the ticket rail | 8.1 |
| `design-samples/title.html` | Title page with ActionBar, "Your ticket" stub, cast, reviews | 8.3 |
| `design-samples/my-movies.html` | My Movies, Watched tab as a diary of Sea stubs | 8.4 |
| `design-samples/movie-night.html` | Night page: Rose stub header, VoteBoard, guests | 8.16 |
| `design-samples/assets/mp.css` | Tokens and components the samples use (reference for `src/styles/`) | 5, 6 |

Every sample follows the OS theme; add `?theme=light` or `?theme=dark` to the URL (or use the toggle on the index) to force one.
