src/App.tsx
import React, { useEffect, useState } from "react";

const MODULES = [
  "01 COMMAND CENTER",
  "02 LIVE MAP",
  "03 AIR TRAFFIC",
  "04 MARITIME",
  "05 LAND TRANSPORT",
  "06 WEATHER",
  "07 SATELLITE",
  "08 NATURAL EVENTS",
  "09 WORLD EVENTS",
  "10 CITY INTELLIGENCE",
  "11 TIME MACHINE",
  "12 INVESTIGATION",
  "13 DOSSIER",
  "14 WATCHLIST",
  "15 DATA VAULT",
  "16 REPORTS",
  "17 AI ASSISTANT",
  "18 SYSTEM SETTINGS",
];

export default function App() {
  const [activeModule, setActiveModule] = useState(MODULES[0]);
  const [query, setQuery] = useState("");
  const [utc, setUtc] = useState("");
  const [lastSync, setLastSync] = useState("NEVER");
  const [menuOpen, setMenuOpen] = useState(true);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setUtc(now.toISOString().slice(11, 19) + " UTC");
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const handleUpdate = () => {
    const now = new Date();
    setLastSync(now.toISOString().slice(11, 19) + " UTC");
  };

  return (
    <div className="obsidian-root">
      <header className="topbar">
        <div className="brand-group">
          <button className="icon-btn" onClick={() => setMenuOpen((v) => !v)}>
            ≡
          </button>
          <div>
            <div className="brand-title">OBSIDIAN</div>
            <div className="brand-sub">EARTH INTELLIGENCE</div>
          </div>
        </div>

        <input
          className="search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search city, coordinates, vessel, event..."
        />

        <button className="sync-btn" onClick={handleUpdate}>
          ↻ UPDATE DATA
        </button>
      </header>

      <div className="workspace">
        {menuOpen && (
          <aside className="sidebar">
            {MODULES.map((mod) => (
              <button
                key={mod}
                className={`nav-item ${activeModule === mod ? "active" : ""}`}
                onClick={() => setActiveModule(mod)}
              >
                {mod}
              </button>
            ))}
          </aside>
        )}

        <main className="center-panel">
          <div className="status-strip">
            <span>{utc}</span>
            <span>● SOURCES: 0 · LAST SYNC: {lastSync}</span>
          </div>

          <div className="viewport-box">
            <div className="viewport-corners">
              <span>VIEWPORT</span>
              <span>STANDBY</span>
            </div>

            <div className="phase-card">
              <div className="phase-kicker">SYSTEM STATUS</div>
              <h1>PHASE 1 — FOUNDATION READY</h1>
              <p>
                Active module: <strong>{activeModule}</strong>. No external sources
                are attached, so no data is shown.
              </p>
            </div>

            <div className="viewport-footer">
              <span>LAT — / LON —</span>
              <span>NO SIGNAL</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
