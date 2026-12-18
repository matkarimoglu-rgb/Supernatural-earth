import React, { useState, useEffect } from "react";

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
  "18 SYSTEM SETTINGS"
];

const SECTORS = [
  { id: "AIR", label: "AIR TRAFFIC // SECTOR A-1", status: "ONLINE", count: "14 FLIGHTS" },
  { id: "LAND", label: "GROUND TRANSPORT // SECTOR G-4", status: "ACTIVE", count: "82 UNITS" },
  { id: "TRAIN", label: "RAIL GRID // SECTOR R-2", status: "SYNCED", count: "18 TRAINS" },
  { id: "SEA", label: "MARITIME // SECTOR M-8", status: "ONLINE", count: "09 VESSELS" },
];

export default function App() {
  const [activeModule, setActiveModule] = useState(MODULES[1]);
  const [activeSector, setActiveSector] = useState(SECTORS[0].id);
  const [utc, setUtc] = useState("");
  const [trafficLights, setTrafficLights] = useState("RED // HOLD");
  const [activeCam, setActiveCam] = useState("CAM-04 // TASHKENT HUB");

  useEffect(() => {
    const tick = () => {
      setUtc(new Date().toISOString().slice(11, 19) + " UTC");
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <main style={{
      minHeight: "100vh",
      background: "#0d0f12",
      color: "#e2e8f0",
      display: "flex",
      fontFamily: "monospace",
      overflow: "hidden"
    }}>
      {/* Левая панель */}
      <aside style={{
        width: "280px",
        background: "rgba(20, 24, 31, 0.65)",
        backdropFilter: "blur(12px)",
        borderRight: "1px solid rgba(255, 255, 255, 0.08)",
        display: "flex",
        flexDirection: "column",
        padding: "16px"
      }}>
        <div style={{
          fontSize: "0.8rem",
          color: "#94a3b8",
          letterSpacing: "0.2em",
          marginBottom: "16px",
          display: "flex",
          justifyContent: "space-between"
        }}>
          <span>SYS // JARVIS</span>
          <span style={{ color: "#10b981" }}>ONLINE</span>
        </div>

        <nav style={{ flex: 1, overflowY: "auto" }}>
          {MODULES.map((m) => (
            <button
              key={m}
              onClick={() => setActiveModule(m)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "10px 12px",
                margin: "4px 0",
                background: activeModule === m 
                  ? "rgba(59, 130, 246, 0.15)" 
                  : "transparent",
                border: activeModule === m 
                  ? "1px solid rgba(59, 130, 246, 0.4)" 
                  : "1px solid transparent",
                borderRadius: "8px",
                color: activeModule === m ? "#60a5fa" : "#94a3b8",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
              {m}
            </button>
          ))}
        </nav>
      </aside>

      {/* Основная рабочая область */}
      <section style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        padding: "24px",
        gap: "16px",
        background: "radial-gradient(ellipse at top, rgba(20, 24, 31, 0.5) 0%, transparent 70%)"
      }}>
        {/* Заголовок */}
        <header style={{
          background: "rgba(20, 24, 31, 0.5)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "12px",
          padding: "16px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.2rem", letterSpacing: "0.1em", color: "#f8fafc" }}>
              {activeModule}
            </h1>
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>HUD // TELEMETRY // v4.2</span>
          </div>

          <div style={{ textAlign: "right", fontSize: "0.80rem" }}>
            <div>UTC: {utc}</div>
          </div>
        </header>

        {/* Секторальная панель (Авиа, Поезда, Транспорт...) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" }}>
          {SECTORS.map((sector) => (
            <button
              key={sector.id}
              onClick={() => setActiveSector(sector.id)}
              style={{
                background: activeSector === sector.id 
                  ? "rgba(59, 130, 246, 0.15)" 
                  : "rgba(20, 24, 31, 0.4)",
                backdropFilter: "blur(10px)",
                border: activeSector === sector.id 
                  ? "1px solid rgba(59, 130, 246, 0.4)" 
                  : "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "10px",
                padding: "12px",
                textAlign: "left",
                cursor: "pointer"
              }}
            >
              <div style={{ fontSize: "0.65rem", color: "#94a3b8", letterSpacing: "0.1em" }}>{sector.label}</div>
              <div style={{ margin: "4px 0", color: "#f8fafc" }}>{sector.count}</div>
              <div style={{ fontSize: "0.7rem", color: "#10b981" }}>{sector.status}</div>
            </button>
          ))}
        </div>

        {/* Картографическое окно */}
        <div style={{
          background: "rgba(13, 15, 18, 0.7)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "12px",
          padding: "24px",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          position: "relative",
          overflow: "hidden"
        }}>
          <div style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle at center, transparent 30%, rgba(59, 130, 246, 0.05) 100%)",
            pointerEvents: "none"
          }} />

          <h2 style={{ fontSize: "1.2rem", color: "#94a3b8", letterSpacing: "0.15em", zIndex: 1 }}>
            MAP // SECTOR: {activeSector}
          </h2>
          <p style={{ margin: "8px 0 0", color: "#64748b", fontSize: "0.9rem", zIndex: 1 }}>
            Telemetry synced. Live vector tracking active.
          </p>

          <div style={{
            marginTop: "16px",
            display: "flex",
            gap: "12px",
            zIndex: 1,
            fontSize: "0.75rem"
          }}>
            <span style={{ padding: "4px 8px", background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.3)", color: "#f87171", borderRadius: "6px" }}>
              TRAFFICS: {trafficLights}
            </span>
            <span style={{ padding: "4px 8px", background: "rgba(59, 130, 246, 0.15)", border: "1px solid rgba(59, 130, 246, 0.3)", color: "#60a5fa", borderRadius: "6px" }}>
              {activeCam}
            </span>
          </div>
        </div>

        {/* Нижний статус-бар */}
        <footer style={{
          background: "rgba(13, 15, 18, 0.6)",
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
          padding: "12px 20px",
          display: "flex",
          justifyContent: "space-between",
          fontSize: "0.75rem",
          color: "#94a3b8"
        }}>
          <span>SYS // SECTOR SYNCED</span>
          <span style={{ color: "#38bdf8" }}>ACTIVE</span>
        </footer>
      </section>
    </main>
  );
}
