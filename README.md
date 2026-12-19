# Marvel Film Rankings

A mobile-first, installable web app (PWA) for our group—**Trevor, Nicholas, Jake, and Lane**—to rate, rank, and compare Marvel movies, TV shows, and Special Presentations side by side against Rotten Tomatoes critic and audience scores.

Built to replace our old spreadsheet-to-AppSheet setup with a fast, free, custom **Doomsday-themed** app hosted on GitHub Pages and powered live by Google Sheets.

## What We Use It For
- **Group consensus rankings:** Track every Marvel movie, series, and special scored on a **0.00–10.00** scale.
- **Individual ranking lists:** See each person's personal list sorted highest-to-lowest alongside rated count, average score, and unrated titles.
- **Top 5 showcase:** Highlight our current top five Marvel titles with full uncropped posters and score breakdowns.
- **Rotten Tomatoes comparison:** Compare our group score right next to live Rotten Tomatoes critic and audience scores (scaled to **0.00–10.00** for easy side-by-side comparison).
- **Quick score updates:** Edit ratings directly from any phone with lightweight Name + 4-digit PIN column locking so everyone only edits their own scores.

## Features
- **Final Ranks:** Searchable group leaderboard with Movie, TV Show, and Special filters, posters, group score, and RT critic/audience scores.
- **Top 5:** Dedicated showcase view highlighting ranks 1st–5th with full poster art and all four individual ratings.
- **Ranks (Personal Views):** Filterable, searchable lists for Trevor, Nicholas, Jake, and Lane (including titles not yet in Final Ranks, plus a collapsible Unrated section).
- **Detail & Edit Modal:** Tap any title to view the full uncropped poster, everyone's ratings, and update or clear your own score.
- **Installable PWA:** Works fullscreen on Android and iPhone with a custom app icon and automatic background updates via service worker.

## How It Works
- **Frontend:** Static HTML/CSS/JS (`index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`) hosted for free on **GitHub Pages**.
- **Backend:** Private **Google Apps Script** Web App JSON API connected directly to our **Marvel Film Rankings** Google Sheet (`Ranks`, `Final Ranks`, `RT Scores`, `Films`, and `Top 5`).
- **Automation:**
  - `Final Ranks` auto-sorts dynamically from `Ranks`.
  - Rotten Tomatoes scores are refreshed from verified RT URLs via a separate Apps Script.
  - Color coding syncs across tabs from the `Films` reference sheet.
  - Optional zero-inbox push notifications via [ntfy.sh](https://ntfy.sh) notify the group when a score changes.

## Installing on Your Phone
- **Android (Chrome):** Open the GitHub Pages link → tap **⋮** → **Install app** (or **Add to Home screen**).
- **iPhone (Safari):** Open the GitHub Pages link → tap **Share** → **Add to Home Screen**.

Sign in once with your **name + 4-digit PIN** inside any movie's detail modal to unlock editing for your column.

## Keeping Data Up to Date
- **New movies/shows:** Add the title row to `Ranks`, `Films` (with TMDB poster URL), and `RT Scores` (with RT URL)—the app picks them up automatically.
- **UI updates:** Edit or replace `index.html` / `sw.js` in this repo (bump the cache version in `sw.js` to push updates to installed phones).
- **Security note:** Keep the Apps Script backend code (`Code.gs`) out of this public repository so API settings and PINs stay private.
