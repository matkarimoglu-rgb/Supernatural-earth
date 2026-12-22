type Props = { size?: number; withText?: boolean }

export default function Logo({ size = 120, withText = false }: Props) {
  return (
    <svg
      viewBox="0 0 300 330"
      width={size}
      height={withText ? size * 1.1 : size}
      role="img"
      aria-label="Eagle Eye"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Прицел */}
      <circle cx="150" cy="130" r="104" fill="none" stroke="#e8e4d9" strokeWidth="8" />
      <rect x="146" y="14" width="8" height="34" fill="#e8e4d9" />
      <rect x="146" y="212" width="8" height="34" fill="#e8e4d9" />
      <rect x="28" y="126" width="34" height="8" fill="#e8e4d9" />
      <rect x="238" y="126" width="34" height="8" fill="#e8e4d9" />

      {/* Голова орла (упрощённая) */}
      <path
        d="M92 104 Q150 62 222 96 Q236 104 226 112 Q188 96 118 118 Q102 124 92 104 Z
           M104 128 Q140 112 176 124 Q160 134 120 140 Z
           M126 146 Q164 134 206 150 Q216 170 196 188 Q168 164 130 166 Z"
        fill="#e8e4d9"
      />
      {/* Глаз */}
      <path d="M176 108 Q190 104 196 118 Q186 128 176 118 Z" fill="#0b0c0e" />
      <circle cx="184" cy="116" r="4" fill="#e8e4d9" />

      {/* Карта мира (упрощённые материки) */}
      <path
        d="M110 176 Q126 166 142 176 Q150 192 140 206 Q126 210 116 200 Q106 188 110 176 Z
           M152 172 Q176 164 196 172 Q206 186 194 202 Q172 212 156 202 Q146 188 152 172 Z
           M116 214 Q128 210 134 224 Q126 240 114 232 Q108 222 116 214 Z
           M170 214 Q186 206 196 220 Q190 236 178 234 Q168 226 170 214 Z"
        fill="#e8e4d9"
      />

      {/* Надпись */}
      {withText && (
        <text
          x="150"
          y="312"
          textAnchor="middle"
          fontFamily="system-ui, Arial Black, sans-serif"
          fontWeight="800"
          fontSize="42"
          letterSpacing="4"
          fill="#e8e4d9"
        >
          EAGLE EYE
        </text>
      )}
    </svg>
  )
}
