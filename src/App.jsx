import { useState, useEffect, useRef, useCallback } from "react";
import "./App.css";

const PROXY = "https://corsproxy.io/?";
const DEEZER = "https://api.deezer.com";

const GENRES = [
  { id: 132, name: "Pop" },
  { id: 116, name: "Rap / Hip-Hop" },
  { id: 152, name: "Rock" },
  { id: 113, name: "Dance" },
  { id: 165, name: "R&B" },
  { id: 106, name: "Electro" },
];

function formatTime(sec) {
  if (!sec || isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function App() {
  const [tracks, setTracks] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [current, setCurrent] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [activeGenre, setActiveGenre] = useState(null);
  const [loading, setLoading] = useState(false);
  const [queue, setQueue] = useState([]);
  const [queueIdx, setQueueIdx] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [liked, setLiked] = useState(new Set());
  const [view, setView] = useState("home"); // home | search | liked
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const audioRef = useRef(null);
  const progressRef = useRef(null);

  // Fetch chart/genre tracks
  const fetchTracks = useCallback(async (genreId = null) => {
    setLoading(true);
    try {
      const url = genreId
        ? `${DEEZER}/chart/${genreId}/tracks?limit=30`
        : `${DEEZER}/chart/0/tracks?limit=30`;
      const res = await fetch(PROXY + encodeURIComponent(url));
      const data = await res.json();
      const list = (data.data || []).filter((t) => t.preview);
      setTracks(list);
      setQueue(list);
      if (!genreId) setFeatured(list.slice(0, 5));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, []);

  // Search
  const doSearch = useCallback(async (q) => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const url = `${DEEZER}/search?q=${encodeURIComponent(q)}&limit=40`;
      const res = await fetch(PROXY + encodeURIComponent(url));
      const data = await res.json();
      const list = (data.data || []).filter((t) => t.preview);
      setTracks(list);
      setQueue(list);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchTracks();
  }, [fetchTracks]);

  useEffect(() => {
    if (query) doSearch(query);
    else if (activeGenre) fetchTracks(activeGenre);
    else fetchTracks();
  }, [query, activeGenre]);

  // Audio controls
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    audio.src = current.preview;
    audio.volume = volume;
    audio.play().then(() => setIsPlaying(true)).catch(() => {});
  }, [current]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setProgress(audio.currentTime);
    setDuration(audio.duration || 30);
  };

  const handleEnded = () => {
    if (repeat) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    } else {
      playNext();
    }
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    if (isPlaying) { audio.pause(); setIsPlaying(false); }
    else { audio.play(); setIsPlaying(true); }
  };

  const playTrack = (track) => {
    const idx = queue.findIndex((t) => t.id === track.id);
    setQueueIdx(idx >= 0 ? idx : 0);
    setCurrent(track);
  };

  const playNext = () => {
    if (!queue.length) return;
    let nextIdx;
    if (shuffle) nextIdx = Math.floor(Math.random() * queue.length);
    else nextIdx = (queueIdx + 1) % queue.length;
    setQueueIdx(nextIdx);
    setCurrent(queue[nextIdx]);
  };

  const playPrev = () => {
    if (!queue.length) return;
    const prevIdx = (queueIdx - 1 + queue.length) % queue.length;
    setQueueIdx(prevIdx);
    setCurrent(queue[prevIdx]);
  };

  const seekTo = (e) => {
    const bar = progressRef.current;
    if (!bar || !audioRef.current) return;
    const rect = bar.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const newTime = ratio * (audioRef.current.duration || 30);
    audioRef.current.currentTime = newTime;
    setProgress(newTime);
  };

  const toggleLike = (id) => {
    setLiked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const likedTracks = tracks.filter((t) => liked.has(t.id));

  const handleSearch = (e) => {
    e.preventDefault();
    setQuery(search);
    setActiveGenre(null);
    setView("search");
  };

  const selectGenre = (id) => {
    setActiveGenre(id);
    setQuery("");
    setSearch("");
    setView("home");
  };

  const displayTracks = view === "liked" ? likedTracks : tracks;

  return (
    <div className="app">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onLoadedMetadata={handleTimeUpdate}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="logo">
          <span className="logo-icon">♪</span>
          <span className="logo-text">Wavify</span>
        </div>
        <nav className="nav">
          <button className={`nav-btn ${view === "home" ? "active" : ""}`}
            onClick={() => { setView("home"); setQuery(""); setActiveGenre(null); setSidebarOpen(false); }}>
            <span>⌂</span> Home
          </button>
          <button className={`nav-btn ${view === "search" ? "active" : ""}`}
            onClick={() => { setView("search"); setSidebarOpen(false); }}>
            <span>⌕</span> Search
          </button>
          <button className={`nav-btn ${view === "liked" ? "active" : ""}`}
            onClick={() => { setView("liked"); setSidebarOpen(false); }}>
            <span>♥</span> Liked Songs
            {liked.size > 0 && <span className="badge">{liked.size}</span>}
          </button>
        </nav>
        <div className="genre-section">
          <p className="section-label">Genres</p>
          {GENRES.map((g) => (
            <button key={g.id}
              className={`genre-btn ${activeGenre === g.id ? "active" : ""}`}
              onClick={() => selectGenre(g.id)}>
              {g.name}
            </button>
          ))}
        </div>
      </aside>

      {sidebarOpen && <div className="overlay" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <main className="main">
        {/* Top Bar */}
        <header className="topbar">
          <button className="menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
          <form onSubmit={handleSearch} className="search-form">
            <input
              className="search-input"
              type="text"
              placeholder="Search songs, artists..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="search-btn">⌕</button>
          </form>
        </header>

        <div className="content">
          {/* Featured Banner */}
          {view === "home" && !activeGenre && !query && featured.length > 0 && (
            <section className="featured">
              <h2 className="section-title">🔥 Trending Now</h2>
              <div className="featured-grid">
                {featured.map((t) => (
                  <div key={t.id} className={`featured-card ${current?.id === t.id ? "playing" : ""}`}
                    onClick={() => playTrack(t)}>
                    <img src={t.album?.cover_medium} alt={t.title} className="featured-img" />
                    <div className="featured-info">
                      <p className="featured-title">{t.title}</p>
                      <p className="featured-artist">{t.artist?.name}</p>
                    </div>
                    {current?.id === t.id && isPlaying && (
                      <div className="playing-bars">
                        <span /><span /><span /><span />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Track List */}
          <section className="tracklist-section">
            <h2 className="section-title">
              {view === "liked" ? "♥ Liked Songs" :
               query ? `Results for "${query}"` :
               activeGenre ? GENRES.find(g => g.id === activeGenre)?.name :
               "Top Charts"}
            </h2>

            {loading && (
              <div className="loading">
                <div className="spinner" />
                <p>Loading tracks...</p>
              </div>
            )}

            {!loading && displayTracks.length === 0 && (
              <div className="empty">
                <p>{view === "liked" ? "No liked songs yet. Heart some tracks!" : "No tracks found."}</p>
              </div>
            )}

            <div className="tracklist">
              {displayTracks.map((t, i) => (
                <div key={t.id}
                  className={`track-row ${current?.id === t.id ? "active" : ""}`}
                  onClick={() => playTrack(t)}>
                  <span className="track-num">
                    {current?.id === t.id && isPlaying
                      ? <span className="mini-bars"><span /><span /><span /></span>
                      : i + 1}
                  </span>
                  <img src={t.album?.cover_small} alt="" className="track-thumb" />
                  <div className="track-info">
                    <p className="track-title">{t.title}</p>
                    <p className="track-artist">{t.artist?.name} · {t.album?.title}</p>
                  </div>
                  <span className="track-duration">{formatTime(t.duration)}</span>
                  <button className={`like-btn ${liked.has(t.id) ? "liked" : ""}`}
                    onClick={(e) => { e.stopPropagation(); toggleLike(t.id); }}>
                    {liked.has(t.id) ? "♥" : "♡"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Player Bar */}
      {current && (
        <footer className="player">
          <div className="player-track">
            <img src={current.album?.cover_small} alt="" className="player-thumb" />
            <div>
              <p className="player-title">{current.title}</p>
              <p className="player-artist">{current.artist?.name}</p>
            </div>
            <button className={`like-btn ${liked.has(current.id) ? "liked" : ""}`}
              onClick={() => toggleLike(current.id)}>
              {liked.has(current.id) ? "♥" : "♡"}
            </button>
          </div>

          <div className="player-center">
            <div className="player-controls">
              <button className={`ctrl-btn ${shuffle ? "active" : ""}`} onClick={() => setShuffle(!shuffle)} title="Shuffle">⇄</button>
              <button className="ctrl-btn" onClick={playPrev}>⏮</button>
              <button className="play-btn" onClick={togglePlay}>
                {isPlaying ? "⏸" : "▶"}
              </button>
              <button className="ctrl-btn" onClick={playNext}>⏭</button>
              <button className={`ctrl-btn ${repeat ? "active" : ""}`} onClick={() => setRepeat(!repeat)} title="Repeat">↺</button>
            </div>
            <div className="progress-row">
              <span className="time">{formatTime(progress)}</span>
              <div className="progress-bar" ref={progressRef} onClick={seekTo}>
                <div className="progress-fill" style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }} />
                <div className="progress-thumb" style={{ left: `${duration ? (progress / duration) * 100 : 0}%` }} />
              </div>
              <span className="time">{formatTime(duration)}</span>
            </div>
          </div>

          <div className="player-right">
            <span className="vol-icon">🔊</span>
            <input type="range" min="0" max="1" step="0.01"
              value={volume} onChange={(e) => setVolume(Number(e.target.value))}
              className="volume-slider" />
          </div>
        </footer>
      )}
    </div>
  );
}
