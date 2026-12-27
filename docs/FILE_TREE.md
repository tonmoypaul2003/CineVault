# Current maintained files
CineVault/
  README.md
  package.json
  Start-CineVault.cmd
  Start-CineVault.ps1
  Restart-CineVault.cmd
  scripts/ build-windows.mjs, sea-main.mjs
  src/ server.mjs, domain.mjs, store.mjs, catalog.mjs, demo.mjs
  public/ index.html, style.css, app.js, rating-ui.js, seating.js, seat-model.js
          discovery.css, explorer.js, graph-model.js, network.js, statistics.js
  docs/ ARCHITECTURE.md, CHANGELOG.md, DEVELOPMENT_LOG.md, FUNCTION_MAP.md, FILE_TREE.md
  tests/ app.test.mjs, insights.test.mjs, discovery.test.mjs
  data/ runtime database and logs only
  dist/ generated single-file Windows app, ignored by Git

## v0.6.0 additions
- public/appearance.css styles Spotlight, History, search controls and Glass.
- public/spotlight.js selects and rotates featured movies.
- public/history.js presents history and financial figures.
- src/sacnilk.mjs matches and caches public estimates.
- tests/history.test.mjs covers retention, estimates and Spotlight.

## v0.7.0 DhakaFlix
- src/dhakaflix.mjs handles directory discovery, video transfer and VLC.
- public/dhakaflix.js renders availability and version controls.
- tests/dhakaflix.test.mjs checks matching, unavailable directories and media actions.

## v0.8.0 Series and entertainment
- public/series.js handles season and episode selection, ratings and external media links.
- src/extras.mjs discovers trailer and album metadata.
- tests/series.test.mjs covers score aggregation, directory filtering and media links.

## v0.9.0 TV ratings
public/tv-ratings.js handles TV scoring, save ordering, review fields, clear actions and rating charts.
