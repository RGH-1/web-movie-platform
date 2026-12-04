---
name: BingeIt.
description: Movie discovery, tracking and movie nights, where everything you do with a film is kept on a ticket stub.
colors:
  butter: "#F2C14E"
  butter-hover: "#E7B33C"
  on-butter: "#15161C"
  sea: "#1F7A6B"
  rose: "#B83A57"
  sky: "#2463A6"
  danger: "#C62F36"
  warning: "#A9550F"
  shell: "#15161C"
  on-shell: "#F1F0EC"
  on-shell-2: "#A7A9B2"
  ground: "#F4F5F7"
  surface: "#FFFFFF"
  raised: "#ECEEF2"
  rule: "#D9DCE3"
  text: "#15161C"
  text-2: "#4A4D57"
  text-3: "#6A6D78"
  stock: "#FFFFFF"
  stock-butter: "#FCEFC7"
  stock-sea: "#DDF1EC"
  stock-rose: "#FADDE3"
  on-stock: "#15161C"
typography:
  display:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "clamp(3.25rem, 6.25vw, 5.5rem)"
    fontWeight: 700
    lineHeight: 0.97
  headline:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 800
    lineHeight: 1.1
  title:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
  title-sm:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
  body-lg:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  small:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Archivo, system-ui, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
  numeral:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  serial:
    fontFamily: "Archivo Narrow, Archivo, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.1
    fontFeature: "tnum"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
components:
  button-primary:
    backgroundColor: "{colors.butter}"
    textColor: "{colors.on-butter}"
    rounded: "{rounded.md}"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.butter-hover}"
    textColor: "{colors.on-butter}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.raised}"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
  shell-bar:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.on-shell}"
    height: "64px"
  shell-tabs:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.on-shell-2}"
    height: "56px"
  stub:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.on-stock}"
    rounded: "{rounded.md}"
    padding: "16px"
  stub-butter:
    backgroundColor: "{colors.stock-butter}"
  stub-sea:
    backgroundColor: "{colors.stock-sea}"
  stub-rose:
    backgroundColor: "{colors.stock-rose}"
  stub-block:
    typography: "{typography.numeral}"
    width: "84px"
  poster-frame:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.sm}"
  pill:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  billboard-badge:
    backgroundColor: "{colors.butter}"
    textColor: "{colors.on-butter}"
    rounded: "{rounded.pill}"
    padding: "4px 8px"
  tab-active:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
  notice:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
---

# Design System: BingeIt.

## Overview

**Creative North Star: "Admit One"**

BingeIt. is a box office. The grounds are box-office ink and paper-grey; posters carry the colour. Whatever a person does with a film (puts it on the watchlist, watches it, is invited to see it, votes for it) is printed on a stub: a card-stock ticket in a roll colour, cut from its film by a dashed perforation with two half-circle notches, a condensed date block and a real serial number. The stub is the one place the ticket world appears. Everything else (poster rows, grids, forms, tabs, tables, admin) is plain, dense product UI in the same palette and type.

The ink shell bar stays ink in both themes, so the product reads as one place whether the OS is light or dark; the theme follows `prefers-color-scheme` and is set on `<html data-bs-theme>` before first paint. Home carries the one sanctioned billboard (one featured film over its backdrop with an ink scrim); below it, poster rows sit in an 8/12 column beside a 4/12 "Your tickets" rail of stubs. The system is Bootstrap 5.3 themed entirely through CSS custom properties (`--mp-*` tokens bridged onto `--bs-*`), no Sass and no Tailwind.

Confirmed rejections: no paper textures, grain, torn edges, ticket-shaped buttons or "ADMIT ONE" banners; no neon, glow, coloured halos, gradient text or glass panels; no violet or purple anywhere.

**Key Characteristics:**
- Ink shell bar and mobile tab bar in both themes; wordmark "Binge" in on-shell with a Butter "It.".
- Four roll colours with fixed jobs: Butter acts, Sea confirms, Rose gathers people, Sky links.
- Stubs on card stock with perforation, notches, condensed date numerals and a zero-padded real serial.
- One superfamily: Archivo for UI, Archivo Narrow for display titles and numerals; tabular figures everywhere.
- Flat surfaces separated by 1px rules; shadows only on floating layers.
- One authored motion: the stub tear.

## Colors

A neutral ink-and-paper ground with four roll-ticket colours that only ever fill small, meaningful things. Frontmatter values are the light theme (the `:root` default); dark-theme values are listed beside each role.

### Primary
- **Butter Roll** (light and dark identical; hover Butter Press): the only primary-action fill (`.btn-primary`, Register in the shell, the billboard's Add to watchlist), the watchlist state (pressed quick-action, Butter stub), the active-nav underline, the focus ring, the caret and `::selection` (Butter at 35%). Text on it is always On-Butter ink. In light mode a Butter button carries a 1px `rgba(21,22,28,.18)` edge so it holds on the pale ground; in dark that edge is transparent.

### Secondary
- **Sea Roll** (dark `#5BB8A6`): watched, accepted, success. Sea stubs, success notices and toasts, `--bs-success`, positive sentiment chips.
- **Rose Roll** (dark `#E8738A`): movie nights, invitations, votes, live counts. Rose stubs for nights and pending invitations, the shell's invitation badge.

### Tertiary
- **Sky Roll** (dark `#7DB4EC`): links and info (`--bs-link-color`, `--bs-info`, info notices). Never used on card stock.
- **Danger** (dark `#F06A6F`) and **Warning** (dark `#F39A52`): destructive actions, errors, warnings and profile-completion notices; outline buttons, never fills.

### Neutral
- **Ground** (dark `#15161C`): page background (`--bs-body-bg`).
- **Surface** (dark `#1D1F26`): panels, cards, inputs, menus, dialogs, toasts.
- **Raised** (dark `#262932`): hover rows, active tab background, notice background, skeletons, poster placeholder.
- **Rule** (dark `#353946`): every 1px border and divider; thin scrollbar thumb.
- **Box-Office Ink / Shell** (dark `#101116`): the top bar, the mobile tab bar, the billboard ground and modal backdrops. On-Shell `#F1F0EC` text, On-Shell-2 (dark `#9EA0AA`) for inactive nav.
- **Text / Text-2 / Text-3** (dark `#F1F0EC` / `#B4B6BF` / `#8A8D98`): primary, secondary and meta text.
- **Card Stock** (dark `#F2EDE4`) with **Butter Stock** (dark `#F7DE9C`), **Sea Stock** (dark `#BFE5DC`), **Rose Stock** (dark `#F5C3CD`): stub fills only. In light mode stock carries a 1px inset Rule edge; in dark it does not.
- **On-Stock** ink: all text on stubs in both themes.

### Named Rules
**The Roll Colour Rule.** Roll colours fill buttons, stubs, pills, badges, selection, focus and active indicators. They never colour a page ground or a large panel.

**The One Butter Rule.** Butter is the only primary-action fill. One Butter button per view region; every other button is an outline in ink or a semantic colour.

**The Ink on Stock Rule.** Text on a stub is On-Stock ink in both themes, and links on a stub are ink with an underline, never Sky (Sky fails contrast on Butter and Rose stock).

## Typography

**Display Font:** Archivo Narrow (with Archivo, system-ui fallback)
**Body Font:** Archivo (with system-ui, Segoe UI fallback)

**Character:** One grotesque superfamily, self-hosted as variable WOFF2 (Archivo 400 to 800, Archivo Narrow 500 to 700). The condensed cut is the ticket printer's face: film titles at display size, stub dates, serials, scores and KPI figures. Everything else is regular-width Archivo. `font-variant-numeric: tabular-nums` is on `body`.

### Hierarchy
- **Display** (Archivo Narrow 700, fluid from 3.25rem to 5.5rem, line-height 0.97): the Home billboard title only; long titles (over 24 characters) step down to 2.5rem to 4rem. The title page uses the same face at 2.625rem to 5.5rem, line-height 1; list headers and the 404 use smaller Narrow clamps.
- **Headline** (Archivo 800, 2.125rem, 1.1): page titles (`h1`), including the one stub that carries a page title (the night page header).
- **Title** (Archivo 700, 1.5rem, 1.2): section headings such as "Popular this week".
- **Title-sm** (Archivo 700, 1.125rem, 1.3): card, stub and empty-state headings.
- **Body-lg** (Archivo 400, 1.125rem): billboard synopsis, clamped to 3 lines at 56ch.
- **Body** (Archivo 400, 1rem, 1.5): default. Prose measure stays at or under 70ch.
- **Small** (Archivo, 0.875rem to 0.9375rem): meta lines, nav links, poster titles, notices.
- **Label** (Archivo 600, 0.75rem, 1.35): pills, badges, counters.
- **Numeral** (Archivo Narrow 700, 2rem, 1): stub date block, KPI figures; the title-page score uses 1.75rem.
- **Serial** (Archivo Narrow 500, 0.6875rem): the stub's "No. 000128" only.

### Named Rules
**The Narrow Numeral Rule.** Archivo Narrow is reserved for display titles and numbers that are read like a ticket: dates, serials, scores, KPIs. Body copy, labels and buttons are never condensed.

**The Sentence Case Rule.** Sentence case everywhere. The only uppercase text in the product is the stub's month abbreviation ("NOV"), because that is how tickets print dates.

## Layout

A 1360px container with responsive gutters (16px under 768, 24px from 768, 40px from 1200) shared by the shell and the page content, so every left edge lines up with the wordmark. Spacing is a 4px-base scale (4, 8, 12, 16, 24, 32, 48, 64). Breakpoints are Bootstrap's (576, 768, 992, 1200).

- **Shell:** a sticky 64px ink bar. From 992 it holds wordmark, six nav items, a 112 to 300px search field and the account control; from 768 to 991 the nav drops to a second row; under 768 the nav moves to a fixed 56px ink tab bar at the bottom (with safe-area padding) and search collapses behind a toggle.
- **Home:** the billboard runs full width at `min(600px, 68vh)` (480px on mobile). Below it a two-column grid (2fr / 1fr, 32px gap): poster rows on the left, a sticky "Your tickets" rail on the right. Under 992 the rail dissolves into the flow, the tickets come first and become a horizontal snap-scrolling strip.
- **Poster rows:** horizontal tracks of fixed-width posters (`--poster-w`: 112px mobile, 148px from 768), 16px gaps, x-mandatory snap, arrow buttons only for fine pointers.
- **Poster grids:** 2, 3, 4, 6, 7 columns at the Bootstrap breakpoints, 24px row gap, 16px column gap.
- **Touch targets:** every interactive control is at least 44px.

## Elevation & Depth

Flat by default. Surfaces separate by the ground/surface/raised step and 1px Rule borders. One shadow token exists and it only appears on layers that float above the page: dropdown and account menus, dialogs, sheets, the trailer dialog, the sign-in gate, toasts and popovers. Depth on images comes from scrims (an ink gradient from the left and a fade at the bottom of the billboard), not shadows.

### Shadow Vocabulary
- **Pop** (light `0 12px 32px rgba(21,22,28,.14), 0 2px 6px rgba(21,22,28,.08)`; dark `0 12px 32px rgba(0,0,0,.35), 0 2px 6px rgba(0,0,0,.2)`): every floating layer, nothing else.
- **Stock edge** (`inset 0 0 0 1px` Rule, light only): the stub's paper edge on the pale ground.

### Named Rules
**The Flat Until Floating Rule.** A surface that sits in the page flow never casts a shadow. Only menus, dialogs, sheets and toasts use Pop.

## Shapes

Four radii with fixed jobs: small (4px) for posters, thumbnails and skeleton lines; medium (8px) for buttons, inputs, notices, stubs and icon buttons; large (12px) for cards, panels, dialogs, menus, toasts and empty states; pill (999px) for pills, badges, avatars and chips. Borders are always 1px Rule. Posters are 2:3 with a 1px inset Rule so dark posters hold their edge on ink. Active states are drawn as a 3px Butter bar (nav underline with 4px top corners, segmented-tab underline) rather than a filled shape.

The stub is the system's one cut silhouette: a CSS mask punches two 8px half-circle notches where the perforation meets the top and bottom edges, and the perforation itself is a 2px dashed line at 43% On-Stock.

### Named Rules
**The Perforation Rule.** Perforations, notches and serials appear only on stubs. Never on poster cards, list covers, dialogs, tables, buttons or section dividers.

## Components

### Buttons
Bootstrap buttons, re-tokened. Confident and plain.
- **Shape:** gently rounded (8px), weight 600; 44px minimum height wherever a button is a page action.
- **Primary:** Butter fill, On-Butter text, light-mode ink edge. Hover steps to Butter Press.
- **Secondary / Outline (`btn-secondary`, `btn-outline-*`, `btn-success`, `btn-warning`, `btn-danger`):** all render as transparent outlines with a Rule border; the text takes ink, Sea, Warning or Danger (Danger also takes a Danger border). Hover fills Raised.
- **Press and focus:** a 120ms colour transition, `scale(.98)` on press (motion permitting), and the Butter focus ring.
- **On a stub:** outline in 43% On-Stock that inverts to an ink fill with stock-coloured text on hover.
- **On the billboard:** secondary actions are on-shell outlines over an 80% ink fill.

### Chips and Pills
- **Pill:** Raised fill, 1px Rule border (Sea, Warning or Danger border for status), Text-2, label type.
- **Billboard badge:** Butter pill with On-Butter text, sitting first in the billboard's facts line ("Most popular this week").
- **Sentiment chip:** Sea or Danger mixed 13 to 14% into Surface, text mixed 70% toward ink.

### Cards / Containers
- **Corner Style:** 12px for cards, panels and empty states; 8px for activity panels and notices.
- **Background:** Surface on Ground; Raised for card caps and notices.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px Rule.
- **Internal Padding:** 12 to 16px; empty states 32px by 16px, centred.
- Never a card inside a card.

### Inputs / Fields
- **Style:** Surface fill, 1px Rule, 8px radius, Text-3 placeholder, Butter caret. Checked checkboxes and radios fill Butter with an ink mark.
- **Focus:** Bootstrap's glow is removed; focus is the 2px Butter outline at 2px offset, plus (light mode) a 2px ink underlay so Butter holds on white.
- **Error / Valid:** Danger and Sea borders and text.
- **Shell search:** 44px field on an 8% on-shell tint with a 16% on-shell rule, dark colour scheme, icon submit inset left.

### Navigation
- **Top bar:** ink, 64px. Nav links are 0.875rem weight 600 in On-Shell-2, turning On-Shell on hover and when current; the current item gets a 3px Butter underline. Icon buttons are 44px, 20px Lucide icons at 1.5 stroke, hover on an 8% on-shell tint. The invitation count is a Rose pill badge.
- **Mobile tab bar:** fixed ink bar, 56px, icon over a 0.6875rem label; the current tab turns Butter.
- **Avatars:** monogram circles cycling Butter, Sea, Rose, Sky and Warning fills with ink initials.
- **Segmented tabs:** 0.875rem weight 600 Text-2 tabs on a Rule baseline; the selected tab gets Raised fill, 8px top corners and a 3px Butter underline.

### Stub (signature)
The ticket. An `<article>` with a heading, laid out as a main part and an 84px stub block.
- **Fill by state:** Card Stock (neutral), Butter Stock (on watchlist), Sea Stock (watched, accepted), Rose Stock (movie nights, pending invitations, votes). Text always On-Stock.
- **Main part:** 16px padding, Title-sm heading, 0.875rem copy, up to two actions (44px, 0.875rem).
- **Stub block:** Archivo Narrow, centred: uppercase month over a 2rem day numeral (or a 24px state icon), then the serial "No. 000128", the entity's real id zero-padded to 6 and `aria-hidden`. The full date is visually hidden text.
- **Responsive:** under 992 the stub turns vertical: a 72px block on top, perforation horizontal, notches on the left and right edges.
- **Tear:** when a stub's state changes, its block shifts 3px along the perforation and settles over 200ms. This is the only authored motion; reduced motion skips it.

### Poster Card
2:3 frame on Raised, 4px radius, 1px inset Rule. Title below at 0.9375rem weight 600 (two lines), meta in Text-3 at 0.8125rem, an optional reason line in Text-2. Quick actions are 44px Surface squares top-right, shown on hover or focus for fine pointers and always for touch; a pressed watchlist action fills Butter. Hover lifts the frame 2px and scales the image to 1.03. A missing poster becomes a typographic stand-in: the title in Archivo Narrow 700 at 1.125rem over Raised, year below.

### Inline Notice and Toast
- **Notice:** Raised fill, 1px Rule, 8px radius, a 20px icon tinted by tone (Sky info, Sea success, Warning, Danger). The tone lives in the icon, not the border.
- **Toast:** bottom-centre stack above the tab bar, Surface with Rule border, 12px radius, Pop shadow, Sea check icon (Danger for errors).

### Star Rating
44px label targets with 24px authored SVG stars (18px small, 28px large); filled stars are Butter with an ink outline. Hover fills Raised.

## Do's and Don'ts

### Do:
- **Do** take every colour from an `--mp-*` token; components never carry raw hex.
- **Do** keep the shell bar and mobile tab bar ink in both themes, and set `data-bs-theme` from `prefers-color-scheme` before paint.
- **Do** record a person's relationship to a film on a stub in its roll colour, with a real zero-padded serial.
- **Do** use one Butter button per view region and outline buttons for everything else.
- **Do** keep every target at least 44px and every focus ring a 2px Butter outline at 2px offset.
- **Do** use Archivo Narrow for display titles and ticket numerals, and tabular figures for all numbers.
- **Do** keep durations at 120 / 200 / 320ms on `cubic-bezier(.2,.8,.2,1)`, collapsing to 0 under reduced motion.
- **Do** theme Bootstrap through its `--bs-*` variables in the bridge file rather than adding Sass or utility frameworks.

### Don't:
- **Don't** draw perforations, notches or serials on anything but a stub.
- **Don't** fill a page ground or large panel with a roll colour.
- **Don't** put Sky links on card stock; links on stubs are underlined ink.
- **Don't** set labels or eyebrows in uppercase or tracked caps; the stub month is the only uppercase.
- **Don't** add shadows to in-flow surfaces, or any glow, neon, coloured halo, gradient text or glass panel.
- **Don't** use paper textures, grain, torn edges, ticket-shaped buttons, "ADMIT ONE" banners or cinema clip-art.
- **Don't** use violet or purple anywhere in the UI.
- **Don't** add a second billboard; Home's featured film is the only full-width image band besides the title page backdrop.
- **Don't** nest a card inside a card.
