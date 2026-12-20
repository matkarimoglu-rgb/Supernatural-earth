const S = 96
const K = 1.9 // масштаб для самолётов, судов, поездов и спутника: один размер

// Категории NASA EONET → иконки. Цвета событий оставлены как были (оранжевый).
export const EVENT_ICON: Record<string, string> = {
  Earthquakes: 'ev-eq',
  Volcanoes: 'ev-volc',
  Wildfires: 'ev-fire',
  Floods: 'ev-flood',
  'Severe Storms': 'ev-storm',
  'Sea and Lake Ice': 'ev-ice',
  Snow: 'ev-ice',
  'Dust and Haze': 'ev-dust',
  Landslides: 'ev-land',
  Drought: 'ev-drought',
  'Temperature Extremes': 'ev-temp',
  'Water Color': 'ev-other',
  Manmade: 'ev-other',
}

// Землетрясения: цвет по магнитуде, как было раньше
export const QUAKE_COLOR: Record<string, string> = {
  'q-low': '#8fdcff',
  'q-mid': '#ffd166',
  'q-hi': '#ff8a3d',
  'q-max': '#ff4d4d',
}
const EVENT_COLOR = '#ff8a3d'

// Пиктограммы на сетке 24×24
const PICT: Record<string, { d: string; fill?: boolean }> = {
  'ev-eq': { d: 'M2 13h4l2-6 3 10 3-12 3 9 2-3h5' },
  'ev-volc': { d: 'M2 21L9 9l2 3 1-5 2 5 2-3 8 12z', fill: true },
  'ev-fire': { d: 'M12 22c-4 0-6-3-6-6 0-4 6-8 6-14 3 4 6 7 6 11 0 4-2 9-6 9z', fill: true },
  'ev-flood': { d: 'M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0M8 11V4l4-2 4 2v7' },
  'ev-storm': { d: 'M12 12a2 2 0 1 1 2 2a4 4 0 0 1-4-4a6 6 0 0 1 6-6' },
  'ev-ice': { d: 'M12 2v20M3.5 7l17 10M3.5 17l17-10M9 4l3 2 3-2M9 20l3-2 3 2' },
  'ev-dust': { d: 'M3 9h12a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h6' },
  'ev-land': { d: 'M2 20L9 9l4 5 2-3 7 9z', fill: true },
  'ev-drought': { d: 'M12 7a5 5 0 1 0 0.01 0M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2' },
  'ev-temp': { d: 'M10 3a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z', fill: true },
  'ev-other': { d: 'M12 3a9 9 0 1 0 0.01 0M12 7v6M12 16v1' },
}

export const ICON_IDS = [
  'plane', 'ship', 'train', 'sat', 'cam',
  'q-low', 'q-mid', 'q-hi', 'q-max',
  ...Object.keys(PICT).filter((k) => k.startsWith('ev-')),
]

function drawDisc(c: CanvasRenderingContext2D, ring: string) {
  c.beginPath()
  c.arc(0, 0, 34, 0, Math.PI * 2)
  c.fillStyle = 'rgba(16,18,22,0.88)'
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = ring
  c.stroke()
}

function drawPict(c: CanvasRenderingContext2D, d: string, color: string, fill: boolean) {
  c.save()
  c.scale(2, 2)
  c.translate(-12, -12)
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = color
    c.fill(p)
  } else {
    c.strokeStyle = color
    c.lineWidth = 1.8
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.stroke(p)
  }
  c.restore()
}

function plane(c: CanvasRenderingContext2D) {
  c.scale(K, K)
  c.fillStyle = '#ffd23f'
  c.strokeStyle = 'rgba(20,16,0,0.85)'
  c.lineWidth = 1.2
  c.lineJoin = 'round'
  c.beginPath()
  const pts = [[0, -20], [3, -9], [3, -4], [20, 5], [20, 9], [3, 6], [2, 14], [8, 18], [8, 21], [0, 19], [-8, 21], [-8, 18], [-2, 14], [-3, 6], [-20, 9], [-20, 5], [-3, -4], [-3, -9]]
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  c.fill()
  c.stroke()
}

function ship(c: CanvasRenderingContext2D) {
  c.scale(K, K)
  c.fillStyle = '#9fe3d6'
  c.strokeStyle = 'rgba(0,0,0,0.6)'
  c.lineWidth = 1.2
  c.beginPath()
  c.moveTo(0, -21)
  c.lineTo(9, -6)
  c.lineTo(9, 18)
  c.lineTo(-9, 18)
  c.lineTo(-9, -6)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = '#1d2a2a'
  c.fillRect(-4, -2, 8, 8)
}

function train(c: CanvasRenderingContext2D) {
  c.scale(K, K)
  c.fillStyle = '#ffd166'
  c.strokeStyle = 'rgba(0,0,0,0.6)'
  c.lineWidth = 1.2
  c.fillRect(-8, -15, 16, 30)
  c.strokeRect(-8, -15, 16, 30)
  c.fillStyle = '#1a1a1a'
  c.fillRect(-5, -11, 10, 6)
  c.fillRect(-5, 3, 10, 6)
}

function sat(c: CanvasRenderingContext2D) {
  c.scale(K, K)
  c.strokeStyle = 'rgba(0,30,40,0.85)'
  c.lineWidth = 0.8
  c.fillStyle = '#7ffcff'
  c.fillRect(-20, -3, 12, 6)
  c.strokeRect(-20, -3, 12, 6)
  c.fillRect(8, -3, 12, 6)
  c.strokeRect(8, -3, 12, 6)
  c.beginPath()
  for (const x of [-16, -12, 12, 16]) {
    c.moveTo(x, -3)
    c.lineTo(x, 3)
  }
  c.stroke()
  c.fillStyle = '#ffffff'
  c.fillRect(-5, -5, 10, 10)
  c.strokeRect(-5, -5, 10, 10)
  c.fillStyle = '#7ffcff'
  c.fillRect(-8, -1, 3, 2)
  c.fillRect(5, -1, 3, 2)
  c.beginPath()
  c.moveTo(0, -5)
  c.lineTo(0, -7)
  c.stroke()
  c.beginPath()
  c.arc(0, -9, 2.5, 0, Math.PI * 2)
  c.fill()
  c.stroke()
}

function cam(c: CanvasRenderingContext2D) {
  const k = 2.9
  c.scale(k, k)
  c.fillStyle = '#e8f7ff'
  c.strokeStyle = 'rgba(0,0,0,0.6)'
  c.lineWidth = 0.8
  c.fillRect(-11, -7, 14, 14)
  c.strokeRect(-11, -7, 14, 14)
  c.beginPath()
  c.moveTo(3, -3)
  c.lineTo(11, -8)
  c.lineTo(11, 8)
  c.lineTo(3, 3)
  c.closePath()
  c.fill()
  c.stroke()
  c.fillStyle = '#ff4d4d'
  c.beginPath()
  c.arc(-7, -4, 1.1, 0, Math.PI * 2)
  c.fill()
}

export function drawIcon(id: string): ImageData {
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const c = cv.getContext('2d')!
  c.translate(S / 2, S / 2)
  // Тень у всех значков, особенно заметна у спутника
  c.shadowColor = 'rgba(0,0,0,0.75)'
  c.shadowBlur = 6
  c.shadowOffsetY = 3

  if (id === 'plane') plane(c)
  else if (id === 'ship') ship(c)
  else if (id === 'train') train(c)
  else if (id === 'sat') sat(c)
  else if (id === 'cam') cam(c)
  else if (id.startsWith('q-')) {
    drawDisc(c, QUAKE_COLOR[id])
    drawPict(c, PICT['ev-eq'].d, QUAKE_COLOR[id], false)
  } else {
    const p = PICT[id] ?? PICT['ev-other']
    drawDisc(c, EVENT_COLOR)
    drawPict(c, p.d, EVENT_COLOR, !!p.fill)
  }
  return c.getImageData(0, 0, S, S)
}
