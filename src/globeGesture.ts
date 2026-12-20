import maplibregl from 'maplibre-gl'

// Вращение глобуса одним пальцем или мышью. Работает только при отдалении.
// Когда карта приближена, перетаскивание делает сама MapLibre.
export function attachGlobeGesture(
  el: HTMLElement,
  map: maplibregl.Map,
  isGlobe: () => boolean,
  onTravel: (px: number) => void
) {
  let id: number | null = null
  let lx = 0
  let ly = 0
  let travel = 0

  const ok = () => isGlobe() && map.getZoom() < 3.5

  const down = (e: PointerEvent) => {
    if (!ok() || id !== null) return
    id = e.pointerId
    lx = e.clientX
    ly = e.clientY
    travel = 0
    try { el.setPointerCapture(id) } catch {}
  }

  const move = (e: PointerEvent) => {
    if (e.pointerId !== id || !ok()) return
    const dx = e.clientX - lx
    const dy = e.clientY - ly
    lx = e.clientX
    ly = e.clientY
    travel += Math.abs(dx) + Math.abs(dy)
    onTravel(travel)
    if (travel < 2) return
    const c = map.getCenter()
    const k = 360 / (512 * Math.pow(2, map.getZoom()))
    const cosLat = Math.max(0.2, Math.cos((c.lat * Math.PI) / 180))
    map.jumpTo({
      center: [c.lng - (dx * k) / cosLat, Math.max(-85, Math.min(85, c.lat + dy * k))],
    })
  }

  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    try { el.releasePointerCapture(id) } catch {}
    id = null
  }

  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)

  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
  }
}
