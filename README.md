# CineVault v0.9.0

Personal local-first movie and TV website. Node.js (22.13+; tested 26.13.1), native SQLite3, plain web frontend. No desktop runtime, no hosting and no npm install.

**Noncommercial use only. Commercial use is prohibited under the [CineVault Noncommercial License](LICENSE).**

## Screenshots

![Discover in the Glass theme, with a Spotlight slide and release-year and genre filters](docs/screenshots/discover.jpg)

| Explorer | Seat planner | Appearance |
| --- | --- | --- |
| [![Explorer graph of connected films](docs/screenshots/explorer.jpg)](docs/screenshots/explorer.jpg) | [![Eye-level view from a selected cinema seat](docs/screenshots/seat-planner.jpg)](docs/screenshots/seat-planner.jpg) | [![Material theme with ambient color and intensity controls](docs/screenshots/appearance.jpg)](docs/screenshots/appearance.jpg) |

## Launch
Double-click Start-CineVault.cmd. It checks the local server, starts it in the background if needed, and opens http://127.0.0.1:48765 in the Windows default browser. Alternatively, run npm start and open that URL manually.
### Portable Windows app
Run `npm run build:windows` on Windows with Node.js 25.5 or newer. The build creates `dist/CineVault.exe`. Share that single file. It bundles Node.js, the server, and web assets. Double-clicking it starts CineVault on `http://127.0.0.1:48766` and opens the default browser. The app creates `data/cinevault.sqlite` beside the executable. Run it from a writable folder. To move your library, close CineVault and move the entire data folder with the executable. Share only the executable for a fresh installation. Recipients do not need Node.js or npm. They still need the Windows default browser. VLC streaming requires VLC. The executable is currently unsigned.

## Get your personal TMDB API access

1. On a desktop browser, [create a TMDB account](https://www.themoviedb.org/signup), verify your email, and sign in.
2. Open [TMDB Account Settings → API](https://www.themoviedb.org/settings/api). Request API access, choose **Developer** when asked for the access type, and accept the terms if you agree.
3. Complete the registration using your own information. For the application name and summary, you can describe it as “CineVault, a local movie and TV catalog for personal, noncommercial use.”
4. Return to the API settings page and copy the **API Read Access Token**. Use the long Bearer token, distinct from the shorter **API Key**.
5. In CineVault, open **Settings → TMDB connection**. Paste the token into **API read access token (Bearer)**, select your movie release region, then click **Save settings**. Discover should load live titles. If it still shows fictional previews, verify your connection and confirm that you pasted the read access token.

Each installation uses its owner's token. CineVault stores it in the local SQLite database. Keep the token and any `data/` directory private when sharing CineVault. Without a token, Discover shows fictional examples and you can add and rate titles manually. [TMDB registration guide](https://developer.themoviedb.org/docs/getting-started) · [TMDB Bearer authentication](https://developer.themoviedb.org/docs/authentication-application)

### Credits

Movie and TV data and artwork are provided by [TMDB](https://www.themoviedb.org/) when connected. This product uses the TMDB API but is not endorsed or certified by TMDB. The bundled TMDB logo is used for attribution under [TMDB’s branding guidelines](https://www.themoviedb.org/about/logos-attribution). Third-party data, logos, and images remain subject to their own terms. [TMDB API FAQ](https://developer.themoviedb.org/docs/faq)

## Data and testing
SQLite database: data/cinevault.sqlite. This directory, SQLite journals, logs, local environment files and key files are ignored by Git. The personal collection can be exported as JSON. Run npm test for regression tests.
Read docs/FUNCTION_MAP.md to locate edits, docs/ARCHITECTURE.md for structure, docs/CHANGELOG.md for versions, docs/DEVELOPMENT_LOG.md for decisions, and docs/FILE_TREE.md for file inventory. CineVault uses Node.js and its built-in SQLite support.
## Seat planner
Choose a saved screen or the reference layout in Seat planner. Click any seat to preview the view. Drag to look around and use the wheel to zoom. Return to Top view to compare seats. Edit rows, screen dimensions and spacing to model another auditorium, then save it locally. Aisles stay empty. The planner does not track availability or sell tickets.

## Ratings
Settings > Personal rating system lets you choose scale 5/10/100, star or slider inputs, default mode and weights totaling 100%. Numeric input is always present; existing detailed scores are recalculated when weights change.

## Export movie insights
Open a rated movie and select **Export insights** next to **Save rating**. The text box previews the movie title, saved review, detailed numeric ratings and overall score, in that order. Choose **Copy to clipboard** to copy the preview. If the browser blocks clipboard access, use the selected text and press Ctrl+C. Close the dialog with **Close** or Escape.

Save edits first to include them. Quick ratings omit the breakdown, and empty reviews are skipped. Scores use your selected scale, including when you rate with stars. The preview includes your private review, so check it before sharing. Library-wide JSON export is unchanged.

## Restart after an update
Save pending edits, then double-click **Restart-CineVault.cmd**. It starts CineVault if stopped, or replaces the server launched from this folder and checks the new version before opening the browser. Refresh any existing tabs. To restart without opening another tab, run `.\Restart-CineVault.cmd -NoOpen` in PowerShell.

The regular Start launcher reuses an existing server. Restart refuses to stop an unrecognized port owner. If you launched with `npm start` and Restart cannot verify the path, press Ctrl+C in that server's terminal first.

## Explorer
Click a genre on a title page to see matching titles. Choose a release month, year or both. Switch between List and Graph without losing your filters. Click a neighboring title to recenter, drag to reposition, scroll to zoom or choose **View details**. The graph uses CineVault's metadata and takes visual inspiration from [MovieDive](https://moviedive.org/moviedive/).

Offline browsing includes local titles, cached metadata and fictional examples. With TMDB connected, **Load more titles** fetches additional discovery pages. A month without a year filters the movies or series loaded so far. Choose a year to request a specific date range. Custom genres use local and cached titles.

## Statistics
Choose a viewing year to see the number of titles watched each month. The other charts cover your whole library. Select a genre to browse similar titles. A title can count toward more than one genre.

## Spotlight and search history
Discover cycles through up to six weekly trending TMDB movies. Without a token, Spotlight shows labeled fictional previews. In **Settings → Appearance**, choose Classic, Glass, or Material and adjust each theme’s ambient light intensity. Material also supports a custom light color. The list icon beside Search opens Explorer in List mode.

History records new searches and selected titles locally. Clear history removes CineVault search records and cached search responses. Your rated library, reviews, watched dates and watchlist stay intact. Browser history is managed separately.

For missing movie figures CineVault can request a public Sacnilk page by TMDB title and year. Estimates are marked in INR and linked to their source. A matching report may be unavailable. The comparison requires matching currencies.

## v0.7.0 DhakaFlix
Search for a movie with a release year or open its details while connected to the ISP. A single clear result shows DhakaFlix versions immediately. Choose Download for a browser transfer or Stream in VLC for network playback using the standard Windows VLC installation. Refresh checks the directories again. Unusual names, nested collections and incorrectly dated folders may be missed.

## v0.8.0 Series and entertainment
Open DhakaFlix in the sidebar to browse the entertainment folders and filter the current directory. Games and software are excluded. On a series page choose a season and episode to download or open an available file in VLC. If automatic matching misses a filename, browse its folder directly.

Save numeric scores for individual episodes or a season. A direct season score overrides the average of rated episodes. A direct series rating overrides the equally weighted mean of rated seasons. Clear rating restores automatic scoring at the season or series level. Zero counts and unrated items are skipped.

Expand Trailers & soundtracks to see TMDB YouTube trailers and possible soundtrack album matches for TMDB titles. Opening the panel queries iTunes album metadata by title and album.link by album ID. Direct links open externally. When unavailable, choose a labeled platform search.

## v0.9.0 TV ratings
Choose a season or episode to switch the rating panel. Changes save automatically. Detailed TV ratings belong to seasons. Complete all seven criteria to apply their weighted score. The Series tab includes clickable rating charts. Clear rating removes the selected manual score. For an automatic average, Clear season ratings or Clear series ratings asks before deleting the underlying ratings.

Search by title and year (for example, I (2015)), a TMDB movie or TV link, or a person's name. Limit credits using actor:, director:, writer:, composer: or producer:. Live filmographies require a configured TMDB connection.
