import React, useState, useEffect from "react";

export default function App() {
  const [activeModule, setActiveModule] = useState("02 LIVE MAP");
  const [utc, setUtc] = useState("");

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
          <span>SYS // MAIN</span>
          <span style={{ color: "#10b981" }}>ONLINE</span>
        </div>

        <nav style={{ flex: 1, overflowY: "auto" }}>
          {[
            "01 COMMAND CENTER",
            "02 LIVE MAP",
            "03 AIR TRAFFIC",
            "04 MARITIME",
            "06 WEATHER",
            "17 AI ASSISTANT"
          ].map((m) => (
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

      {/* Рабочая область */}
      <section style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        padding: "24px",
        gap: "16px",
        background: "radial-gradient(ellipse at top, rgba(20, 24, 31, 0.5) 0%, transparent 70%)"
      }}>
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

        {/* Модуль карты */}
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
          
          <h2 style={{ fontSize: "1.1rem", color: "#94a3b8", letterSpacing: "0.15em", zIndex: 1 }}>
            MAP // GLOBAL MESH
          </h2>
          <p style={{ margin: "8px 0 0", color: "#64748b", fontSize: "0.9rem", zIndex: 1 }}>
            Grid coordinates: 41.2995° N, 69.2401° E (Tashkent sector)
          </p>
        </div>
      </section>
    </main>
  );
}
