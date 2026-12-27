/** Ilustrasi radar (Figma). Ganti /public/brand/logo-mark.svg untuk logo resmi. */
export default function Radar({ spinning = false, className = "" }: { spinning?: boolean; className?: string }) {
  const ticks = Array.from({ length: 90 }, (_, i) => {
    const a = (i / 90) * Math.PI * 2;
    const long = i % 5 === 0;
    const r1 = 170, r2 = long ? 178 : 175;
    // dibulatkan agar hasil di server dan browser identik (menghindari error hydration)
    const f = (n: number) => Math.round(n * 100) / 100;
    return { x1: f(180 + Math.cos(a) * r1), y1: f(180 + Math.sin(a) * r1), x2: f(180 + Math.cos(a) * r2), y2: f(180 + Math.sin(a) * r2) };
  });
  const dots = [[88, 100], [268, 120], [96, 250], [250, 262]];
  return (
    <svg viewBox="0 0 360 360" className={className} role="img" aria-label="Radar pemindaian">
      <defs>
        <linearGradient id="sw" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f04438" stopOpacity="0.05" />
          <stop offset="1" stopColor="#f04438" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      {ticks.map((t, i) => (
        <line key={i} {...t} stroke="#f0a39b" strokeWidth="1" />
      ))}
      {[160, 125, 90, 62].map((r) => (
        <circle key={r} cx="180" cy="180" r={r} fill="none" stroke="#f4b3ac" strokeWidth="1" />
      ))}
      <line x1="20" y1="180" x2="340" y2="180" stroke="#f4b3ac" strokeWidth="1" />
      <line x1="180" y1="20" x2="180" y2="340" stroke="#f4b3ac" strokeWidth="1" />
      <g className={`radar-sweep ${spinning ? "spin" : ""}`}>
        <path d="M180 180 L180 20 A160 160 0 0 1 318.6 100 Z" fill="url(#sw)" />
        <line x1="180" y1="180" x2="318.6" y2="100" stroke="#f04438" strokeWidth="1.5" />
      </g>
      {dots.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="16" fill="#f04438" opacity="0.14" />
          <circle cx={x} cy={y} r="7" fill="#f04438" />
        </g>
      ))}
      <circle cx="180" cy="180" r="50" fill="#fff" />
      <image href="/brand/logo-mark.png" x="152" y="150" width="56" height="56" preserveAspectRatio="xMidYMid meet" />
    </svg>
  );
}
