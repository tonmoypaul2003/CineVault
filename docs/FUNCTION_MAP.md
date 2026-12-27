# Function-level edit map
| Feature | File | Function/anchor |
|---|---|---|
| Ratings and release gating | src/domain.mjs | criteria, computeRating, isReleased |
| Movie similarity | public/graph-model.js (re-exported by src/domain.mjs) | similarity, makeGraph |
| DB schema and private entries | src/store.mjs | openStore, saveEntry, putTitle, library |
| Financial history | src/store.mjs | recordFinance, financialHistory |
| Live movie info | src/catalog.mjs | normalize, request, cacheTitles, home, search, detail, related |
| Fictional demo | src/demo.mjs | demoTitles |
| Web/API routes | src/server.mjs | createServer, send, body |
| UI structure | public/index.html | sidebar, search-form, content |
| UI styles | public/style.css | root, sidebar, hero, poster, detail, report-table |
| Discovery and metadata | public/app.js | home, cards, details, poster |
| Personal ratings | public/app.js | details |
| Financial display | public/app.js | financePanel, boxoffice, money, multiple |
| Personal collection | public/app.js | library, stats, custom |
| Genre and date discovery | src/catalog.mjs, src/server.mjs | browse, /api/browse |
| Genre chips and filters | public/app.js, public/explorer.js | details, openExplorer, genreLink, explore, load |
| Interactive graph | public/network.js | layout, mountNetwork, draw, highlight, paint |
| Library charts | public/statistics.js | summarize, columns, statistics |
| Explorer and chart styles | public/discovery.css | filters, network, film-node, statistics |
| Discovery tests | tests/discovery.test.mjs | filters, date ranges, links, layout, statistics |
| Navigation | public/app.js | api, go, render, search |
| Settings | public/app.js | settings |
| Launch | Start-CineVault.cmd + Start-CineVault.ps1 | Test-CineVault, Start-Process |
| Restart and verify local process | Restart-CineVault.cmd + Start-CineVault.ps1 | -Restart, Get-CineVaultListener, Stop-CineVaultServer, Test-CineVault |
| Regression | tests/app.test.mjs | domain, DB, HTTP, mock TMDB, finance |
| Seat planner UI | public/seating.js | renderSeating, selectCell, designer, redraw, drawEye |
| Seat layout / geometry / ranking | public/seat-model.js | sampleLayout, parseRows, formatRows, validateHall, seatMetrics, rankedSeats |
| Seat templates API | src/server.mjs | /api/seating GET/POST, settings key seatLayouts |
| Seat planner style | public/style.css | seat-title, seat-workspace, seat-map, eye-preview |
| Configurable rating UI | public/rating-ui.js | ratingPanel, bindRating, ratingSettingsPanel, bindRatingSettings, scaledRating |
| Canonical scale/weight validation | src/domain.mjs | defaultRatingSettings, validateRatingSettings, normalizeRating, computeRating |
| Rating settings persistence/reweight | src/store.mjs | getRatingSettings, saveRatingSettings, saveEntry |
| Movie insights preview and clipboard | public/rating-ui.js | ratingPanel, bindRating, formatInsights, showInsights, ratingLabel |
| Export dialog appearance | public/style.css | .insights-dialog |
| Export regressions | tests/insights.test.mjs | format, scales, review text, quick, zero and unrated cases |

## v0.6.0
| Feature | File | Function/anchor |
|---|---|---|
| Search and selection | public/app.js | submitQuery, search, historyView |
| History storage | src/store.mjs | rememberSearch, history, clearHistory |
| History and reports | public/history.js | renderHistory, financials, financePanel, showFinancials |
| Estimate lookup | src/sacnilk.mjs | parseReport, createEstimates, lookup |
| Trending feed | src/catalog.mjs and public/spotlight.js | home, spotlightSelection, mountSpotlight |
| Appearance | public/app.js | appearancePanel, bindAppearance, render |
| HTTP routes | src/server.mjs | createServer, /api/history, /api/search, /api/estimate, /api/settings |

## v0.7.0 DhakaFlix
| Feature | File | Function/anchor |
|---|---|---|
| Directory lookup | src/dhakaflix.mjs | links, createDhakaFlix, listing, find, scan, resolve |
| Media actions | src/dhakaflix.mjs | downloadVideo, launchVlc |
| Availability | public/app.js and public/dhakaflix.js | search, details, mountAvailability |
| Original title and language | src/catalog.mjs | normalize |

## v0.8.0 Series and entertainment
| Feature | File | Function/anchor |
|---|---|---|
| Episode and season ratings | src/store.mjs | seasons, mean, savePart, saveEntry |
| Directory and series lookup | src/dhakaflix.mjs | browse, issue, seriesRoot, show, collect |
| Catalog and file actions | public/dhakaflix.js | browseFlix, renderVersions |
| Series and external media | public/series.js | mountSeries, mountExtras |
| Trailer and soundtrack links | src/extras.mjs | extras, trailers, albums |
| Routes | src/server.mjs | /api/series, /api/extras, /api/dhakaflix/browse |
| Windows packaging | scripts/build-windows.mjs, scripts/sea-main.mjs | build and launch embedded application |

## v0.9.0 TV ratings
public/series.js selectors and paint synchronize selection. public/tv-ratings.js attachScores and ratingStats render scores and charts. src/store.mjs savePart, seasons, resetScores and saveRatingSettings persist scores and update means.

src/search.mjs — searchCatalog parses release years, resolves TMDB links and searches filmographies by role.
Movie details use creditLinks and filmography in public/app.js. The filmography endpoint calls catalog.filmography with the TMDB person ID and selected role.

Discover, search and person filmographies use `mountResults` in `public/result-controls.js`. Its `selectTitles` function combines release-year and genre filters with release-date, title or primary-genre ordering.

`public/themes.js` lists the supported appearance choices for Settings and the server. `setAmbientLight` crossfades Spotlight and title artwork behind Glass surfaces. `public/sidebar.js` handles desktop sidebar preferences and the narrow-screen navigation drawer.

`applyAppearance` sets the theme, effective ambient intensity and Material tint for the page and Settings preview. `bindAppearance` previews edits immediately and queues committed preferences through the settings API. `readAppearance` resolves retired themes to Material when reading existing databases.

`readAppearance` uses the legacy shared intensity as a fallback for each theme. `saveAppearance` saves independent levels and maps legacy intensity writes to the active theme.
