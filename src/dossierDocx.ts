import { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, PageBreak } from 'docx'
import { Person, SECTIONS, fullName, completeness, download } from './dossierStore'

const EMPTY = '00000'
const fmt = (s: string) => new Date(s).toLocaleDateString('ru-RU')
const para = (t: string, italics = false) =>
  new Paragraph({ children: [new TextRun({ text: t, italics })] })
const body = (t: string) => (t.trim() ? t : EMPTY).split('\n').map((l) => para(l || ' '))
const h = (t: string, level: any) => new Paragraph({ heading: level, children: [new TextRun(t)] })

function person(p: Person): Paragraph[] {
  const out: Paragraph[] = []
  const c = completeness(p)
  out.push(h(fullName(p), HeadingLevel.HEADING_1))
  out.push(
    para(
      'Открыто: ' + fmt(p.created) + ' · Обновлено: ' + fmt(p.updated) + ' · Полнота: ' + c.label +
        ' · Надёжность источника: ' + (p.rel || EMPTY) + ' · Достоверность: ' + (p.cred || EMPTY),
      true
    )
  )
  if (p.photo.startsWith('data:')) {
    const data = Uint8Array.from(atob(p.photo.split(',')[1]), (ch) => ch.charCodeAt(0))
    out.push(
      new Paragraph({
        children: [
          new ImageRun({
            data,
            type: 'jpg',
            transformation: { width: 160, height: Math.round((160 * p.ph) / (p.pw || 1)) },
          } as any),
        ],
      })
    )
  }
  out.push(h('Идентификация', HeadingLevel.HEADING_2))
  out.push(para('Фамилия: ' + (p.surname || EMPTY)))
  out.push(para('Имя: ' + (p.name || EMPTY)))
  out.push(para('Другие написания: ' + (p.aliases || EMPTY)))
  out.push(para('Дата рождения: ' + (p.birth || EMPTY)))
  out.push(para('Город: ' + (p.city || EMPTY)))
  for (const s of SECTIONS) {
    const v = p.sec[s.key]
    out.push(h(s.title, HeadingLevel.HEADING_2))
    out.push(...body(v?.text || ''))
    if (v?.src.trim()) out.push(para('Источник: ' + v.src, true))
  }
  out.push(h('Хронология', HeadingLevel.HEADING_2))
  if (!p.ev.length) out.push(para(EMPTY))
  for (const e of p.ev.slice().sort((a, b) => a.date.localeCompare(b.date)))
    out.push(para((e.date || EMPTY) + ' — ' + e.text + (e.src ? ' (' + e.src + ')' : '')))
  return out
}

export async function exportDocx(people: Person[], file: string) {
  const children: Paragraph[] = []
  people.forEach((p, i) => {
    if (i) children.push(new Paragraph({ children: [new PageBreak()] }))
    children.push(...person(p))
  })
  const doc = new Document({ sections: [{ children }] })
  download(await Packer.toBlob(doc), file)
}
