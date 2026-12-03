# MoodTune

A mood-based music discovery dashboard built with HTML, CSS and vanilla JavaScript.

- Two free music sources, no keys:
  - **iTunes Search API**: Malaysia Picks, Lagu Melayu, K-Pop, J-Pop, T-Pop, Western, Indo Galau and C-Pop, with 30-second previews. It's loaded with JSONP because iTunes blocks `fetch()` from browsers (CORS).
  - **Audius API**: Happy, Sad, Hype and Chill, with full-length songs. It's loaded with `fetch()`: `async`/`await`, `response.ok`, `try`/`catch`/`finally`.
- Every card shows whether it plays a **30s preview** or a **Full song**, and ↗ opens the full song in Apple Music or on Audius.
- Spotify-style player bar: songs play one after another, with shuffle, repeat (off/all/one), previous/next, seek, volume, Play all and Play my playlist.
- Mood and region filters (K-Pop, J-Pop, T-Pop, Western) plus a live search.
- Data-first architecture: one `state` object, one `render()` and one delegated click listener.
- Favorites are saved to `localStorage` with `JSON.stringify()` and restored safely with `JSON.parse()`.

## Run
Open `index.html` with **Live Server** (VS Code), or host it on GitHub Pages.

## Replace the hero artwork
`assets/hero-art.png` was cut from the design mockup. To use your own, replace it with a file of the same name. A transparent PNG works best, roughly 760 × 490 px.

## Turn on full songs (YouTube): optional, about 5 minutes

Without a key, iTunes songs play as 30-second previews. With a free YouTube key, they play **in full** through a small YouTube video window.

1. Go to https://console.cloud.google.com/ and sign in with a Google account.
2. Create a project: click the project picker at the top, choose **New Project**, name it `MoodTune` and click **Create**.
3. Turn on the API: go to **APIs & Services → Library**, search for **YouTube Data API v3** and click **Enable**.
4. Create the key: go to **APIs & Services → Credentials → Create credentials → API key**, then copy the key.
5. **Protect the key.** It is visible to anyone who opens your site, so lock it down:
   - Edit the key, and under **Application restrictions** choose **Websites**.
   - Add `http://127.0.0.1:5500/*` (Live Server), and later `https://YOURNAME.github.io/*`.
   - Under **API restrictions** choose **Restrict key**, select **YouTube Data API v3**, and click **Save**.
6. Paste the key into `app.js`:
   ```js
   const YOUTUBE_API_KEY = 'paste-your-key-here';
   ```
7. Reload. A **Full songs: On** switch appears in the player bar.

**Good to know**
- The free quota is 10,000 units a day, and each new song search uses 100. That's about **100 new songs a day**. Songs you've played before are remembered, so replays use no quota.
- YouTube may show ads, and some videos can't be embedded. If that happens, or the daily limit is reached, the app plays the 30-second preview instead.
- YouTube's rules require the video to stay visible while it plays, so a mini video window appears in the corner.
- Audius songs (Happy, Sad, Hype, Chill) always play in full and need no key.
