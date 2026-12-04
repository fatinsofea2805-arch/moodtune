'use strict';

/* =========================================================
   MoodTune: vanilla JavaScript, data-first architecture
   1. Config        2. State           3. DOM references
   4. Helpers       5. Fetch (API)     6. Favorites
   7. Playback      8. Persistence     9. Render
   10. Events & init
   ========================================================= */

// ---------- 1. Config ----------
// Two free music sources, no keys needed:
//  • Audius: full-length tracks, called with fetch() (it allows browser requests)
//  • iTunes: famous artists with 30-second previews; it blocks fetch() from
//    browsers (no CORS header), so it is called with JSONP, which Apple supports
const API_BASE = 'https://api.audius.co/v1';
const ITUNES_API = 'https://itunes.apple.com/search';
const APP_NAME = 'MoodTune';
const STORAGE_KEY = 'user_favs';           // same key as the course's localStorage example
const SETTINGS_KEY = 'moodtune_settings_v1';
const ARTISTS_PER_MIX = 4;
const SONGS_PER_ARTIST = 6;

// ===== Full songs via YouTube (optional) =====
// Paste your free YouTube Data API v3 key between the quotes (see README).
// Leave it empty and iTunes songs play as 30-second previews instead.
const YOUTUBE_API_KEY = '';
const YT_SEARCH_API = 'https://www.googleapis.com/youtube/v3/search';
const YT_CACHE_KEY = 'moodtune_youtube_cache_v1';

// Neither API publishes Malaysian chart rankings, so it is "Malaysia Picks", not "Top Malaysia".
const FILTERS = [
  { id: 'malaysia', group: 'mood', label: 'Malaysia Picks', icon: '🇲🇾', source: 'itunes', country: 'MY',
    artists: ['Siti Nurhaliza', 'Faizal Tahir', 'Aina Abdul', 'Hael Husaini', 'Ernie Zakri', 'Dayang Nurfaizah', 'Khai Bahar', 'Sufian Suhaimi', 'Naim Daniel', 'Insomniacks'] },
  { id: 'happy',    group: 'mood', label: 'Happy',          icon: '😊', source: 'audius', query: 'happy' },
  { id: 'sad',      group: 'mood', label: 'Sad',            icon: '😢', source: 'audius', query: 'sad' },
  { id: 'hype',     group: 'mood', label: 'Hype',           icon: '🔥', source: 'audius', query: 'hype' },
  { id: 'chill',    group: 'mood', label: 'Chill',          icon: '🌧️', source: 'audius', query: 'chill' },
  { id: 'melayu',   group: 'mood', label: 'Lagu Melayu',    icon: '🎶', source: 'itunes', country: 'MY',
    artists: ['Jamal Abdillah', 'Search', 'Wings', 'Exists', 'Ella', 'Misha Omar', 'Anuar Zain', 'Ziana Zain', 'Sheila Majid', 'M. Nasir'] },
  { id: 'kpop',     group: 'region', label: 'K-Pop',        icon: '🇰🇷', source: 'itunes', country: 'US',
    artists: ['BTS', 'BLACKPINK', 'NewJeans', 'Stray Kids', 'SEVENTEEN', 'TWICE', 'IVE', 'aespa', 'LE SSERAFIM', 'IU'] },
  { id: 'jpop',     group: 'region', label: 'J-Pop',        icon: '🇯🇵', source: 'itunes', country: 'US',
    artists: ['YOASOBI', 'Kenshi Yonezu', 'Official HIGE DANDism', 'Aimyon', 'Ado', 'King Gnu', 'Mrs. GREEN APPLE', 'Fujii Kaze'] },
  { id: 'tpop',     group: 'region', label: 'T-Pop',        icon: '🇹🇭', source: 'itunes', country: 'TH',
    artists: ['Billkin', 'PP Krit', 'Jeff Satur', 'PROXIE', '4EVE', 'Three Man Down', 'Lipta', 'BUS'] },
  { id: 'western',  group: 'region', label: 'Western',      icon: '🌎', source: 'itunes', country: 'US',
    artists: ['Taylor Swift', 'Sabrina Carpenter', 'The Weeknd', 'Dua Lipa', 'Ed Sheeran', 'Olivia Rodrigo', 'Bruno Mars', 'Billie Eilish'] },
  // "Galau" = Indonesian slang for heartbroken / in your feelings
  { id: 'galau',    group: 'region', label: 'Indo Galau',   icon: '🇮🇩', source: 'itunes', country: 'ID',
    artists: ['Mahalini', 'Tiara Andini', 'Nadin Amizah', 'Bernadya', 'Tulus', 'Rizky Febian', 'Lyodra', 'Andmesh', 'Sal Priadi', 'Judika'] },
  { id: 'cpop',     group: 'region', label: 'C-Pop',        icon: '🏮', source: 'itunes', country: 'MY',
    artists: ['Jay Chou', 'JJ Lin', 'G.E.M.', 'Eason Chan', 'Mayday', 'Jolin Tsai', 'Joker Xue', 'Hebe Tien', 'A-Lin', 'Namewee'] }
];

const ICONS = {
  play:      '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause:     '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  next:      '<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>',
  prev:      '<path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/>',
  shuffle:   '<path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/>',
  repeat:    '<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>',
  repeatOne: '<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z"/>',
  heart:     '<path class="outline" d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z"/>',
  external:  '<path class="stroke" d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/>',
  close:     '<path class="stroke" d="M6 6l12 12M18 6 6 18"/>'
};

// ---------- 2. Central state (single source of truth) ----------
const state = {
  filter: 'malaysia',
  query: '',            // live filter typed in the search box
  items: [],            // songs returned by the API (shown as cards)
  favorites: [],        // saved tracks (persisted)

  queue: [],            // tracks in the order they will play
  queueBase: [],        // same tracks in original order (to undo shuffle)
  queueIndex: -1,
  queueSource: null,    // 'results' | 'favorites'
  isPlaying: false,
  shuffle: false,
  repeat: 'off',        // 'off' | 'all' | 'one'
  volume: 0.8,
  fullSongs: true,      // play iTunes songs in full via YouTube (needs a key)
  engine: 'audio',      // which player has the current track: 'audio' | 'youtube'
  findingVideo: false,  // true while searching YouTube for the current song

  loading: false,
  error: null,
  notice: null,         // small, non-fatal message

  // Search all music (used when nothing on screen matches the search box)
  globalQuery: '',      // the search term the results below belong to
  globalResults: [],    // songs found across iTunes + Audius
  searching: false,     // true while searching all music
  searchToken: 0,       // ignores out-of-date searches

  // Bookkeeping (not shown on screen, but still kept in the single state object)
  requestId: 0,         // ignores out-of-date API responses
  playToken: 0,         // ignores slow YouTube lookups for a song you already skipped
  failedInARow: 0,      // stops endless skipping if tracks keep failing
  youtubeCache: {}      // track id → YouTube video id (saved, so each song is searched once)
};

// Player objects (browser tools, not data)
const player = new Audio();  // audio player for previews and Audius songs
let ytPlayer = null;         // YouTube player, created the first time it is needed
let ytApiPromise = null;
let ytPlayerPromise = null;

// ---------- 3. DOM references ----------
const $ = (selector) => document.querySelector(selector);
const app = $('#app');
const searchInput = $('#search-input');
const moodFilters = $('#mood-filters');
const regionFilters = $('#region-filters');
const resultsTitle = $('#results-title');
const playAllBtn = $('#play-all');
const statusMessage = $('#status-message');
const resultsGrid = $('#results-grid');
const favCounter = $('#fav-counter');
const playPlaylistBtn = $('#play-playlist');
const favoritesList = $('#favorites-list');
const npArt = $('#np-art');
const npTitle = $('#np-title');
const npArtist = $('#np-artist');
const npLike = $('#np-like');
const npLink = $('#np-link');
const btnShuffle = $('#btn-shuffle');
const btnPrev = $('#btn-prev');
const btnPlay = $('#btn-play');
const btnNext = $('#btn-next');
const btnRepeat = $('#btn-repeat');
const fullToggle = $('#full-toggle');
const videoDock = $('#video-dock');
const seekInput = $('#seek');
const timeCurrent = $('#time-current');
const timeTotal = $('#time-total');
const volumeInput = $('#volume');

// ---------- 4. Helpers ----------
function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getFilter(id) {
  return FILTERS.find(f => f.id === id) || FILTERS[0];
}

function isFavorite(id) {
  return state.favorites.some(t => t.id === id);
}

function findTrack(id) {
  return state.items.find(t => t.id === id)
    || state.globalResults.find(t => t.id === id)
    || state.favorites.find(t => t.id === id)
    || state.queue.find(t => t.id === id);
}

function currentTrack() {
  return state.queue[state.queueIndex] || null;
}

function isCurrent(id) {
  const current = currentTrack();
  return Boolean(current && current.id === id);
}

function normalizeQuery(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

// Songs on screen that match the search box (instant filter)
function localMatches() {
  const q = normalizeQuery(state.query);
  if (!q) return state.items;
  // Every word must appear somewhere (any order), e.g. "bts still with you"
  const words = q.split(/\s+/);
  return state.items.filter(t => {
    const text = `${t.title} ${t.artist} ${t.genre} ${t.mood}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

// Search results = matches on screen first (instant), then everything found
// across iTunes + Audius for the same words (added after a short pause)
function visibleTracks() {
  const q = normalizeQuery(state.query);
  const local = localMatches();
  if (!q || state.globalQuery !== q) return local;
  const shown = new Set(local.map(t => t.id));
  return [...local, ...state.globalResults.filter(t => !shown.has(t.id))];
}

// Both APIs are mapped to the same track shape (smaller storage, predictable UI)
function fromAudius(raw) {
  const art = raw.artwork || {};
  return {
    id: String(raw.id),
    source: 'audius',
    title: raw.title || 'Untitled',
    artist: (raw.user && raw.user.name) || 'Unknown artist',
    genre: raw.genre || '',
    mood: raw.mood || '',
    duration: raw.duration || 0,
    artwork: art['480x480'] || art['1000x1000'] || art['150x150'] || '',
    thumb: art['150x150'] || art['480x480'] || '',
    previewUrl: `${API_BASE}/tracks/${encodeURIComponent(raw.id)}/stream?app_name=${APP_NAME}`,
    isPreview: false,
    link: raw.permalink ? `https://audius.co${raw.permalink}` : ''
  };
}

function fromItunes(raw) {
  const art = raw.artworkUrl100 || '';
  return {
    id: `it${raw.trackId}`,
    source: 'itunes',
    title: raw.trackName || 'Untitled',
    artist: raw.artistName || 'Unknown artist',
    genre: raw.primaryGenreName || '',
    mood: '',
    duration: Math.round((raw.trackTimeMillis || 0) / 1000),
    artwork: art.replace('100x100bb', '480x480bb'),
    thumb: art.replace('100x100bb', '160x160bb'),
    previewUrl: raw.previewUrl,
    isPreview: true,
    link: raw.trackViewUrl || ''
  };
}

function youtubeEnabled() {
  return Boolean(YOUTUBE_API_KEY) && state.fullSongs;
}

// iTunes songs play in full through YouTube when it is enabled
function playsInFull(track) {
  return !track.isPreview || (track.source === 'itunes' && youtubeEnabled());
}

function linkLabel(track) {
  return track.source === 'itunes' ? 'Listen to the full song on Apple Music' : 'Open on Audius';
}

function coverHTML(src, className) {
  return src
    ? `<img class="${className}" src="${escapeHTML(src)}" alt="" loading="lazy">`
    : `<div class="${className} cover-fallback" aria-hidden="true">♪</div>`;
}

// ---------- 5. Loading tracks ----------

// 5a. Audius: the 3-step fetch recipe
async function fetchAudius(query) {
  const url = `${API_BASE}/tracks/search?query=${encodeURIComponent(query)}&app_name=${APP_NAME}&limit=24`;

  // Step 1: send request
  const response = await fetch(url);

  // Step 2: validate HTTP status before parsing
  if (!response.ok) {
    throw new Error(`Server returned status: ${response.status}`);
  }

  // Step 3: unpack JSON
  const json = await response.json();
  return (json.data || [])
    .filter(t => t && t.id && t.is_streamable !== false && !t.stream_conditions)
    .map(fromAudius);
}

// 5b. iTunes: JSONP wrapped in a Promise, so it works with async/await too
function jsonp(url, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const callbackName = `moodtuneCb_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    const timer = setTimeout(() => finish(new Error('Request timed out')), timeoutMs);

    function finish(error, data) {
      clearTimeout(timer);
      window[callbackName] = () => {}; // ignore late replies safely
      script.remove();
      if (error) reject(error);
      else resolve(data);
    }

    window[callbackName] = (data) => finish(null, data);
    script.onerror = () => finish(new Error('Network error'));
    script.src = `${url}&callback=${callbackName}`;
    document.head.appendChild(script);
  });
}

async function searchItunesArtist(artist, country) {
  const params = new URLSearchParams({
    term: artist, country, media: 'music', entity: 'song', attribute: 'artistTerm', limit: String(SONGS_PER_ARTIST)
  });
  const data = await jsonp(`${ITUNES_API}?${params}`);
  return (data.results || []).filter(r => r.trackId && r.previewUrl).map(fromItunes);
}

// Free-text iTunes search (songs, artists or albums)
async function searchItunes(term) {
  const params = new URLSearchParams({ term, country: 'MY', media: 'music', entity: 'song', limit: '20' });
  const data = await jsonp(`${ITUNES_API}?${params}`);
  return (data.results || []).filter(r => r.trackId && r.previewUrl).map(fromItunes);
}

// A mix of songs from a few random artists, loaded in parallel
async function fetchItunesMix(filter) {
  const picks = shuffleArray(filter.artists).slice(0, ARTISTS_PER_MIX);
  const results = await Promise.allSettled(picks.map(artist => searchItunesArtist(artist, filter.country)));
  const succeeded = results.filter(r => r.status === 'fulfilled');
  if (succeeded.length === 0) throw new Error('All iTunes requests failed');

  const seen = new Set();
  const tracks = succeeded.flatMap(r => r.value).filter(t => !seen.has(t.id) && seen.add(t.id));
  return shuffleArray(tracks);
}

// 5c. One loader with full UI states: loading → success / error
async function fetchTracks() {
  const requestId = ++state.requestId;
  const filter = getFilter(state.filter);
  state.loading = true;
  state.error = null;
  state.notice = null;
  render();

  try {
    const tracks = filter.source === 'itunes'
      ? await fetchItunesMix(filter)
      : await fetchAudius(filter.query);

    if (requestId !== state.requestId) return; // a newer request already started
    state.items = tracks;
  } catch (err) {
    if (requestId !== state.requestId) return;
    state.items = [];
    state.error = 'Could not load tracks. Check your connection and try again.';
  } finally {
    if (requestId === state.requestId) {
      state.loading = false;
      render();
    }
  }
}

// 5e. Search all music: iTunes (famous artists) and Audius in parallel
async function searchAllMusic(query) {
  const q = normalizeQuery(query);
  const token = ++state.searchToken;
  state.searching = true;
  state.notice = null;
  render();

  try {
    const [itunes, audius] = await Promise.allSettled([searchItunes(q), fetchAudius(q)]);
    if (token !== state.searchToken) return; // the user kept typing
    if (itunes.status === 'rejected' && audius.status === 'rejected') {
      throw new Error('Both music services failed');
    }
    const found = [
      ...(itunes.status === 'fulfilled' ? itunes.value : []),
      ...(audius.status === 'fulfilled' ? audius.value.slice(0, 8) : [])
    ];
    state.globalQuery = q;
    state.globalResults = found;
  } catch (err) {
    if (token !== state.searchToken) return;
    state.globalQuery = q;
    state.globalResults = [];
    state.notice = 'Could not search all music right now. Check your connection and try again.';
  } finally {
    if (token === state.searchToken) {
      state.searching = false;
      render();
    }
  }
}

let searchTimer = null; // debounce timer (a browser handle, not app data)

function handleSearchInput() {
  state.query = searchInput.value;
  render(); // instant filter of the songs on screen

  // Then search all music once the user pauses typing
  clearTimeout(searchTimer);
  const q = normalizeQuery(state.query);
  if (q.length >= 2 && state.globalQuery !== q) {
    searchTimer = setTimeout(() => {
      if (normalizeQuery(state.query) === q) searchAllMusic(q);
    }, 500);
  } else if (!q) {
    state.searchToken++;      // cancel any search still running
    state.searching = false;
  }
}

function clearSearch() {
  clearTimeout(searchTimer);
  state.query = '';
  state.globalQuery = '';
  state.globalResults = [];
  state.searching = false;
  state.searchToken++;
  searchInput.value = '';
}

function selectFilter(id) {
  // Re-clicking an iTunes mix loads a fresh set of artists; other filters stay put
  if (state.filter === id && !state.error && !state.query && getFilter(id).source !== 'itunes') return;
  clearSearch(); // picking a mood or region starts from a clean list
  state.filter = id;
  saveSettings();
  fetchTracks();
}

// 5d. YouTube full songs: find the official video with the 3-step fetch recipe.
//     Results are cached so each song uses the daily quota only once.
async function findYouTubeVideo(track) {
  if (state.youtubeCache[track.id]) return state.youtubeCache[track.id];

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    videoCategoryId: '10', // Music
    maxResults: '1',
    q: `${track.artist} ${track.title} official`,
    key: YOUTUBE_API_KEY
  });

  // Step 1: send request
  const response = await fetch(`${YT_SEARCH_API}?${params}`);

  // Step 2: validate HTTP status (403 usually means the daily quota is used up)
  if (!response.ok) {
    throw new Error(response.status === 403
      ? 'YouTube daily limit reached'
      : `YouTube returned status ${response.status}`);
  }

  // Step 3: unpack JSON
  const data = await response.json();
  const item = (data.items || [])[0];
  const videoId = item && item.id && item.id.videoId;
  if (!videoId) return null;

  state.youtubeCache[track.id] = videoId;
  saveYouTubeCache();
  return videoId;
}

// Load the YouTube IFrame Player API script once
function loadYouTubeApi() {
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) { resolve(); return; }
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === 'function') previous();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      ytApiPromise = null; // allow a retry later
      reject(new Error('YouTube player could not load'));
    };
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

function getYouTubePlayer() {
  if (ytPlayer) return Promise.resolve(ytPlayer);
  if (!ytPlayerPromise) {
    ytPlayerPromise = createYouTubePlayer().catch(err => {
      ytPlayerPromise = null; // allow a retry later
      throw err;
    });
  }
  return ytPlayerPromise;
}

async function createYouTubePlayer() {
  await loadYouTubeApi();
  return new Promise(resolve => {
    const created = new YT.Player('yt-player', {
      width: '100%',
      height: '100%',
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          ytPlayer = created;
          ytPlayer.setVolume(Math.round(state.volume * 100));
          resolve(ytPlayer);
        },
        onStateChange: handleYouTubeState,
        onError: handleYouTubeError
      }
    });
  });
}

function handleYouTubeState(event) {
  if (state.engine !== 'youtube') return;
  const { PLAYING, PAUSED, ENDED } = YT.PlayerState;

  if (event.data === PLAYING) {
    state.failedInARow = 0;
    if (!state.isPlaying) { state.isPlaying = true; render(); }
  } else if (event.data === PAUSED && state.isPlaying) {
    state.isPlaying = false; // paused from the video's own controls
    render();
  } else if (event.data === ENDED) {
    playNext(true);
  }
}

// The video can't be embedded or was removed: fall back to the 30-second preview
function handleYouTubeError() {
  const track = currentTrack();
  if (!track || state.engine !== 'youtube') return;
  delete state.youtubeCache[track.id];
  saveYouTubeCache();
  state.notice = 'Full song unavailable for this track, so the 30-second preview is playing.';
  playPreview(track);
}

// ---------- 6. Favorites ----------
function addFavorite(id) {
  const track = findTrack(id);
  if (!track || isFavorite(id)) return;
  state.favorites.push(track);
  saveFavorites();
  render();
}

function removeFavorite(id) {
  state.favorites = state.favorites.filter(t => t.id !== id);
  saveFavorites();
  render();
}

// ---------- 7. Playback queue ----------
function listFor(source) {
  return source === 'favorites' ? state.favorites : visibleTracks();
}

function startQueue(source, startId = null) {
  const list = listFor(source);
  if (!list.length) return;

  let queue = [...list];
  let index = startId ? Math.max(0, queue.findIndex(t => t.id === startId)) : 0;

  if (state.shuffle) {
    const first = startId ? queue[index] : queue[Math.floor(Math.random() * queue.length)];
    queue = [first, ...shuffleArray(queue.filter(t => t.id !== first.id))];
    index = 0;
  }

  state.queueBase = [...list];
  state.queue = queue;
  state.queueIndex = index;
  state.queueSource = source;
  state.failedInARow = 0;
  playCurrent();
}

// Stop whichever player is running, so only one track ever plays
function stopAll() {
  player.pause();
  if (ytPlayer) ytPlayer.stopVideo();
}

async function playCurrent() {
  const track = currentTrack();
  if (!track) return;
  const token = ++state.playToken;
  state.notice = null;
  stopAll();
  updateMediaSession(track);

  // iTunes song + YouTube enabled → try the full song first
  if (track.source === 'itunes' && youtubeEnabled()) {
    state.engine = 'youtube';
    state.findingVideo = true;
    state.isPlaying = true;
    render();
    try {
      const videoId = await findYouTubeVideo(track);
      const yt = await getYouTubePlayer();
      if (token !== state.playToken) return;   // the user already moved on
      state.findingVideo = false;
      if (videoId) {
        // load = start playing; cue = get ready but stay paused (user pressed pause meanwhile)
        if (state.isPlaying) yt.loadVideoById(videoId);
        else yt.cueVideoById(videoId);
        render();
        return;
      }
      state.notice = 'No full version found, so the 30-second preview is playing.';
    } catch (err) {
      if (token !== state.playToken) return;
      state.findingVideo = false;
      state.notice = `${err.message}, so the 30-second preview is playing.`;
    }
  }

  playPreview(track);
}

// Audio player: Audius full songs and iTunes 30-second previews
function playPreview(track) {
  if (ytPlayer) ytPlayer.stopVideo();
  state.engine = 'audio';
  state.findingVideo = false;
  player.src = track.previewUrl; // replacing src stops the previous track
  resume();
}

function resume() {
  if (!currentTrack()) return;
  state.isPlaying = true;
  render();

  if (state.engine === 'youtube') {
    if (ytPlayer && !state.findingVideo) ytPlayer.playVideo();
    return;
  }

  player.play().catch(err => {
    // AbortError: the user switched tracks quickly (harmless).
    // NotAllowedError: the browser blocked autoplay; wait for a click.
    if (err.name === 'NotAllowedError') {
      state.isPlaying = false;
      render();
    }
  });
}

function pause() {
  if (state.engine === 'youtube' && ytPlayer) ytPlayer.pauseVideo();
  else player.pause();
  state.isPlaying = false;
  render();
}

// Position helpers that work for either player
function getPosition() {
  if (state.engine === 'youtube') return ytPlayer && !state.findingVideo ? ytPlayer.getCurrentTime() || 0 : 0;
  return player.currentTime || 0;
}

function getDuration() {
  if (state.engine === 'youtube') return (ytPlayer && !state.findingVideo && ytPlayer.getDuration()) || 0;
  if (Number.isFinite(player.duration)) return player.duration;
  return currentTrack() ? currentTrack().duration : 0;
}

function seekTo(seconds) {
  if (state.engine === 'youtube') { if (ytPlayer) ytPlayer.seekTo(seconds, true); }
  else player.currentTime = seconds;
  updateProgress();
}

function toggleFullSongs() {
  state.fullSongs = !state.fullSongs;
  saveSettings();
  render();
  // Switch the current iTunes song to the other mode straight away
  const track = currentTrack();
  if (track && track.source === 'itunes' && state.isPlaying) playCurrent();
}

function togglePlayPause() {
  if (!currentTrack()) {
    startQueue(visibleTracks().length ? 'results' : 'favorites');
    return;
  }
  state.isPlaying ? pause() : resume();
}

// Card or playlist item: same track toggles, a new track starts a queue from it
function playTrack(source, id) {
  if (isCurrent(id) && state.queueSource === source) {
    togglePlayPause();
    return;
  }
  startQueue(source, id);
}

// "Play all" / "Play my playlist" buttons
function playList(source) {
  // Resume if this list is already the queue and the track is still in it; otherwise start fresh
  const current = currentTrack();
  if (state.queueSource === source && current && listFor(source).some(t => t.id === current.id)) {
    togglePlayPause();
  } else {
    startQueue(source);
  }
}

function playNext(auto = false) {
  if (!state.queue.length) return;

  if (auto && state.repeat === 'one') {
    seekTo(0);
    resume();
    return;
  }

  if (state.queueIndex < state.queue.length - 1) {
    state.queueIndex++;
    playCurrent();
    return;
  }

  // End of the queue: wrap around on repeat-all or a manual "next", otherwise stop
  if (state.repeat === 'all' || !auto) {
    if (state.shuffle) state.queue = shuffleArray(state.queue);
    state.queueIndex = 0;
    playCurrent();
  } else {
    state.isPlaying = false;
    seekTo(0);
    render();
  }
}

function playPrevious() {
  if (!state.queue.length) return;
  if (getPosition() > 3 || state.queueIndex === 0) {
    seekTo(0); // restart the current track, like Spotify
    return;
  }
  state.queueIndex--;
  playCurrent();
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  const current = currentTrack();

  if (current) {
    if (state.shuffle) {
      state.queue = [current, ...shuffleArray(state.queue.filter(t => t.id !== current.id))];
      state.queueIndex = 0;
    } else {
      state.queue = [...state.queueBase];
      state.queueIndex = Math.max(0, state.queue.findIndex(t => t.id === current.id));
    }
  }
  saveSettings();
  render();
}

function cycleRepeat() {
  const order = ['off', 'all', 'one'];
  state.repeat = order[(order.indexOf(state.repeat) + 1) % order.length];
  saveSettings();
  render();
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    artwork: track.artwork ? [{ src: track.artwork, sizes: '480x480', type: 'image/jpeg' }] : []
  });
}

// ---------- 8. Persistence (localStorage) ----------
function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.favorites));
  } catch (err) {
    state.notice = 'Your playlist could not be saved in this browser.';
  }
}

function loadFavorites() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    state.favorites = Array.isArray(parsed) ? parsed.filter(t => t && t.id) : [];
  } catch (err) {
    state.favorites = []; // empty or invalid storage: start fresh
  }
}

function saveSettings() {
  try {
    const { filter, shuffle, repeat, volume, fullSongs } = state;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ filter, shuffle, repeat, volume, fullSongs }));
  } catch (err) {
    // Non-critical: the app still works without remembering settings
  }
}

function saveYouTubeCache() {
  try {
    localStorage.setItem(YT_CACHE_KEY, JSON.stringify(state.youtubeCache));
  } catch (err) {
    // Non-critical: songs are simply searched again next time
  }
}

function loadYouTubeCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(YT_CACHE_KEY) || '{}');
    state.youtubeCache = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (err) {
    state.youtubeCache = {};
  }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (FILTERS.some(f => f.id === saved.filter)) state.filter = saved.filter;
    if (typeof saved.shuffle === 'boolean') state.shuffle = saved.shuffle;
    if (['off', 'all', 'one'].includes(saved.repeat)) state.repeat = saved.repeat;
    if (typeof saved.volume === 'number') state.volume = Math.min(1, Math.max(0, saved.volume));
    if (typeof saved.fullSongs === 'boolean') state.fullSongs = saved.fullSongs;
  } catch (err) {
    // Keep defaults
  }
}

// ---------- 9. Render: project state into the DOM ----------
function filterButtons(group) {
  return FILTERS.filter(f => f.group === group).map(f => {
    const active = f.id === state.filter;
    return `
      <button type="button" class="mood ${active ? 'active' : ''}" data-action="filter" data-id="${f.id}" aria-pressed="${active}">
        <span aria-hidden="true">${f.icon}</span> ${f.label}
      </button>`;
  }).join('');
}

function renderFilters() {
  moodFilters.innerHTML = filterButtons('mood');
  regionFilters.innerHTML = filterButtons('region');
}

function renderStatus() {
  let text = '';
  let tone = '';
  if (state.loading) { text = 'Loading tracks…'; tone = 'is-loading'; }
  else if (state.searching) { text = 'Searching all music…'; tone = 'is-loading'; }
  else if (state.error) { text = state.error; tone = 'is-error'; }
  else if (state.notice) { text = state.notice; tone = 'is-notice'; }
  statusMessage.textContent = text;
  statusMessage.className = `status ${tone}`;
}

function trackCard(track) {
  const current = isCurrent(track.id) && state.queueSource === 'results';
  const playing = current && state.isPlaying;
  const saved = isFavorite(track.id);
  return `
    <article class="card ${current ? 'is-current' : ''} ${playing ? 'is-playing' : ''}">
      <div class="card-art">
        ${coverHTML(track.artwork, 'cover')}
        <span class="src-badge ${playsInFull(track) ? 'full' : 'preview'}">${
          !track.isPreview ? 'Full song' : playsInFull(track) ? 'Full via YouTube' : '30s preview'}</span>
        ${playing ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
      </div>
      <div class="card-body">
        <div class="card-text">
          <h3 title="${escapeHTML(track.title)}">${escapeHTML(track.title)}</h3>
          <p title="${escapeHTML(track.artist)}">${escapeHTML(track.artist)}</p>
        </div>
        <button type="button" class="play-btn" data-action="play" data-id="${escapeHTML(track.id)}"
                aria-label="${playing ? 'Pause' : 'Play'} ${escapeHTML(track.title)}" aria-pressed="${playing}">
          ${icon(playing ? 'pause' : 'play')}
        </button>
        <button type="button" class="heart-btn ${saved ? 'saved' : ''}" data-action="favorite" data-id="${escapeHTML(track.id)}"
                aria-label="${saved ? 'Saved to playlist' : 'Save ' + escapeHTML(track.title) + ' to playlist'}" ${saved ? 'disabled' : ''}>
          ${icon('heart')}
        </button>
      </div>
    </article>`;
}

function renderResults() {
  resultsTitle.textContent = state.query.trim()
    ? `Results for “${state.query.trim()}”`
    : getFilter(state.filter).label;
  const tracks = visibleTracks();

  const resultsPlaying = state.queueSource === 'results' && state.isPlaying;
  playAllBtn.textContent = resultsPlaying ? '❚❚ Pause' : '▶ Play all';
  playAllBtn.disabled = state.loading || Boolean(state.error) || tracks.length === 0;

  if (state.loading) {
    resultsGrid.innerHTML = Array.from({ length: 8 }, () => `
      <div class="card skeleton" aria-hidden="true">
        <div class="card-art"></div>
        <div class="card-body"><div class="sk-lines"><i></i><i></i></div></div>
      </div>`).join('');
    return;
  }

  if (state.error) {
    resultsGrid.innerHTML = `
      <div class="empty">
        <p class="empty-title">The music stopped.</p>
        <p>${escapeHTML(state.error)}</p>
        <button type="button" class="retry-btn" data-action="retry">Try again</button>
      </div>`;
    return;
  }

  if (tracks.length === 0) {
    const q = state.query.trim();
    let message = 'Try another mood or region.';
    if (q && state.searching) message = `Searching all music for “${escapeHTML(q)}”…`;
    else if (q && state.globalQuery === normalizeQuery(q)) message = `No songs found for “${escapeHTML(q)}”. Try another name or spelling.`;
    else if (q && q.length < 2) message = 'Keep typing to search all music.';
    else if (q) message = `Searching all music for “${escapeHTML(q)}”…`;

    resultsGrid.innerHTML = `
      <div class="empty">
        <p class="empty-title">${message.includes('Searching') ? '🔎 Searching…' : 'No tracks found'}</p>
        <p>${message}</p>
      </div>`;
    return;
  }

  resultsGrid.innerHTML = tracks.map(trackCard).join('');
}

function renderFavorites() {
  favCounter.textContent = state.favorites.length;

  const playlistPlaying = state.queueSource === 'favorites' && state.isPlaying;
  playPlaylistBtn.textContent = playlistPlaying ? '❚❚ Pause my playlist' : '▶ Play my playlist';
  playPlaylistBtn.disabled = state.favorites.length === 0;

  if (state.favorites.length === 0) {
    favoritesList.innerHTML = `
      <p class="fav-empty">No saved tracks yet.<br>Tap the ♡ on a track to save it here.</p>`;
    return;
  }

  favoritesList.innerHTML = state.favorites.map(track => {
    const current = isCurrent(track.id) && state.queueSource === 'favorites';
    const playing = current && state.isPlaying;
    return `
      <div class="fav-item ${current ? 'is-current' : ''}">
        <button type="button" class="fav-play" data-action="play-favorite" data-id="${escapeHTML(track.id)}"
                aria-label="${playing ? 'Pause' : 'Play'} ${escapeHTML(track.title)}">
          ${coverHTML(track.thumb || track.artwork, 'fav-thumb')}
          <span class="fav-play-icon">${icon(playing ? 'pause' : 'play')}</span>
        </button>
        <div class="fav-text">
          <strong title="${escapeHTML(track.title)}">${escapeHTML(track.title)}</strong>
          <span title="${escapeHTML(track.artist)}">${playing ? 'Playing · ' : ''}${escapeHTML(track.artist)}</span>
        </div>
        ${track.link ? `
        <a class="link-btn" href="${escapeHTML(track.link)}" target="_blank" rel="noopener"
           aria-label="${linkLabel(track)}: ${escapeHTML(track.title)}" title="${linkLabel(track)}">${icon('external')}</a>` : ''}
        <button type="button" class="remove-btn" data-action="remove" data-id="${escapeHTML(track.id)}"
                aria-label="Remove ${escapeHTML(track.title)} from playlist">${icon('close')}</button>
      </div>`;
  }).join('');
}

function renderPlayer() {
  const track = currentTrack();
  const hasTrack = Boolean(track);

  npArt.innerHTML = hasTrack && (track.thumb || track.artwork)
    ? `<img src="${escapeHTML(track.thumb || track.artwork)}" alt="">`
    : '♪';
  npTitle.textContent = hasTrack ? track.title : 'Nothing playing';
  let mode = '';
  if (hasTrack && state.findingVideo) mode = ' · finding full song…';
  else if (hasTrack && state.engine === 'youtube') mode = ' · full song (YouTube)';
  else if (hasTrack && track.isPreview) mode = ' · 30s preview';
  npArtist.textContent = hasTrack ? `${track.artist}${mode}` : 'Pick a track to start';

  // The YouTube video stays visible while it plays (YouTube does not allow hidden players)
  videoDock.hidden = !(hasTrack && state.engine === 'youtube');

  // "Full songs" switch appears only when a YouTube key is set
  fullToggle.hidden = !YOUTUBE_API_KEY;
  fullToggle.classList.toggle('active', state.fullSongs);
  fullToggle.setAttribute('aria-pressed', state.fullSongs);
  fullToggle.textContent = state.fullSongs ? 'Full songs: On' : 'Full songs: Off';

  npLink.hidden = !(hasTrack && track.link);
  if (hasTrack && track.link) {
    npLink.href = track.link;
    npLink.title = linkLabel(track);
    npLink.setAttribute('aria-label', linkLabel(track));
  }

  const saved = hasTrack && isFavorite(track.id);
  npLike.hidden = !hasTrack;
  npLike.innerHTML = icon('heart');
  npLike.classList.toggle('saved', saved);
  npLike.disabled = saved;
  npLike.setAttribute('aria-label', saved ? 'Saved to playlist' : 'Save current track to playlist');

  btnPlay.innerHTML = icon(state.isPlaying ? 'pause' : 'play');
  btnPlay.setAttribute('aria-label', state.isPlaying ? 'Pause' : 'Play');
  btnPrev.innerHTML = icon('prev');
  btnNext.innerHTML = icon('next');
  btnShuffle.innerHTML = icon('shuffle');
  btnRepeat.innerHTML = icon(state.repeat === 'one' ? 'repeatOne' : 'repeat');

  btnShuffle.classList.toggle('active', state.shuffle);
  btnShuffle.setAttribute('aria-pressed', state.shuffle);
  btnRepeat.classList.toggle('active', state.repeat !== 'off');
  btnRepeat.setAttribute('aria-label', `Repeat: ${state.repeat}`);
  btnPrev.disabled = btnNext.disabled = seekInput.disabled = !hasTrack;

  volumeInput.value = state.volume;
  volumeInput.style.setProperty('--fill', `${state.volume * 100}%`);
  document.title = hasTrack && state.isPlaying
    ? `${track.title} · ${track.artist}`
    : 'MoodTune: Pick a mood. Press play. Feel it.';
}

function render() {
  renderFilters();
  renderStatus();
  renderResults();
  renderFavorites();
  renderPlayer();
}

// The progress bar changes many times per second, so it updates directly
// from the active player instead of re-running render().
function updateProgress() {
  const duration = getDuration();
  const position = getPosition();
  const percent = duration ? Math.min(100, (position / duration) * 100) : 0;
  seekInput.value = percent;
  seekInput.style.setProperty('--fill', `${percent}%`);
  timeCurrent.textContent = formatTime(position);
  timeTotal.textContent = formatTime(duration);
}

// ---------- 10. Events (one delegated click listener) & init ----------
function handleClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target || !app.contains(target) || target.disabled) return;
  const id = target.dataset.id;

  switch (target.dataset.action) {
    case 'filter':        selectFilter(id); break;
    case 'play':          playTrack('results', id); break;
    case 'play-favorite': playTrack('favorites', id); break;
    case 'favorite':      addFavorite(id); break;
    case 'remove':        removeFavorite(id); break;
    case 'retry':         fetchTracks(); break;
    case 'play-all':      playList('results'); break;
    case 'play-playlist': playList('favorites'); break;
    case 'toggle':        togglePlayPause(); break;
    case 'next':          playNext(false); break;
    case 'prev':          playPrevious(); break;
    case 'shuffle':       toggleShuffle(); break;
    case 'repeat':        cycleRepeat(); break;
    case 'like-current':  if (currentTrack()) addFavorite(currentTrack().id); break;
    case 'full-songs':    toggleFullSongs(); break;
  }
}

function setupEventListeners() {
  // One delegated click listener on the shared parent container
  app.addEventListener('click', handleClick);

  // Live filter: the input sits outside the re-rendered areas, so it keeps focus
  searchInput.addEventListener('input', handleSearchInput);

  // Enter = search all music straight away
  searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    clearTimeout(searchTimer);
    const q = normalizeQuery(searchInput.value);
    if (q.length >= 2) searchAllMusic(q);
  });

  // Sliders use 'input' events (they are not clicks)
  seekInput.addEventListener('input', () => {
    const duration = getDuration();
    if (duration) seekTo((seekInput.value / 100) * duration);
  });

  volumeInput.addEventListener('input', () => {
    state.volume = Number(volumeInput.value);
    player.volume = state.volume;
    if (ytPlayer) ytPlayer.setVolume(Math.round(state.volume * 100));
    volumeInput.style.setProperty('--fill', `${state.volume * 100}%`);
  });
  volumeInput.addEventListener('change', saveSettings);

  // Audio events: auto-advance, progress, failures (only when the audio player is active)
  player.addEventListener('ended', () => { if (state.engine === 'audio') playNext(true); });
  player.addEventListener('timeupdate', () => { if (state.engine === 'audio') updateProgress(); });
  player.addEventListener('loadedmetadata', () => { if (state.engine === 'audio') updateProgress(); });
  player.addEventListener('playing', () => { state.failedInARow = 0; });
  player.addEventListener('error', () => {
    if (!currentTrack() || state.engine !== 'audio' || !player.getAttribute('src')) return;
    state.failedInARow++;
    if (state.failedInARow >= state.queue.length) {
      state.notice = 'These tracks are unavailable right now.';
      pause();
      return;
    }
    state.notice = 'A track was unavailable, so it was skipped.';
    playNext(true);
  });

  // Space bar = play/pause (unless typing or focused on a button)
  document.addEventListener('keydown', (event) => {
    const tag = document.activeElement.tagName;
    if (event.code === 'Space' && tag !== 'INPUT' && tag !== 'BUTTON') {
      event.preventDefault();
      togglePlayPause();
    }
  });

  // Headphone / lock-screen media keys
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', resume);
    navigator.mediaSession.setActionHandler('pause', pause);
    navigator.mediaSession.setActionHandler('nexttrack', () => playNext(false));
    navigator.mediaSession.setActionHandler('previoustrack', playPrevious);
  }

  // The YouTube player has no 'timeupdate' event, so poll its position twice a second
  setInterval(() => { if (state.engine === 'youtube' && ytPlayer) updateProgress(); }, 500);
}

function init() {
  setupEventListeners();  // 1. wire up events
  loadFavorites();        // 2. rehydrate favorites from localStorage
  loadSettings();         //    (and player settings: filter, shuffle, repeat, volume, full songs)
  loadYouTubeCache();     //    (and saved YouTube matches)
  player.volume = state.volume;
  render();               // 3. show saved favorites immediately
  fetchTracks();          // 4. fetch live tracks
}

init();
