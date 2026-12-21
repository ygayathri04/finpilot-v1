type Item = { symbol: string; percentage: number };

const COLORS = ["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#94a3b8"];

/** Donut chart of portfolio allocation (share of current value per stock). */
export default function AllocationDonut({ items }: { items: Item[] }) {
  const sorted = [...items].filter((i) => i.percentage > 0).sort((a, b) => b.percentage - a.percentage);
  if (!sorted.length) return null;

  const top = sorted.slice(0, 6);
  const rest = sorted.slice(6).reduce((t, i) => t + i.percentage, 0);
  const slices = rest > 0 ? [...top, { symbol: "Others", percentage: rest }] : top;

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label="Portfolio allocation">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" strokeWidth="12" className="text-slate-200 dark:text-slate-800" />
          {slices.map((s, i) => {
            const length = (s.percentage / 100) * circumference;
            const circle = (
              <circle
                key={s.symbol}
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={COLORS[i % COLORS.length]}
                strokeWidth="12"
                strokeDasharray={`${Math.max(length - 1, 0)} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += length;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold">{sorted.length}</span>
          <span className="text-[10px] uppercase tracking-wider text-slate-500">stocks</span>
        </div>
      </div>

      <ul className="w-full space-y-1.5 text-sm">
        {slices.map((s, i) => (
          <li key={s.symbol} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
              {s.symbol}
            </span>
            <span className="text-slate-500 dark:text-slate-400">{s.percentage.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
