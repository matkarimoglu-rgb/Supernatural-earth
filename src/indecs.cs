:root {
  --bg: #12151a;
  --glass: rgba(190, 198, 208, 0.07);
  --line: rgba(200, 208, 218, 0.2);
  --text: #dde2e9;
  --dim: #8a929d;
  --accent: #8fdcff;
}
* { box-sizing: border-box; margin: 0; }
html, body, #root { height: 100%; }
body {
  background: radial-gradient(circle at 30% 15%, #262c35, var(--bg) 70%);
  color: var(--text);
  font-family: Inter, system-ui, sans-serif;
}
.app {
  height: 100%;
  display: grid;
  gap: 12px;
  padding: 12px;
  grid-template-columns: 220px 1fr 280px;
  grid-template-rows: 56px 1fr;
  grid-template-areas: "top top top" "side map info";
}
.glass {
  background: var(--glass);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 0 24px rgba(143, 220, 255, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.top { grid-area: top; display: flex; align-items: center; gap: 16px; padding: 0 16px; }
.logo { letter-spacing: 0.3em; font-weight: 600; color: var(--accent); }
.search {
  flex: 1; background: rgba(0, 0, 0, 0.25); border: 1px solid var(--line);
  border-radius: 10px; color: var(--text); padding: 8px 12px; outline: none;
}
.utc { color: var(--dim); font-variant-numeric: tabular-nums; }
.btn {
  background: transparent; color: var(--accent); border: 1px solid var(--accent);
  border-radius: 10px; padding: 8px 14px; cursor: pointer;
}
.side { grid-area: side; padding: 8px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.nav {
  text-align: left; background: none; border: 0; color: var(--dim);
  padding: 9px 12px; border-radius: 8px; font-size: 12px; letter-spacing: 0.08em; cursor: pointer;
}
.nav:hover { color: var(--text); background: rgba(255, 255, 255, 0.05); }
.nav.on { color: var(--accent); background: rgba(143, 220, 255, 0.1); }
.map { grid-area: map; position: relative; overflow: hidden; display: grid; place-items: center; }
.grid {
  position: absolute; inset: 0; opacity: 0.35;
  background-image:
    linear-gradient(var(--line) 1px, transparent 1px),
    linear-gradient(90deg, var(--line) 1px, transparent 1px);
  background-size: 48px 48px;
}
.center { position: relative; text-align: center; padding: 20px; }
.center h1 { font-weight: 300; letter-spacing: 0.25em; }
.center p, .dim { color: var(--dim); margin-top: 8px; font-size: 14px; }
.info { grid-area: info; padding: 16px; }
.info h2 { font-size: 13px; letter-spacing: 0.15em; color: var(--accent); margin-bottom: 10px; }

@media (max-width: 800px) {
  .app {
    grid-template-columns: 1fr;
    grid-template-rows: 56px 1fr auto auto;
    grid-template-areas: "top" "map" "info" "side";
  }
  .side { flex-direction: row; overflow-x: auto; overflow-y: hidden; }
  .nav { white-space: nowrap; }
}