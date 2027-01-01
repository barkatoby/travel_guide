/** Gezeichnetes Kopfbild: Palmen am Meer, für Reisen ohne Titelbild. */
export function PalmHeader({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 390 250"
      preserveAspectRatio="xMaxYMax slice"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16305a" />
          <stop offset="0.55" stopColor="#3b7f8f" />
          <stop offset="0.8" stopColor="#c9835f" />
        </linearGradient>
      </defs>
      <rect width="390" height="250" fill="url(#sky)" />
      <circle cx="292" cy="190" r="38" fill="#ffb454" />
      <rect y="190" width="390" height="60" fill="#12233f" />
      <path
        d="M263 199h58M275 208h34M284 217h18"
        stroke="#ffb454"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path d="M215 210q60-22 120-8t55 2v46H215z" fill="#17314c" />
      <g fill="#2a5470">
        <path d="M260 206Q260 167 251 128L253 128Q258 167 264 206z" />
        <path d="M252 128Q238 118 222 133Q238 125 252 132z" />
        <path d="M252 128Q241 112 226 120Q241 119 252 132z" />
        <path d="M252 128Q247 108 242 112Q247 115 252 132z" />
        <path d="M252 128Q256 108 261 111Q256 115 252 132z" />
        <path d="M252 128Q263 111 278 119Q263 119 252 132z" />
        <path d="M252 128Q266 118 282 134Q266 126 252 132z" />
        <path d="M252 128Q245 121 236 141Q245 129 252 132z" />
        <path d="M252 128Q260 121 270 142Q260 129 252 132z" />
        <circle cx="248" cy="133" r="2.1" />
        <circle cx="257" cy="134" r="2.1" />
        <path d="M290 208Q294 175 305 142L307 142Q298 175 294 208z" />
        <path d="M306 142Q294 133 280 147Q294 140 306 146z" />
        <path d="M306 142Q296 128 284 135Q296 134 306 146z" />
        <path d="M306 142Q302 125 297 128Q302 131 306 146z" />
        <path d="M306 142Q310 124 314 127Q310 131 306 146z" />
        <path d="M306 142Q316 128 328 134Q316 134 306 146z" />
        <path d="M306 142Q318 133 332 147Q318 140 306 146z" />
        <path d="M306 142Q300 136 292 153Q300 142 306 146z" />
        <path d="M306 142Q313 136 322 154Q313 143 306 146z" />
        <circle cx="302" cy="147" r="1.8" />
        <circle cx="311" cy="148" r="1.8" />
      </g>
      <g fill="#0d1626">
        <path d="M347 212Q347 137 316 62L320 62Q338 137 357 212z" />
        <path d="M318 62Q288 40 252 74Q288 56 318 66z" />
        <path d="M318 62Q293 26 262 44Q293 42 318 66z" />
        <path d="M318 62Q308 18 295 26Q308 34 318 66z" />
        <path d="M318 62Q327 17 338 24Q327 34 318 66z" />
        <path d="M318 62Q343 25 374 42Q343 42 318 66z" />
        <path d="M318 62Q348 40 384 75Q348 57 318 66z" />
        <path d="M318 62Q302 47 282 90Q302 63 318 66z" />
        <path d="M318 62Q336 48 358 92Q336 64 318 66z" />
        <circle cx="314" cy="67" r="4.6" />
        <circle cx="323" cy="68" r="4.6" />
        <path d="M369 214Q373 166 377 118L379 118Q374 166 375 214z" />
        <path d="M378 118Q358 103 334 126Q358 114 378 122z" />
        <path d="M378 118Q361 94 341 106Q361 105 378 122z" />
        <path d="M378 118Q371 89 363 94Q371 100 378 122z" />
        <path d="M378 118Q384 88 391 93Q384 99 378 122z" />
        <path d="M378 118Q395 94 415 105Q395 105 378 122z" />
        <path d="M378 118Q398 103 422 127Q398 114 378 122z" />
        <path d="M378 118Q367 108 354 136Q367 119 378 122z" />
        <path d="M378 118Q390 108 404 138Q390 119 378 122z" />
        <circle cx="374" cy="123" r="3.1" />
        <circle cx="383" cy="124" r="3.1" />
      </g>
    </svg>
  );
}
