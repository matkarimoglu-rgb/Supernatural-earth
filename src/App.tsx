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

export default function App() {
  const [activeModule, setActiveModule] = useState(MODULES[0]);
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
    setLastSync(new Date().toISOString().slice(11, 19) + " UTC");
  };

  return (
    <main style={{
      minHeight: "100vh",
      background: "#0d0f12",
      color: "#e2e8f0",
      display: "flex",
      fontFamily: "monospace",
      overflow: "hidden"
    }}>
      {/* Левая панель навигации */}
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
          <span>SYS // MAIN</span>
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
        {/* Заголовок и телеметрия */}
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
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>SYSTEM // HUD // v4.2</span>
          </div>

          <div style={{ textAlign: "right", fontSize: "0.80rem" }}>
            <div>UTC: {utc}</div>
            <button
              onClick={handleUpdate}
              style={{
                background: "rgba(59, 130, 246, 0.1)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                color: "#60a5fa",
                padding: "4px 8px",
                borderRadius: "4px",
                cursor: "pointer",
                marginTop: "4px"
              }}
            >
              SOURCES: LAST SYNC ({lastSync})
            </button>
          </div>
        </header>

        {/* Стеклянные панели */}
        <div style={{
          background: "rgba(20, 24, 31, 0.4)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "12px",
          padding: "24px",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          gap: "12px"
        }}>
          <h2 style={{ fontSize: "1rem", color: "#94a3b8", letterSpacing: "0.1em" }}>
            STATUS ACTIVE
          </h2>
          <p style={{ margin: 0, color: "#64748b" }}>
            Active module: <strong>{activeModule}</strong>. No external sources are attached, so no data is shown.
          </p>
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
          <span>LAT -- / LON --</span>
          <span style={{ color: "#38bdf8" }}>NO SIGNAL</span>
        </footer>
      </section>
    </main>
  );
}
