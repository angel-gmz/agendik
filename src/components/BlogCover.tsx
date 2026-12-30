import type { BlogCover as BlogCoverName } from "@/lib/blog/posts";

const BACKGROUND: Record<BlogCoverName | "guide", string> = {
  messages: "#bfe8d3",
  calendar: "#fbe0a4",
  price: "#fbc9bb",
  calculator: "#174a34",
  guide: "#d9f0e5",
};

export function BlogCover({
  name,
  className = "",
}: {
  name: BlogCoverName | "guide";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`block w-full ${className}`}
    >
      <rect width="400" height="200" fill={BACKGROUND[name]} />
      {name === "messages" && (
        <>
          <circle cx="330" cy="40" r="90" fill="#a3dcc0" />
          <path d="M70 48h150a16 16 0 0 1 16 16v44a16 16 0 0 1-16 16H100l-26 20v-20h-4a16 16 0 0 1-16-16V64a16 16 0 0 1 16-16z" fill="#fff" />
          <path d="M78 76h120M78 96h78" stroke="#bfd4c8" strokeWidth="9" strokeLinecap="round" />
          <path d="M196 104h132a16 16 0 0 1 16 16v32a16 16 0 0 1-16 16v18l-24-18H196a16 16 0 0 1-16-16v-32a16 16 0 0 1 16-16z" fill="#1d734c" />
          <path d="M204 136h108" stroke="#7be3b2" strokeWidth="9" strokeLinecap="round" />
          <path d="M318 26a26 26 0 1 0 26 34 21 21 0 0 1-26-34z" fill="#f5b83d" />
        </>
      )}
      {name === "calendar" && (
        <>
          <circle cx="70" cy="180" r="90" fill="#f8d27f" />
          <rect x="112" y="40" width="176" height="136" rx="14" fill="#fff" />
          <path d="M126 40h148a14 14 0 0 1 14 14v22H112V54a14 14 0 0 1 14-14z" fill="#1d734c" />
          <path d="M152 28v24M248 28v24" stroke="#0b2a1c" strokeWidth="9" strokeLinecap="round" />
          {[0, 1, 2, 3].map((x) =>
            [0, 1].map((y) => (
              <rect key={`${x}-${y}`} x={130 + x * 37} y={92 + y * 38} width="28" height="26" rx="5" fill={x === 2 && y === 0 ? "#f4795b" : "#e2efe8"} />
            ))
          )}
          <circle cx="292" cy="154" r="30" fill="#1d734c" />
          <path d="M279 154l9 9 17-19" stroke="#fff" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {name === "price" && (
        <>
          <circle cx="330" cy="170" r="100" fill="#f8b3a0" />
          <g transform="rotate(-10 180 105)">
            <path d="M96 105l44-48h130a14 14 0 0 1 14 14v68a14 14 0 0 1-14 14H140z" fill="#fff" />
            <circle cx="138" cy="105" r="11" fill="#fbc9bb" />
            <text x="212" y="128" textAnchor="middle" fontSize="66" fontWeight="700" fill="#1d734c" fontFamily="sans-serif">
              $
            </text>
          </g>
          <circle cx="304" cy="62" r="34" fill="#0b2a1c" />
          <text x="304" y="78" textAnchor="middle" fontSize="44" fontWeight="700" fill="#7be3b2" fontFamily="sans-serif">
            ?
          </text>
        </>
      )}
      {name === "calculator" && (
        <>
          <circle cx="210" cy="210" r="150" fill="#1d734c" />
          <rect x="138" y="26" width="116" height="156" rx="14" fill="#0b2a1c" />
          <rect x="152" y="40" width="88" height="32" rx="6" fill="#7be3b2" />
          {[0, 1, 2].map((x) =>
            [0, 1, 2].map((y) => (
              <rect key={`${x}-${y}`} x={152 + x * 32} y={84 + y * 30} width="24" height="22" rx="5" fill={x === 2 && y === 2 ? "#f4795b" : "#d5e8dd"} />
            ))
          )}
          <circle cx="302" cy="150" r="26" fill="#f5b83d" />
          <circle cx="302" cy="150" r="17" fill="none" stroke="#fbe0a4" strokeWidth="5" />
          <circle cx="86" cy="158" r="20" fill="#f5b83d" />
        </>
      )}
      {name === "guide" && (
        <>
          <circle cx="60" cy="40" r="90" fill="#bfe8d3" />
          <path d="M200 60c-28-18-66-20-98-12v112c32-8 70-6 98 12z" fill="#fff" />
          <path d="M200 60c28-18 66-20 98-12v112c-32-8-70-6-98 12z" fill="#1d734c" />
          <path d="M122 78c20-3 40-1 58 6M122 102c20-3 40-1 58 6" stroke="#bfd4c8" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M220 84c18-7 38-9 58-6M220 108c18-7 38-9 58-6" stroke="#7be3b2" strokeWidth="8" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  );
}
