# Changelog
## v0.5.0 — 2026-12-25
- Added Restart-CineVault.cmd for one-click restarts after source updates, including process identity and version checks.
- Added clickable genre links, movie and series discovery by release month and year, and shared list and graph filters. Redesigned the network with animated recentering, weighted edges and collision-aware labels.
- Added viewing history, movie and series counts, linked genres with average scores, rating distribution and highest-rated titles to Statistics.
- Made every seat selectable for local eye-level preview. Removed occupancy controls, patterns, availability labels and simulated people. Existing saved screens still work.

## v0.4.0 — 2026-12-25
- Added **Export insights** to rated movies. The copyable preview shows the saved review, numeric criterion scores when available, and the overall rating in the selected scale.
- Removed the Star Cineplex provider, routes, UI, setup launcher and optional browser dependency. The local seat planner, saved layouts and full-library JSON export remain available.

## v0.3.1 — 2026-12-25
- Fixed false Star Cineplex catalogue misses during loading, incomplete seat reads and timeouts on dates without shows. Ambiguous matches, inconsistent seats and mismatched screenings are rejected.
- Added a setup and connection check in Settings, searchable Now Showing titles, retry controls and available seat counts. Old requests can no longer replace the map for a newer selection.
- Verified live public listings, dates, a full 248-seat map and local eye-level preview in Edge. Added offline browser regressions and core provider/API coverage.

## v0.1.1 — 2026-12-25
- TMDB budget/revenue normalization, SQLite financial snapshots, movie details report and manual refresh, separate box-office dashboard, gross/budget ratio. Missing amounts handled as unavailable. Added finance regression test (6/6 total passing).
- One-click local default-browser launcher and health endpoint created, pending real launcher test.
- Preferred discovery genres supplemented with genres of watchlisted and highly rated films.
## v0.1.0 — 2026-12-25
- Initial discovery, search, detail pages, fictional offline catalog, real manual entries, private rating modes, review, date, watchlist, ranked library, statistics, relationship graph, JSON export, SQLite. Five regression groups passed.
- Removed the retired desktop prototype. The maintained app uses Node.js.
## v0.2.0 — 2026-12-25
- Added Seat planner with configurable hall geometry, categorized rows, prices in BDT, reference screenshot-inspired sample availability, editable row notation, occupied-seat toggles, saved auditoriums, ranked best available seats, and eye-level perspective canvas with drag/zoom.
- Local SQLite settings persist hall templates (GET/POST /api/seating); no live ticketing or actual reservation.
- Added model validation and API persistence regression tests: 8/8 total passed.
## v0.3.0 — 2026-12-25
- Configurable 5/10/100 rating scale; compact slider or star input plus synchronized numeric score; default rating mode; adjustable weights totaling 100%. Store canonical 0–10 values, rescale all UI and recompute existing detailed ratings from stored criterion scores with new weights. Quick ratings unchanged. Date watched defaults to local date when first rated without a date.
- Seat map fit/compact/normal/large options, full horizontal scrolling, sold seats accessible for preview, sold seats excluded from recommendations. Per-seat imported price/category.
- Star Cineplex optional read-only browser collector: verified public Now Showing catalog, exact title match, date/branch/hall/format/time groups, show-specific seat data with physical column indices and available/sold states. UI on matched movies only. Physical geometry estimates; no reservation action. Optional playwright-core install launcher; live DOM verified manually, provider execution not end-to-end verified in restricted environment.
- Source-only D-drive update launcher preserves SQLite database and installed dependencies.

## v0.6.0
Added Spotlight, selectable Glass styling, a dark Explorer with a search bar list shortcut, and clearable History in place of the Box office navigation item. Movie reports support labeled Sacnilk estimates for missing figures.

## v0.7.0 DhakaFlix
Added automatic DhakaFlix movie lookup, labeled versions, manual refresh, browser downloads and Windows VLC network playback.

## v0.8.0 Series and entertainment
Added the DhakaFlix entertainment browser, TV episode playback and downloads, hierarchical ratings and an expandable Trailers & soundtracks panel.

## v0.9.0 TV ratings
Added a single-file Windows build. CineVault embeds the Node.js runtime and web assets, creates a database beside the executable, and opens the default browser on launch.
Added automatic TV rating saves, detailed season scores, series charts and confirmed clearing by scope. Existing direct scores remain in effect.
