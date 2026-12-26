// Просмотр «проезда» по улице: кадры одной последовательности Mapillary.
// Стрелки на фото по краям, свайп на телефоне, клавиши ← →, автопрокрутка ▶.

const dt = (v: any) => {
  const d = new Date(typeof v === 'number' ? v : Number(v) || v)
  return isNaN(+d) ? 'н/д' : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
}

const CHIP =
  'background:rgba(8,14,16,.8);border:1px solid rgba(46,242,208,.45);color:#2ef2d0;' +
  'border-radius:8px;height:30px;min-width:34px;cursor:pointer;font-size:14px;padding:0 8px;'

const ARROW_SVG_L =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'
const ARROW_SVG_R =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>'

export function openStreetViewer(container: HTMLElement, start: any): { remove: () => void } {
  const sp = start?.properties || {}
  let frames: any[] = [start]
  let idx = 0
  let timer: any = null

  const panel = document.createElement('div')
  panel.style.cssText =
    'position:absolute;left:12px;bottom:12px;z-index:40;' +
    'width:min(520px,calc(100% - 24px));height:360px;border-radius:12px;overflow:hidden;' +
    'background:#05090b;border:1px solid rgba(46,242,208,.4);' +
    'box-shadow:0 10px 30px rgba(0,0,0,.5);color:#d4ece6;font:12px ui-monospace,Menlo,monospace;' +
    'touch-action:pan-y;user-select:none;'

  const img = document.createElement('img')
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;'
  img.alt = ''

  const edgeBtn = (side: 'left' | 'right', svg: string) => {
    const b = document.createElement('button')
    b.innerHTML = svg
    b.style.cssText =
      `position:absolute;top:50%;transform:translateY(-50%);${side}:10px;width:44px;height:44px;` +
      'border-radius:50%;display:grid;place-items:center;cursor:pointer;' +
      'background:rgba(8,14,16,.6);border:1px solid rgba(46,242,208,.5);color:#2ef2d0;'
    return b
  }
  const leftBtn = edgeBtn('left', ARROW_SVG_L)
  const rightBtn = edgeBtn('right', ARROW_SVG_R)

  const top = document.createElement('div')
  top.style.cssText =
    'position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:8px;' +
    'padding:8px 10px;background:linear-gradient(rgba(0,0,0,.75),rgba(0,0,0,0));'
  const info = document.createElement('span')
  info.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
  const close = document.createElement('button')
  close.textContent = '×'
  close.style.cssText = CHIP + 'min-width:30px;font-size:18px;'
  top.append(info, close)

  const bottom = document.createElement('div')
  bottom.style.cssText =
    'position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:8px;' +
    'padding:8px 10px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.8));'
  const play = document.createElement('button')
  play.textContent = '▶'
  play.style.cssText = CHIP
  const counter = document.createElement('span')
  counter.style.cssText = 'margin-left:auto;color:#6a8680;'
  const link = document.createElement('a')
  link.target = '_blank'
  link.rel = 'noreferrer'
  link.style.cssText = 'color:#2ef2d0;'
  link.textContent = 'Mapillary'
  bottom.append(play, counter, link)

  const status = document.createElement('div')
  status.style.cssText =
    'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;' +
    'color:#6a8680;padding:20px;text-align:center;pointer-events:none;'

  panel.append(img, leftBtn, rightBtn, top, bottom, status)

  // Клики и колесо внутри панели не двигают карту
  const stop = (e: Event) => e.stopPropagation()
  panel.addEventListener('mousedown', stop)
  panel.addEventListener('wheel', stop, { passive: true })

  function render() {
    const f = frames[idx]
    if (!f) return
    const p = f.properties || {}
    img.src = p.thumb || ''
    status.textContent = p.thumb ? '' : 'Фото недоступно для этого кадра'
    info.textContent = `${dt(p.captured)} · ${p.creator || 'н/д'}`
    counter.textContent = `${idx + 1} / ${frames.length}`
    link.href = 'https://www.mapillary.com/app/?pKey=' + (p.id || '')
    leftBtn.style.opacity = idx > 0 ? '1' : '0.3'
    rightBtn.style.opacity = idx < frames.length - 1 ? '1' : '0.3'
    const after = frames[idx + 1]?.properties?.thumb
    if (after) new Image().src = after
  }

  function go(d: number) {
    const n = idx + d
    if (n < 0 || n >= frames.length) return
    idx = n
    render()
  }

  function stopPlay() {
    if (timer) clearInterval(timer)
    timer = null
    play.textContent = '▶'
  }

  function togglePlay() {
    if (timer) { stopPlay(); return }
    play.textContent = '❚❚'
    timer = setInterval(() => {
      if (idx >= frames.length - 1) { stopPlay(); return }
      idx++
      render()
    }, 1500)
  }

  // Свайп влево/вправо: следующий/предыдущий кадр
  let x0 = 0
  let y0 = 0
  panel.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX
    y0 = e.touches[0].clientY
  }, { passive: true })
  panel.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0]
    const dx = t.clientX - x0
    const dy = t.clientY - y0
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }, { passive: true })

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') go(-1)
    else if (e.key === 'ArrowRight') go(1)
    else if (e.key === ' ') { e.preventDefault(); togglePlay() }
    else if (e.key === 'Escape') api.remove()
  }

  leftBtn.onclick = (e) => { e.stopPropagation(); go(-1) }
  rightBtn.onclick = (e) => { e.stopPropagation(); go(1) }
  play.onclick = (e) => { e.stopPropagation(); togglePlay() }
  close.onclick = (e) => { e.stopPropagation(); api.remove() }
  window.addEventListener('keydown', onKey)

  const api = {
    remove: () => {
      stopPlay()
      window.removeEventListener('keydown', onKey)
      panel.remove()
    },
  }

  container.appendChild(panel)
  render()

  const seq = sp.sequence
  if (!seq) {
    status.textContent = 'Для этого кадра нет последовательности, показан один снимок'
    return api
  }
  status.textContent = 'Загрузка улицы...'
  fetch(`/api/mapillary?seq=${encodeURIComponent(seq)}`)
    .then((r) => r.json())
    .then((j) => {
      if (j.error) throw new Error(j.error)
      const list: any[] = j.features || []
      if (!list.length) throw new Error('кадров не найдено')
      frames = list
      const i = list.findIndex((f) => f.properties?.id === sp.id)
      idx = i >= 0 ? i : 0
      status.textContent = ''
      render()
    })
    .catch((err) => {
      status.textContent = 'Не удалось загрузить улицу: ' + err.message
    })

  return api
}
