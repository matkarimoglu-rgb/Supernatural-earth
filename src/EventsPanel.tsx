type Props = { data: Record<string, any>; onPick: (layer: string, f: any) => void }

export default function EventsPanel({ data, onPick }: Props) {
  const quakes = ((data.quakes?.features ?? []) as any[])
    .slice()
    .sort((a, b) => (b.properties.mag || 0) - (a.properties.mag || 0))
    .slice(0, 10)
  const events = ((data.events?.features ?? []) as any[]).slice(0, 20)

  return (
    <>
      <h2>ПРИРОДНЫЕ СОБЫТИЯ</h2>
      {!data.quakes && !data.events && (
        <p className="dim">Нажмите UPDATE DATA, чтобы загрузить землетрясения (USGS) и события NASA.</p>
      )}
      {quakes.length > 0 && <h2>САМЫЕ СИЛЬНЫЕ ЗЕМЛЕТРЯСЕНИЯ</h2>}
      {quakes.map((f, i) => (
        <button key={i} className="item" onClick={() => onPick('quakes', f)}>
          M{f.properties.mag} {f.properties.place}
        </button>
      ))}
      {events.length > 0 && <h2>СОБЫТИЯ NASA</h2>}
      {events.map((f, i) => (
        <button key={i} className="item" onClick={() => onPick('events', f)}>
          {f.properties.title}
          <small>{f.properties.category}</small>
        </button>
      ))}
    </>
  )
}
