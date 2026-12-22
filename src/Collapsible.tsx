import { useState, ReactNode } from 'react'

type Props = { title: string; defaultOpen?: boolean; children: ReactNode }

export default function Collapsible({ title, defaultOpen = true, children }: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="colWrap">
      <button
        type="button"
        className="colHead"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
      >
        <span>{title}</span>
        <span className="colArrow">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="colBody">{children}</div>}
    </div>
  )
}
