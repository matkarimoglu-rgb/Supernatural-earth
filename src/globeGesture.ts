import maplibregl from 'maplibre-gl'

// Вращение глобуса одним пальцем или мышью. Два пальца — масштаб, это делает сама карта.
export function attachGlobeGesture(
  el: HTMLElement,
  map: maplibregl.Map,
  isGlobe: () => boolean,
  onTravel: (px: number) => void
) {
  const active = new Set<number>()
  let lx = 0
  let ly = 0
  let travel = 0
  let dragging = false

  const down = (e: PointerEvent) => {
    active.add(e.pointerId)
    if (!isGlobe() || active.size !== 1) return
    dragging = true
    lx = e.clientX
    ly = e.clientY
    travel = 0
    try { el.setPointerCapture(e.pointerId) } catch {}
  }

  const move = (e: PointerEvent) => {
    if (!dragging || active.size !== 1 || !active.has(e.pointerId)) return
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
    active.delete(e.pointerId)
    if (active.size === 0) dragging = false
    try { el.releasePointerCapture(e.pointerId) } catch {}
  }

  // Блокируем прокрутку страницы, пока тянем глобус
  const touchMove = (e: TouchEvent) => {
    if (dragging) e.preventDefault()
  }

  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  el.addEventListener('touchmove', touchMove, { passive: false })

  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
    el.removeEventListener('touchmove', touchMove)
  }
}
