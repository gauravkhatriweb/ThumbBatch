interface SampleThumbArtProps {
  variant: "optics" | "editorial" | "studio" | "waveform" | "architecture" | "portrait" | "grid" | "archive"
  className?: string
}

export function SampleThumbArt({ variant, className = "" }: SampleThumbArtProps) {
  switch (variant) {
    case "optics":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#10131C" />
          <circle cx="206" cy="90" r="88" fill="#1D4ED8" fillOpacity="0.14" />
          <circle cx="206" cy="90" r="56" stroke="#60A5FA" strokeOpacity="0.45" strokeWidth="1.5" />
          <circle cx="206" cy="90" r="32" stroke="#93C5FD" strokeOpacity="0.6" strokeWidth="1.5" />
          <circle cx="206" cy="90" r="10" fill="#DBEAFE" fillOpacity="0.9" />
          <rect x="24" y="42" width="76" height="8" rx="4" fill="#F8FAFC" fillOpacity="0.88" />
          <rect x="24" y="58" width="54" height="6" rx="3" fill="#94A3B8" fillOpacity="0.55" />
          <rect x="24" y="132" width="46" height="16" rx="4" fill="#1E293B" stroke="#334155" />
        </svg>
      )

    case "editorial":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#121417" />
          <rect x="156" y="20" width="144" height="140" rx="10" fill="#181B20" stroke="#FFFFFF" strokeOpacity="0.08" />
          <rect x="172" y="38" width="64" height="44" rx="6" fill="#10B981" fillOpacity="0.22" stroke="#34D399" strokeOpacity="0.45" />
          <rect x="244" y="38" width="40" height="44" rx="6" fill="#FFFFFF" fillOpacity="0.06" />
          <rect x="172" y="92" width="112" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="172" y="110" width="84" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.09" />
          <rect x="24" y="54" width="96" height="10" rx="5" fill="#F5F5F7" fillOpacity="0.9" />
          <rect x="24" y="72" width="72" height="10" rx="5" fill="#F5F5F7" fillOpacity="0.4" />
          <rect x="24" y="96" width="58" height="6" rx="3" fill="#34D399" fillOpacity="0.7" />
        </svg>
      )

    case "studio":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#171311" />
          <ellipse cx="220" cy="88" rx="94" ry="70" fill="#F59E0B" fillOpacity="0.15" />
          <rect x="158" y="36" width="126" height="84" rx="8" fill="#1E1916" stroke="#FBBF24" strokeOpacity="0.35" />
          <circle cx="221" cy="78" r="24" fill="#F59E0B" fillOpacity="0.25" stroke="#FCD34D" strokeOpacity="0.65" strokeWidth="1.5" />
          <rect x="194" y="130" width="54" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.18" />
          <rect x="24" y="58" width="88" height="9" rx="4.5" fill="#FEF3C7" fillOpacity="0.9" />
          <rect x="24" y="76" width="64" height="7" rx="3.5" fill="#FDE68A" fillOpacity="0.45" />
        </svg>
      )

    case "waveform":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#161015" />
          <circle cx="240" cy="40" r="80" fill="#E11D48" fillOpacity="0.14" />
          {[32, 54, 88, 64, 108, 76, 46, 94, 62, 38, 72, 48].map((h, idx) => (
            <rect
              key={idx}
              x={116 + idx * 15}
              y={90 - h / 2}
              width="7"
              height={h}
              rx="3.5"
              fill={idx % 3 === 0 ? "#FB7185" : "#FFFFFF"}
              fillOpacity={idx % 3 === 0 ? "0.75" : "0.22"}
            />
          ))}
          <rect x="24" y="64" width="68" height="9" rx="4.5" fill="#FFF1F2" fillOpacity="0.9" />
          <rect x="24" y="82" width="50" height="7" rx="3.5" fill="#FDA4AF" fillOpacity="0.55" />
        </svg>
      )

    case "architecture":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#101516" />
          <path d="M160 156V42L242 22V156H160Z" fill="#182224" stroke="#5EEAD4" strokeOpacity="0.32" />
          <path d="M242 54L296 70V156H242V54Z" fill="#131B1D" stroke="#FFFFFF" strokeOpacity="0.12" />
          <line x1="184" y1="38" x2="184" y2="156" stroke="#FFFFFF" strokeOpacity="0.08" />
          <line x1="212" y1="30" x2="212" y2="156" stroke="#FFFFFF" strokeOpacity="0.08" />
          <rect x="24" y="54" width="96" height="9" rx="4.5" fill="#F0FDFA" fillOpacity="0.9" />
          <rect x="24" y="72" width="68" height="7" rx="3.5" fill="#99F6E4" fillOpacity="0.5" />
        </svg>
      )

    case "portrait":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#14111B" />
          <circle cx="222" cy="84" r="76" fill="#8B5CF6" fillOpacity="0.16" />
          <circle cx="222" cy="68" r="24" fill="#DDD6FE" fillOpacity="0.28" stroke="#C4B5FD" strokeOpacity="0.5" />
          <path d="M174 148C174 120 195 104 222 104C249 104 270 120 270 148" fill="#DDD6FE" fillOpacity="0.18" stroke="#C4B5FD" strokeOpacity="0.35" />
          <rect x="24" y="56" width="90" height="9" rx="4.5" fill="#F5F3FF" fillOpacity="0.9" />
          <rect x="24" y="74" width="62" height="7" rx="3.5" fill="#C4B5FD" fillOpacity="0.55" />
        </svg>
      )

    case "grid":
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#111216" />
          {[0, 1, 2].map((col) =>
            [0, 1].map((row) => (
              <rect
                key={`${col}-${row}`}
                x={142 + col * 52}
                y={34 + row * 58}
                width="44"
                height="48"
                rx="6"
                fill={col === 1 && row === 0 ? "#DC2626" : "#FFFFFF"}
                fillOpacity={col === 1 && row === 0 ? "0.28" : "0.07"}
                stroke={col === 1 && row === 0 ? "#F87171" : "#FFFFFF"}
                strokeOpacity={col === 1 && row === 0 ? "0.6" : "0.1"}
              />
            ))
          )}
          <rect x="24" y="60" width="84" height="9" rx="4.5" fill="#FAFAFA" fillOpacity="0.9" />
          <rect x="24" y="78" width="58" height="7" rx="3.5" fill="#A1A1AA" fillOpacity="0.6" />
        </svg>
      )

    case "archive":
    default:
      return (
        <svg viewBox="0 0 320 180" fill="none" aria-hidden="true" className={`w-full h-full object-cover ${className}`}>
          <rect width="320" height="180" fill="#141416" />
          <rect x="64" y="24" width="192" height="132" rx="4" fill="#1D1D21" stroke="#FFFFFF" strokeOpacity="0.1" />
          <path d="M92 126L142 74L184 112L210 88L240 126H92Z" fill="#FFFFFF" fillOpacity="0.12" />
          <circle cx="196" cy="58" r="10" fill="#FFFFFF" fillOpacity="0.2" />
        </svg>
      )
  }
}
