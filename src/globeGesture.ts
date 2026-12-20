import maplibregl from 'maplibre-gl'

// Жесты глобуса: один палец или мышь вращают шар, два пальца меняют масштаб.
export function attachGlobeGesture(
  el: HTMLElement,
  map: maplibregl.Map,
  isGlobe: () => boolean,
  onTravel: (px: number) => void
) {
  const pts = new Map<number, { x: number; y: number }>()
  let lx = 0
  let ly = 0
  let travel = 0
  let pinchD = 0

  const dist = () => {
    const a = Array.from(pts.values())
    return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)
  }

  const down = (e: PointerEvent) => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    try { el.setPointerCapture(e.pointerId) } catch {}
    if (!isGlobe()) return
    if (pts.size === 1) {
      lx = e.clientX
      ly = e.clientY
      travel = 0
    }
    if (pts.size === 2) {
      pinchD = dist()
      travel += 20
      onTravel(travel)
    }
  }

  const move = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) return
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!isGlobe()) return

    if (pts.size === 2) {
      const d = dist()
      if (pinchD > 0 && d > 0) {
        const z = Math.max(0, Math.min(20, map.getZoom() + Math.log2(d / pinchD)))
        map.jumpTo({ zoom: z })
      }
      pinchD = d
      travel += 5
      onTravel(travel)
      return
    }

    if (pts.size === 1) {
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
  }

  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId)
    try { el.releasePointerCapture(e.pointerId) } catch {}
    if (pts.size < 2) pinchD = 0
    if (pts.size === 1) {
      const r = pts.values().next().value!
      lx = r.x
      ly = r.y
    }
  }

  // Пока пальцы касаются глобуса, страница не прокручивается
  const touchMove = (e: TouchEvent) => {
    if (isGlobe() && pts.size > 0) e.preventDefault()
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
