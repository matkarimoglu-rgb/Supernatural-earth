const S = 64

export const EVENT_ICON: Record<string, string> = {
  Earthquakes: 'ev-eq', Volcanoes: 'ev-volc', Wildfires: 'ev-fire', Floods: 'ev-flood',
  'Severe Storms': 'ev-storm', 'Sea and Lake Ice': 'ev-ice', Snow: 'ev-ice',
  'Dust and Haze': 'ev-dust', Landslides: 'ev-land',
}

const GLYPH: Record<string, string> = {
  train: 'M7 3h10v14a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3zM7 9h10M9 14h1M14 14h1M10 21l-2 1M14 21l2 1',
  sat: 'M13 7 9 3 5 7l4 4M17 11l4 4-4 4-4-4M8 12l4 4M16 8l3-3M9 21a6 6 0 0 0-6-6',
  'ev-eq': 'M2 20h20M4 20l4-9 3 4 3-6 6 11M12 5v-3',
  'ev-volc': 'M3 20h18M6 20l6-12 6 12M10 8l2-3 2 3M9 4c1 1 1 2 0 3M15 3c-1 1-1 2 0 3',
  'ev-fire': 'M12 22c-4 0-6-3-6-6 0-4 6-8 6-14 3 4 6 7 6 11 0 4-2 9-6 9zM12 20c-1.5 0-2.5-1-2.5-2.5 0-2 2.5-3.5 2.5-6 1.5 2 2.5 3.5 2.5 6 0 1.5-1 2.5-2.5 2.5z',
  'ev-flood': 'M3 15c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2M3 19c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2M8 11V5l4-2 4 2v6',
  'ev-storm': 'M7 16a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.2A4 4 0 0 1 17 16zM11 18l-1 3M15 18l-1 3M13 17l-1 4',
  'ev-ice': 'M12 2v20M3.5 7l17 10M3.5 17l17-10M9 4l3 2 3-2M9 20l3-2 3 2',
  'ev-dust': 'M3 12h10a3 3 0 1 0-3-3M3 16h14a3 3 0 1 1-3 3M3 8h6',
  'ev-land': 'M3 18l5-7 4 4 3-5 6 8zM14 3v4M12 5h4',
  'ev-other': 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8v5M12 16h.01',
}

export const ICON_IDS = ['plane', 'ship', 'train', 'sat', ...Object.keys(GLYPH).filter((k) => k.startsWith('ev-'))]

function tile(c: CanvasRenderingContext2D) {
  c.beginPath()
  c.arc(S / 2, S / 2, S / 2 - 3, 0, Math.PI * 2)
  c.fillStyle = 'rgba(28,31,36,0.8)'
  c.fill()
  c.lineWidth = 2
  c.strokeStyle = 'rgba(255,255,255,0.6)'
  c.stroke()
}

function glyph(c: CanvasRenderingContext2D, d: string, k = 1.5) {
  const off = (S - 24 * k) / 2
  c.save()
  c.translate(off, off)
  c.scale(k, k)
  c.strokeStyle = '#ffffff'
  c.lineWidth = 1.7
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.shadowColor = 'rgba(255,255,255,0.7)'
  c.shadowBlur = 6
  c.stroke(new Path2D(d))
  c.restore()
}

export function drawIcon(id: string): ImageData {
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const c = cv.getContext('2d')!
  if (id === 'plane' || id === 'ship') {
    c.translate(S / 2, S / 2)
    c.scale(1.2, 1.2)
    c.fillStyle = id === 'plane' ? '#f2f4f6' : '#9fe3d6'
    c.strokeStyle = 'rgba(0,0,0,0.6)'
    c.lineWidth = 1.6
    c.lineJoin = 'round'
    c.beginPath()
    if (id === 'plane') {
      const pts = [[0, -20], [4, -6], [20, 4], [20, 9], [4, 5], [3, 14], [9, 18], [9, 21], [0, 19], [-9, 21], [-9, 18], [-3, 14], [-4, 5], [-20, 9], [-20, 4], [-4, -6]]
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    } else {
      c.moveTo(0, -21); c.lineTo(9, -6); c.lineTo(9, 18); c.lineTo(-9, 18); c.lineTo(-9, -6)
    }
    c.closePath()
    c.fill()
    c.stroke()
  } else {
    tile(c)
    glyph(c, GLYPH[id] ?? GLYPH['ev-other'])
  }
  return c.getImageData(0, 0, S, S)
}
