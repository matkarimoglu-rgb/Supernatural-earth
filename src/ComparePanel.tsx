import { tx } from './lang'
import { useLang } from './i18n'
import { CmpState } from './compare'

type Props = { value: CmpState; onChange: (v: CmpState) => void }

const today = () => new Date().toISOString().slice(0, 10)

export default function ComparePanel({ value, onChange }: Props) {
  useLang()
  const set = (p: Partial<CmpState>) => onChange({ ...value, ...p })
  return (
    <>
      <h2>{tx('СРАВНЕНИЕ ДВУХ ДАТ', 'COMPARE TWO DATES')}</h2>
      <div className="cmpRow">
        <label className="f-lb">
          {tx('Дата A', 'Date A')}
          <input className="input" type="date" max={today()} value={value.a}
            onChange={(e) => e.target.value && set({ a: e.target.value })} />
        </label>
        <label className="f-lb">
          {tx('Дата B', 'Date B')}
          <input className="input" type="date" max={today()} value={value.b}
            onChange={(e) => e.target.value && set({ b: e.target.value })} />
        </label>
      </div>
      <div className="cmpSlider">
        <span>A</span>
        <input type="range" min={0} max={100} value={value.mix}
          onChange={(e) => set({ mix: +e.target.value })} />
        <span>B</span>
      </div>
      <div className="chips">
        <button className="chip" onClick={() => onChange({ ...value, a: value.b, b: value.a })}>
          {tx('Поменять местами', 'Swap')}
        </button>
      </div>
      <p className="dim">
        {tx(
          'Ползунок переводит карту от снимка A к снимку B. Это плавное наложение, не шторка. Тёмные полосы — пропуски данных спутника за день; облака тоже закрывают землю.',
          'The slider fades the map from image A to image B. It is a crossfade, not a swipe. Dark stripes are satellite data gaps for that day; clouds also hide the ground.'
        )}
      </p>
    </>
  )
}
