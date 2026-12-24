export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 380 270" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cardFace" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#f2fdfc"/><stop offset="1" stopColor="#b4f3ed"/>
        </linearGradient>
        <linearGradient id="screenFace" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#96eee5"/><stop offset=".55" stopColor="#5be4d7"/><stop offset="1" stopColor="#39b8ab"/>
        </linearGradient>
        <linearGradient id="artFade" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#b2f3ec" stopOpacity=".7"/><stop offset="1" stopColor="#b2f3ec" stopOpacity=".08"/>
        </linearGradient>
        <filter id="artShadow" x="-50%" y="-50%" width="200%" height="220%">
          <feDropShadow dx="0" dy="12" stdDeviation="12" floodColor="#104a44" floodOpacity=".48"/>
        </filter>
      </defs>
      <g stroke="url(#artFade)" strokeWidth="1">
        <ellipse cx="200" cy="141" rx="173" ry="99" transform="rotate(-22 200 141)"/>
        <ellipse cx="200" cy="141" rx="153" ry="87" transform="rotate(-22 200 141)"/>
        <ellipse cx="200" cy="141" rx="131" ry="75" transform="rotate(-22 200 141)"/>
        <ellipse cx="200" cy="141" rx="108" ry="62" transform="rotate(-22 200 141)"/>
      </g>
      <g transform="translate(142 44) rotate(11 79 89)" filter="url(#artShadow)">
        <rect x="9" y="9" width="137" height="169" rx="15" fill="#61d4c9"/>
        <rect width="137" height="169" rx="15" fill="url(#cardFace)" stroke="#e1faf8"/>
        <rect x="10" y="11" width="117" height="75" rx="9" fill="url(#screenFace)"/>
        <path d="M10 64C42 35 74 79 127 32" stroke="#b6f3ed" strokeWidth="2" opacity=".5"/>
        <circle cx="68" cy="48" r="20" fill="#e8fbf9" fillOpacity=".25" stroke="#f0fdfb" strokeOpacity=".65"/>
        <path d="m63 37 15 11-15 10z" fill="#FFF"/>
        <g stroke="#78d8ce" strokeWidth="5" strokeLinecap="round" opacity=".8">
          <path d="M15 104h89M15 118h103M15 132h70M15 149h48"/>
        </g>
      </g>
      <g transform="translate(69 119) rotate(-11)" filter="url(#artShadow)">
        <rect width="75" height="49" rx="11" fill="#f1fdfc" stroke="#cff7f3"/>
        <g stroke="#5ce5d7" strokeWidth="3" strokeLinecap="round">
          <path d="M13 24v-2m6 9V15m6 20V12m6 17V18m6 8v-5m6 10V15m6 14V19m6 7v-4"/>
        </g>
      </g>
      <g fill="#c0f5f0">
        <path d="m97 51 3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
        <path d="m315 170 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>
        <circle cx="111" cy="204" r="3"/><circle cx="302" cy="55" r="3"/>
      </g>
    </svg>
  )
}
