type Props = { kind: 'ships' | 'trains'; items: any[]; onPick: (layer: string, f: any) => void }

export default function LivePanel({ kind, items, onPick }: Props) {
  const ships = kind === 'ships'
  const speedOf = (f: any) =>
    ships ? (f.properties.sog == null || f.properties.sog >= 102 ? 0 : f.properties.sog) : f.properties.speed || 0
  const unit = ships ? 'уз' : 'км/ч'
  const moving = items.filter((f) => speedOf(f) > 0.5)
  const top = items.slice().sort((a, b) => speedOf(b) - speedOf(a)).slice(0, 8)

  return (
    <>
      <h2>{ships ? 'МОРСКОЙ ТРАНСПОРТ' : 'ПОЕЗДА'}</h2>
      <p className="dim">
        {ships
          ? 'Данные только по финским водам и Балтике (Fintraffic Digitraffic, без ключа). Суда всего мира требуют платного AIS-ключа и сервера.'
          : 'Данные только по Финляндии (Fintraffic Digitraffic). Открытого источника для поездов других стран, включая Узбекистан, без договора с железной дорогой я не знаю.'}
      </p>
      {items.length === 0 ? (
        <p className="dim">Включите слой, нажмите UPDATE DATA или режим LIVE. Карта перелетит к Финляндии.</p>
      ) : (
        <>
          <div className="stat">
            <div><b>{items.length}</b>{ships ? 'судов' : 'поездов'}</div>
            <div><b>{moving.length}</b>в движении</div>
          </div>
          <h2>САМЫЕ БЫСТРЫЕ</h2>
          {top.map((f, i) => (
            <button key={i} className="item" onClick={() => onPick(kind, f)}>
              {ships ? 'MMSI ' + f.properties.mmsi : 'Поезд № ' + f.properties.train}
              <small>{speedOf(f)} {unit}</small>
            </button>
          ))}
        </>
      )}
    </>
  )
}
