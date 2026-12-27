# Development log
- 2026-12-25: Created CineVault. Node 26.13.1/SQLite 3.54.1 available; npm registry blocked ENOTFOUND.
- The initial desktop prototype was retired in favor of the Node.js local website.
- Implemented backend modules, SQLite, TMDB read-token flow, responsive browser UI; 5/5 domain, DB, HTTP, mock provider tests passed. Launcher writing interrupted before completion.
- Added budget and box-office tracking per user request; provider values in USD normalized, daily/weekly market breakdowns not available; snapshots on open/refresh. Added box-office view and refresh, one-click launcher/health endpoint.
- Final regression check 6/6 automated groups passed; frontend JS syntax check passed. Actual live TMDB not tested without token; launcher pending verification.
- Launcher test (-NoOpen) passed; server health confirmed. Default browser opening is configured but was not invoked in testing.
- v0.2.0: Cinema seat planner built from user-supplied reference layout and cinema.janjs.dev eye-level-view concept, original UI and independent geometry. Distances/sight angles are configurable estimates; no live reservation integration. 8/8 test groups pass, JS syntax checks pass.
- v0.3.0: User asked customizable rating system; normalized internal ratings preserved, detailed ratings recalculated under updated weights, auto watched date. Improved seat map accessibility and view sizing. Verified matching public Star Cineplex catalog, movie detail show buttons, branch/hall groups, and live seat grid data attributes using read-only browser inspection (Avengers: Doomsday). Implemented optional playwright-core browser adapter with verified DOM selectors; mocked adapter HTTP and conversion tests cover availability, exact movie matching and seat state. Actual Node scraping cannot be verified without installing playwright-core/network on user machine. Added source-only D-drive update scripts; D source matched workspace before modification; did not read or copy user's database.
- 2026-12-25 · v0.3.1 · Worked directly in the D-drive installation. Installed optional playwright-core 1.66.1 locally without adding a required dependency. Reproduced the public site's initial zero-film display and a partial render of 95 of 248 seats. readCatalogue now waits for film links, readShows recognizes the empty-date message, and readSeats waits for capacity and checks the screening header. Added the Settings connection check, retry, snapshot provenance and selection change guards.
- Verified a live Jumanji: Open World listing, the 25 and 26 Dec programmes, an empty 31 Dec date, Hall 2 at Bashundhara City and the local eye-level preview via Edge. No seats were selected at the provider. Used isolated servers and in-memory SQLite. All 14 core tests and 2 offline browser tests passed. JavaScript syntax checks passed. The existing v0.3.0 server was left running at the user's request.
- 2026-12-25 · v0.4.0 · Removed Star Cineplex at the user's request. Removed provider code, HTTP endpoints, movie and Settings controls, installer, integration tests and locally installed browser package. Kept the independent seat planner and existing user data.
- Implemented formatInsights and showInsights in public/rating-ui.js. Rated movies export title, saved review, detailed scores where recorded and overall rating as plain text. All 12 tests passed. In an isolated Edge session, checked detailed and quick exports, unsaved edits, copy and denial with a simulated clipboard, mobile layout, Escape, clearing a score, the local seat planner and missing provider endpoints. The pre-existing server was left running.
- 2026-12-25 · v0.5.0 · Reviewed MovieDive's public figure and implemented an independent graph with a central red label, weighted links, animated recentering and draggable nodes. Genre links open filtered lists. Movie releases and TV premieres share month and year controls with the graph. Statistics now chart viewing dates, genres, movie and series counts and rating distribution.
- Removed occupancy controls, markings and restrictions from the local seat visualizer. Verified all 248 sample seats were selectable, including E07, and tested its eye-level preview. Older layouts ignore legacy flags without modifying the user's database in place.
- 17/17 regression groups passed, plus JavaScript syntax checks. Tested desktop and phone-width layouts in the browser with temporary in-memory data, including genre navigation and January 2024 list-to-graph filtering. TMDB discovery used mocked responses. Month-only filtering operates on loaded results. The original local server was left running per user preference.
- 2026-12-25 · Added Restart-CineVault.cmd and shared -Restart mode. A temporary installation on a separate port passed cold start, process replacement with a stale PID file, persistence of a test movie and rejection of a different installation. Tested with -NoOpen. The original server was left running.

## v0.6.0
Updated home and mountSpotlight for weekly movies. Wired submitQuery and renderHistory to rememberSearch and clearHistory. Added parseReport and financials to keep INR estimates separate from TMDB USD. Added bindAppearance and dark Explorer styling. Verified the list shortcut, Glass, slideshow controls and a library rating of 8.5/10 after clearing History on a temporary in-memory server. All 20 tests passed, including full library equality before and after clearing.

## v0.7.0 DhakaFlix
Verified three actual Age of Ultron listings on search and details pages with an isolated local title. Confirmed standard VLC installation. Tested download with synthetic bytes and VLC dispatch with a mock. No movie transfer or playback initiated. All 22 tests passed. Existing server and library untouched.

## v0.8.0 Series and entertainment
Verified 19 ISP menu entries, nested sports folders and five Breaking Bad seasons on an isolated server. Season 2 listed 13 episodes. Selecting S02E03 and saving 8/10 updated both averages. Found three live album metadata matches with platform searches. Direct trailer and album destinations tested with fixtures. All 25 tests passed. No playback, full video downloads or changes to the running installation's data during tests.

## v0.9.0 TV ratings
Built dist/CineVault.exe with Node.js 26.13.1 SEA. Smoke-checked the isolated executable on a temporary port and data folder. Confirmed health version, home page, series asset delivery and fresh SQLite database creation. The app was stopped after checking. The recipient executable does not need Node.js installed.
Added TV autosave, rating breakdowns, season drafts and scoped rating clearing. Isolated tests cover weighted recalculation, draft handling and preservation of review, date and watchlist. Browser approval failed due to the usage limit.

Discover now combines the loaded feeds into one deduplicated list when sorting or filtering. Reset restores the featured sections. Search results and actor/director filmographies share the same controls and retain their original ordering by default.

Glass projects the current artwork behind the interface and uses a color wash for artwork-free titles. Added Velvet and Silver Screen to Appearance. Desktop sidebar visibility persists in the browser. Narrow screens open navigation on demand and return focus to the menu control when dismissed.

Glass now has a live screening-room preview and intensity presets. The settings table stores a whole percentage from 0 to 100, with 37 as the default for existing installations.

Appearance now offers Classic, Glass and Material. Classic and Material remember independent on/off switches. Glass always projects light with a minimum intensity of 1%. Material uses the saved color across pages. Existing Velvet and Silver Screen preferences open in Material.

The intensity slider and presets now save to the selected theme. Each theme starts at the previously saved shared level, subject to the Glass minimum.
