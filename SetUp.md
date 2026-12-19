# Marvel Film Rankings — GitHub Pages PWA Setup

Free, installable mobile app wired to your existing **Marvel Film Rankings** Google Sheet (`1qLXOFJFQ3Jl2GKK6lbaKo50OF6CO80_Qwm-IZOuj8lw`).  
Leaves `Final Ranks!A2`, `Top 5`, `RT Scores`, `Films`, `syncColors()`, and `RTScores.gs` untouched.

## 5-Step Deployment Checklist

1. **Deploy `Code.gs` as a JSON API**
   - Open your Google Sheet → **Extensions → Apps Script**.
   - Add a new script file and paste `Code.gs` (keep `RTScores.gs` and `syncColors()` as-is).
   - Update the 4-digit PINs in `RATER_PINS` at the top of `Code.gs` (and optionally set `NTFY_TOPIC` for free push alerts).
   - Click **Deploy → New deployment → Web app**:
     - **Execute as:** `Me`
     - **Who has access:** `Anyone` *(safe because PINs guard every write in `doPost`)*
   - Copy the generated `/exec` URL.

2. **Connect `index.html` to your API**
   - Open `index.html` and replace `PASTE_YOUR_APPS_SCRIPT_EXEC_URL` at the top of the `<script>` tag with your `/exec` URL.

3. **Create a GitHub repo & upload files**
   - Create a new public GitHub repository (e.g., `marvel-film-rankings`).
   - Upload `index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, and `README.md` to the root (`/`). *(Do not upload `Code.gs` if you want to keep your PINs private—it lives only inside Apps Script.)*

4. **Enable GitHub Pages**
   - Go to **Repo Settings → Pages**.
   - Under **Build and deployment**, set **Source** to `Deploy from a branch`, **Branch** to `main`, and folder to `/ (root)`. Click **Save**.
   - Your live PWA URL will appear in ~1 minute (`https://snakelitt.github.io/Marvel-Rankings-App`).

5. **Install on your phones**
   - **Android:** Open the GitHub Pages URL in **Chrome → ⋮ menu → Install app** (or *Add to home screen*).
   - **iPhone:** Open the URL in **Safari → Share button → Add to Home Screen**.
   - Tap any film, enter your **Name + 4-digit PIN** once, and it stays saved on your phone.

## Optional: Free Push Alerts (ntfy.sh)
1. Pick a hard-to-guess secret topic name (e.g., `marvel-ranks-84x9k`).
2. Paste it into `NTFY_TOPIC` in `Code.gs` and deploy a **New version**.
3. Have each friend install the free **ntfy** app and subscribe to that topic.
