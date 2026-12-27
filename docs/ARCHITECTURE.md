# Architecture v0.9.0
Browser UI -> local HTTP (127.0.0.1:48765) -> Node native HTTP server -> SQLite3 and TMDB API. No login, hosting, desktop packaging or npm dependencies.
The optional Windows single executable is generated with Node.js 25.5+ `--build-sea`. It embeds server and web assets, extracts them to `%LOCALAPPDATA%\CineVault\runtime\<version>`, stores the SQLite database in the data folder beside the running executable, then starts the server on 127.0.0.1:48766 and opens the default browser. It has no runtime npm dependencies. The Windows executable is unsigned.
Restart-CineVault.cmd invokes the shared Windows launcher with -Restart. It checks the listener's Node command line against this installation's absolute server path before stopping it. The new listener PID and health version must match the launched process and package.json. No remote restart endpoint is exposed.
## Data
- titles(id,payload): cached movie/TV metadata.
- entries(id,rating,mode,scores,review,watchlist,watched_date,updated): private user entries.
- settings(key,value): region, genres, read token.
- cache(key,value,updated): 30-minute provider cache, stale fallback.
- financial_reports(id,observed_at,budget,revenue): change observations in USD, foreign key to titles. Unknown/zero provider value normalized to null; no fabricated values.
- schema v5 with WAL, foreign keys and additive migrations through v5.
## Endpoints
GET /api/health, /api/home, /api/search?q, /api/library, /api/settings, /api/title/:id, /api/graph/:id, /api/export, /api/boxoffice.
POST /api/settings, /api/custom, /api/entry/:id.
GET /api/title/:id?refresh=1 bypasses cache TTL and stores changed financial figures. Source observation timestamp derived from cached response, not time of repeated viewing. The box office page lists available title reports sorted by gross. No market/day/week splits, no automatic polling when closed, no guaranteed source update cadence.
## Algorithms
Detailed score weighted mean: Story 25, Acting 15, Direction 20, Cinematography 10, Sound 10, Impact 10, Rewatch 10. Quick score separate. Released titles only.
Similarity: weighted Jaccard (genre 65%, keyword 25%, cast 10%). Up to 18 neighbors, with at most three peer links per neighbor. CineVault uses its own metadata and similarity model.
Finance ratio gross/budget is not profit; production budget excludes unreported theatrical/marketing/other costs.
## Next steps
Verify with real TMDB token; optional TVmaze integration, poster cache, CSV/Excel, seasons/episode ratings, criterion customization, collections, release notifications, background tracking, graph clustering.
## Seat planner (v0.2.0)
- public/seat-model.js: independent layout, validation and geometric seat score; editable row notation and a reference sample (not live). The scoring heuristic prefers horizontal FOV near 40°, low off-axis angle and vertical angle within 15°.
- public/seating.js: 2D map, price categories, eye-level Canvas perspective, editing controls, saved templates.
- /api/seating reads and saves hall layouts under SQLite settings seatLayouts. No booking or ticket integration. Screen dimensions/seat spacing are assumed until measured.
## v0.3.0 changes
- Canonical score and detailed criterion scores normalized to [0,10], UI display multiplied by configured scale/10. Rating settings stored in settings; updating weights transactionally recomputes detailed scores, preserving watched date and quick rating.

## Movie insights (v0.4.0)
- public/rating-ui.js formats the saved entry from GET /api/title/:id as plain text. The dialog is available for rated movies, including a score of zero. Private review text goes into the textarea value, never into HTML.
- Scores use the same ratingLabel and criterion order as the rating form. Quick mode omits detailed scores. The overall score comes from the saved entry. Copying requires a button click and uses the browser Clipboard API with manual selection on failure.
- No additional network request, database migration or browser package is required. The seat planner uses local layouts only.

## Discovery and viewing statistics (v0.5.0)
- GET /api/browse accepts type (movie or tv), genre, year, month, focus and page. Known genre IDs and date ranges go to TMDB Discover. A single month with no year filters locally across fetched pages. Primary movie releases and TV first-air dates use inclusive calendar bounds. Custom genres match locally. Results include cached and manual records, deduplicated by title ID.
- The explorer stores filters and center in the URL. The list and graph use the same results. Similarity is shared between the browser and /api/graph/:id. The layout accounts for label widths, with 8, 12 or 18 neighbors depending on screen width. The graph supports keyboard focus, animated recentering, reduced motion, drag, pan and zoom.
- Statistics summarize /api/library. Monthly counts use watched_date. Only rated entries contribute to score distribution, genre averages and movie/series counts. Each entry has at most one saved watched date.
- The seat model uses rows of seats and null aisle slots. Older availability flags and external show metadata are ignored when reading layouts and omitted when saving. Geometry and per-seat prices and categories are preserved. No automatic database conversion is required.

## Search and appearance in v0.6.0
POST /api/search logs explicit submissions. GET /api/search supports passive navigation. POST /api/history associates a selection. GET /api/history joins search_history to titles and entries for current ratings. POST /api/history/clear deletes search records and TMDB search cache keys in one transaction. The generation counter ignores late search results after clearing. Library rows and financial_reports remain independent.

GET /api/estimate uses a separate 30-minute INR cache for eligible public TMDB movies. It checks the title and year and rejects uncorroborated worldwide amounts. Settings stores the theme. Classic is the default.

## v0.7.0 DhakaFlix
GET /api/dhakaflix accepts a local title ID. The server reads the HTTP portal and listed movie folders on 172.16.50.7 and .14. Listings use a bounded 15-minute memory cache. Title and year matching yields one-hour in-memory file IDs. GET /api/dhakaflix/download streams attachments with backpressure. POST /api/dhakaflix/stream requires local Origin and JSON and launches VLC without a shell. Neither endpoint accepts arbitrary file URLs. No new SQLite schema.

## v0.8.0 Series and entertainment
Schema v4 adds tv_scores with a composite title, season and episode key. Episode zero represents a direct season score. savePart updates effective series ratings in entries in the same transaction. Existing direct ratings remain authoritative. The library export includes season and episode scores.

GET and POST /api/series use the TMDB season endpoint when configured. Local scoring remains available when episode metadata cannot be retrieved. GET /api/dhakaflix/browse uses opaque folder IDs and accepts listed entertainment paths on hosts .7, .10, .12 and .14. GET /api/extras reads TMDB trailers and caches iTunes release metadata with album.link platform URLs for one day. No audio is stored.

## v0.9.0 TV ratings
Schema v5 adds season_details for normalized criterion drafts. Completed sets update tv_scores atomically. Settings changes recompute weighted ratings. A confirmed scope reset deletes only ratings for the specified series or season.
