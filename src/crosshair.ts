// Свой прицел поверх карты: двигается синхронно с мышью, без ожидания кадра
const STYLE = `
.obs-x { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 9999;
  pointer-events: none; opacity: 0; will-change: transform; }
.obs-x-ring { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.75);
  box-shadow: 0 0 0 6px rgba(255,255,255,0.06), inset 0 0 12px rgba(255,255,255,0.15); }
.obs-x-ring::before, .obs-x-ring::after { content: ""; position: absolute; background: rgba(255,255,255,0.75); }
.obs-x-ring::before { left: 21px; top: -8px; width: 1px; height: 60px; }
.obs-x-ring::after { top: 21px; left: -8px; height: 1px; width: 60px; }
.obs-x-dot { position: absolute; left: -2.5px; top: -2.5px; width: 5px; height: 5px; border-radius: 50%;
  background: #fff; box-shadow: 0 0 8px #fff; }
.mapview, .mapview * { cursor: none !important; }
`

export function installCrosshair() {
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.appendChild(style)

  const el = document.createElement('div')
  el.className = 'obs-x'
  el.innerHTML = '<div class="obs-x-ring"></div><div class="obs-x-dot"></div>'
  document.body.appendChild(el)

  window.addEventListener(
    'mousemove',
    (e) => {
      el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
      const onMap = !!(e.target as Element | null)?.closest?.('.mapview')
      el.style.opacity = onMap ? '1' : '0'
    },
    { passive: true }
  )
  document.addEventListener('mouseleave', () => { el.style.opacity = '0' })
}
