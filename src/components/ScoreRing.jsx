export const tone = (n) => (n >= 80 ? "text-emerald-700" : n >= 60 ? "text-amber-600" : "text-red-600");

export default function ScoreRing({ score, size = 132 }) {
  const r = size / 2 - 9, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E5E7EB" strokeWidth="8" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#3730A3" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} style={{ transition: "stroke-dashoffset 1s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-ink leading-none">{score}</span>
        <span className="text-xs text-muted mt-1">out of 100</span>
      </div>
    </div>
  );
}
